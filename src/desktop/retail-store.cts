import type { DatabaseSync, SQLInputValue, SQLOutputValue } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DesktopSettings, DesktopUser } from '../lib/desktop-api.js';
import type { LocalRetailCommand, LocalRetailData, LocalRetailResult, LocalProduct, LocalSupplier, LocalSaleLine, LocalPurchaseLine } from '../lib/local-retail.js';

const id = z.string().uuid();
const label = z.string().trim().min(1).max(500);
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const unitMoney = money.max(1_000_000_000);
const qty = z.number().int().min(1).max(100_000);
const taxCode = z.enum(['standard','reduced','zero','exempt']);
const key = z.string().uuid();
const commandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('list') }).strict(),
  z.object({ type: z.literal('product.save'), id: id.optional(), version: money.min(1).optional(), sku: label.max(80), barcode: z.string().trim().max(128), name: label.max(160), price: unitMoney, cost: unitMoney, taxCode, active: z.boolean() }).strict(),
  z.object({ type: z.literal('stock.adjust'), productId: id, quantity: z.number().int().min(-100_000).max(100_000).refine(n => n !== 0), reason: label, key }).strict(),
  z.object({ type: z.literal('register.create'), name: label.max(80), key }).strict(),
  z.object({ type: z.literal('shift.open'), registerId: id, opening: money, key }).strict(),
  z.object({ type: z.literal('shift.close'), shiftId: id, counted: money, reason: z.string().trim().max(500), key }).strict(),
  z.object({ type: z.literal('cash.record'), shiftId: id, amount: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).refine(n => n !== 0), reason: label, key }).strict(),
  z.object({ type: z.literal('sale.checkout'), correctionOf: id.optional(), shiftId: id, lines: z.array(z.object({ productId: id, quantity: qty, version: money.min(1) }).strict()).min(1).max(200), expectedTotal: money, expectedVat: money, method: z.enum(['cash','manual_card']), paid: money, manualConfirmed: z.boolean(), key }).strict(),
  z.object({ type: z.literal('sale.void'), saleId: id, shiftId: id, reason: label, key }).strict(),
  z.object({ type: z.literal('supplier.save'), id: id.optional(), version: qty.optional(), name: label.max(160), email: z.string().max(200).refine(v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)), phone: z.string().max(80), address: z.string().max(500), reference: z.string().max(120), active: z.boolean() }).strict(),
  z.object({ type: z.literal('purchase.create'), supplierId: id, lines: z.array(z.object({ productId: id, quantity: qty, cost: unitMoney }).strict()).min(1).max(200), key }).strict(),
  z.object({ type: z.literal('purchase.receive'), purchaseId: id, lines: z.array(z.object({ lineId: id, quantity: qty }).strict()).min(1).max(200), key }).strict(),
  z.object({ type: z.literal('purchase.cancel'), purchaseId: id, reason: label, key }).strict(),
  z.object({ type: z.literal('expense.record'), description: label, supplierId: id.optional(), category: label.max(80), gross: unitMoney.min(1), taxCode, method: z.enum(['cash','manual_bank']), shiftId: id.optional(), key }).strict(),
  z.object({ type: z.literal('expense.void'), expenseId: id, shiftId: id.optional(), reason: label, key }).strict(),
]);
type Row = Record<string, SQLOutputValue>;
function integer(value: bigint): number {
  if (value < -BigInt(Number.MAX_SAFE_INTEGER) || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Amount exceeds the supported integer range.');
  return Number(value);
}
function totals(price: number, quantity: number, rate: number) {
  const gross = BigInt(price) * BigInt(quantity);
  const denominator = 10000n + BigInt(rate);
  const vat = (gross * BigInt(rate) + denominator / 2n) / denominator;
  return { gross: integer(gross), vat: integer(vat), net: integer(gross - vat) };
}
function unique(values: string[]) { if (new Set(values).size !== values.length) throw new Error('Duplicate document lines are not allowed.'); }

export class RetailStore {
  constructor(private db: DatabaseSync, private settings: () => DesktopSettings, private audit: (action: string, actor: string, before: unknown, after: unknown) => void) {}
  private rows(sql: string, ...args: SQLInputValue[]) { return this.db.prepare(sql).all(...args); }
  private row(sql: string, ...args: SQLInputValue[]): Row { const row = this.db.prepare(sql).get(...args); if (!row) throw new Error('Record not found.'); return row; }
  private location() { return String(this.row("SELECT id FROM locations WHERE code='LOC-001'").id); }
  private number(kind: string) {
    const value = this.row("INSERT INTO metadata(key,value) VALUES(?,'1') ON CONFLICT(key) DO UPDATE SET value=CAST(CAST(value AS INTEGER)+1 AS TEXT) RETURNING value", 'counter.' + kind).value;
    return `${kind}-${new Date().getUTCFullYear()}-${String(value).padStart(6,'0')}`;
  }
  private openShift(shiftId: string) {
    return this.row('SELECT s.*,r.name AS register_name,r.location_id FROM retail_shifts s JOIN registers r ON r.id=s.register_id WHERE s.id=? AND r.location_id=? AND NOT EXISTS(SELECT 1 FROM retail_closures c WHERE c.shift_id=s.id)', shiftId, this.location());
  }
  private product(productId: string): LocalProduct {
    const p = this.row('SELECT p.*,i.quantity,t.basis_points,t.exempt FROM retail_products p JOIN retail_inventory i ON i.product_id=p.id AND i.location_id=? JOIN tax_categories t ON t.code=p.tax_code WHERE p.id=?', this.location(), productId);
    return { id: String(p.id), sku: String(p.sku), barcode: String(p.barcode), name: String(p.name), price: Number(p.price), cost: Number(p.cost), taxCode: p.tax_code as LocalProduct['taxCode'], rate: Number(p.basis_points), exempt: !!p.exempt, stock: Number(p.quantity), active: !!p.active, version: Number(p.version) };
  }
  private supplier(supplierId: string): LocalSupplier {
    const s = this.row('SELECT * FROM retail_suppliers WHERE id=?', supplierId);
    return { id: String(s.id), name: String(s.name), email: String(s.email), phone: String(s.phone), address: String(s.address), reference: String(s.reference), active: !!s.active, version: Number(s.version) };
  }
  private stock(productId: string, delta: number, cost: number, kind: string, reference: string, reason: string, user: DesktopUser) {
    const p = this.product(productId); const resulting = integer(BigInt(p.stock) + BigInt(delta));
    if (resulting < 0 && !this.settings().inventory?.allowNegativeStock) throw new Error('Insufficient stock. Negative stock is disabled.');
    if (Math.abs(resulting) > 1_000_000_000) throw new Error('Stock quantity exceeds the supported range.');
    this.db.prepare('UPDATE retail_inventory SET quantity=? WHERE product_id=? AND location_id=?').run(resulting, productId, this.location());
    this.db.prepare('INSERT INTO retail_stock VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(), productId, this.location(), p.stock, delta, resulting, cost, kind, reference, reason, user.id, new Date().toISOString());
  }
  private cash(shiftId: string, amount: number, kind: string, reference: string, reason: string, user: DesktopUser) {
    this.openShift(shiftId);
    if (integer(BigInt(this.expected(shiftId)) + BigInt(amount)) < 0) throw new Error('Insufficient recorded cash. Record actual cash in before withdrawing or refunding.');
    this.db.prepare('INSERT INTO retail_cash VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(), shiftId, amount, kind, reference, reason, user.id, new Date().toISOString());
  }
  private expected(shiftId: string) {
    const opening = BigInt(this.row('SELECT opening FROM retail_shifts WHERE id=?', shiftId).opening as number);
    return integer(this.rows('SELECT amount FROM retail_cash WHERE shift_id=?', shiftId).reduce((sum, row) => sum + BigInt(row.amount as number), opening));
  }
  execute(input: LocalRetailCommand, user: DesktopUser): LocalRetailResult {
    const command = commandSchema.parse(input);
    if (command.type === 'list') return { data: this.data() };
    this.db.exec('BEGIN IMMEDIATE');
    let documentId: string;
    let data: LocalRetailData;
    try {
      const payload = JSON.stringify(command);
      const replay = 'key' in command ? this.db.prepare('SELECT * FROM retail_requests WHERE key=?').get(command.key) : undefined;
      if (replay) {
        if (replay.payload !== payload || replay.actor !== user.id) throw new Error('Idempotency key was already used with a different payload or actor.');
        documentId = String(replay.document_id);
      } else {
        documentId = this.mutate(command, user);
        if ('key' in command) this.db.prepare('INSERT INTO retail_requests VALUES(?,?,?,?)').run(command.key, payload, documentId, user.id);
      }
      data = this.data();
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return { data, documentId };
  }
  private mutate(c: Exclude<LocalRetailCommand, { type: 'list' }>, user: DesktopUser): string {
    const created = new Date().toISOString();
    const newId = randomUUID();
    switch (c.type) {
      case 'register.create': {
        const code = 'REG-' + String(Number(this.row('SELECT COUNT(*) AS n FROM registers').n) + 1).padStart(3,'0');
        this.db.prepare('INSERT INTO registers VALUES(?,?,?,?)').run(newId, this.location(), code, c.name);
        this.audit(c.type, user.id, null, { id: newId, code, name: c.name }); return newId;
      }
      case 'product.save': {
        const before = c.id ? this.product(c.id) : null;
        if (before && before.version !== c.version) throw new Error('Product changed. Reload before editing.');
        const productId = c.id ?? newId;
        if (before) this.db.prepare('UPDATE retail_products SET sku=?,barcode=?,name=?,price=?,cost=?,tax_code=?,active=?,version=version+1 WHERE id=?').run(c.sku,c.barcode,c.name,c.price,c.cost,c.taxCode,Number(c.active),productId);
        else { this.db.prepare('INSERT INTO retail_products VALUES(?,?,?,?,?,?,?,?,1)').run(productId,c.sku,c.barcode,c.name,c.price,c.cost,c.taxCode,Number(c.active)); this.db.prepare('INSERT INTO retail_inventory VALUES(?,?,0)').run(productId,this.location()); }
        this.audit(c.type,user.id,before,this.product(productId)); return productId;
      }
      case 'stock.adjust': {
        const before = this.product(c.productId); this.stock(c.productId,c.quantity,before.cost,'adjustment',newId,c.reason,user);
        this.audit(c.type,user.id,{ id: c.productId, stock: before.stock },{ id: c.productId, stock: this.product(c.productId).stock, reason: c.reason }); return newId;
      }
      case 'shift.open': {
        this.row('SELECT id FROM registers WHERE id=? AND location_id=?',c.registerId,this.location());
        this.db.prepare('INSERT INTO retail_shifts VALUES(?,?,?,?,?)').run(newId,c.registerId,c.opening,user.id,created);
        this.audit(c.type,user.id,null,{ id: newId, registerId: c.registerId, opening: c.opening }); return newId;
      }
      case 'shift.close': {
        this.openShift(c.shiftId); const expected = this.expected(c.shiftId); const difference = integer(BigInt(c.counted)-BigInt(expected));
        if (difference && !c.reason) throw new Error('A reason is required for a cash discrepancy.');
        this.db.prepare('INSERT INTO retail_closures VALUES(?,?,?,?,?,?,?)').run(c.shiftId,expected,c.counted,difference,c.reason,user.id,created);
        this.audit(c.type,user.id,{ shiftId: c.shiftId, open: true },{ shiftId: c.shiftId, expected, counted: c.counted, difference, reason: c.reason }); return c.shiftId;
      }
      case 'cash.record': { this.cash(c.shiftId,c.amount,'manual',newId,c.reason,user); this.audit(c.type,user.id,null,{ shiftId: c.shiftId, amount: c.amount, reason: c.reason }); return newId; }
      case 'sale.checkout': {
        const shift = this.openShift(c.shiftId); unique(c.lines.map(l => l.productId));
        if (c.correctionOf) {
          const original = this.row('SELECT s.register_id FROM retail_sales s JOIN retail_sale_voids v ON v.sale_id=s.id WHERE s.id=?',c.correctionOf);
          if (original.register_id !== shift.register_id) throw new Error('Replacement must use the original register.');
        }
        const lines: LocalSaleLine[] = c.lines.map(line => {
          const p = this.product(line.productId); if (!p.active || p.version !== line.version) throw new Error('Product unavailable or changed. Reload the cart.');
          return { productId: p.id, name: p.name, sku: p.sku, quantity: line.quantity, price: p.price, cost: p.cost, rate: p.rate, exempt: p.exempt, ...totals(p.price,line.quantity,p.rate) };
        });
        const gross = integer(lines.reduce((sum,l)=>sum+BigInt(l.gross),0n)); const vat = integer(lines.reduce((sum,l)=>sum+BigInt(l.vat),0n));
        if (gross !== c.expectedTotal || vat !== c.expectedVat) throw new Error('Prices or VAT changed. Reload and confirm the new total.');
        if (c.paid < gross || (c.method === 'manual_card' && (!c.manualConfirmed || c.paid !== gross))) throw new Error('Confirm sufficient cash or an externally completed manual card payment.');
        const settings = this.settings(); const receipt = { business: settings.business, receipt: settings.receipt, cashier: user.name, register: String(shift.register_name) };
        const number = this.number('SALE');
        this.db.prepare('INSERT INTO retail_sales VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(newId,number,c.shiftId,String(shift.register_id),gross,vat,gross-vat,c.method,c.paid,c.paid-gross,JSON.stringify(receipt),user.id,created,c.correctionOf ?? null);
        for (const l of lines) {
          this.db.prepare('INSERT INTO retail_sale_lines VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(newId,l.productId,l.name,l.sku,l.quantity,l.price,l.cost,l.rate,Number(l.exempt),l.gross,l.vat,l.net);
          this.stock(l.productId,-l.quantity,l.cost,'sale',newId,'Checkout',user);
        }
        if (c.method === 'cash') this.cash(c.shiftId,gross,'sale',newId,'Cash sale',user);
        this.audit(c.type,user.id,null,{ id: newId, number, gross, vat, method: c.method, correctionOf: c.correctionOf ?? null }); return newId;
      }
      case 'sale.void': {
        const sale = this.row('SELECT * FROM retail_sales WHERE id=?',c.saleId); const shift = this.openShift(c.shiftId);
        if (shift.register_id !== sale.register_id) throw new Error('Use an open shift on the original register for this reversal.');
        if (this.db.prepare('SELECT id FROM retail_sale_voids WHERE sale_id=?').get(c.saleId)) throw new Error('Sale already reversed.');
        const number = this.number('RET');
        this.db.prepare('INSERT INTO retail_sale_voids VALUES(?,?,?,?,?,?,?)').run(newId,number,c.saleId,c.shiftId,c.reason,user.id,created);
        for (const l of this.rows('SELECT product_id,quantity,cost FROM retail_sale_lines WHERE sale_id=?',c.saleId)) this.stock(String(l.product_id),Number(l.quantity),Number(l.cost),'sale_reversal',newId,c.reason,user);
        if (sale.method === 'cash') this.cash(c.shiftId,-Number(sale.gross),'sale_reversal',newId,c.reason,user);
        this.audit(c.type,user.id,{ id: c.saleId, number: sale.number, gross: sale.gross, vat: sale.vat },{ reversalId: newId, number, shiftId: c.shiftId, reason: c.reason, manualRefundRequired: sale.method === 'manual_card' }); return newId;
      }
      case 'supplier.save': {
        const before = c.id ? this.supplier(c.id) : null; if (before && before.version !== c.version) throw new Error('Supplier changed. Reload before editing.');
        const supplierId = c.id ?? newId;
        if (before) this.db.prepare('UPDATE retail_suppliers SET name=?,email=?,phone=?,address=?,reference=?,active=?,version=version+1 WHERE id=?').run(c.name,c.email,c.phone,c.address,c.reference,Number(c.active),supplierId);
        else this.db.prepare('INSERT INTO retail_suppliers VALUES(?,?,?,?,?,?,?,1)').run(supplierId,c.name,c.email,c.phone,c.address,c.reference,Number(c.active));
        this.audit(c.type,user.id,before,this.supplier(supplierId)); return supplierId;
      }
      case 'purchase.create': {
        const supplier = this.supplier(c.supplierId); if (!supplier.active) throw new Error('Supplier is inactive.'); unique(c.lines.map(l => l.productId));
        const lines = c.lines.map(line => { const p = this.product(line.productId); if (!p.active) throw new Error('Product is inactive.'); return { ...line, id: randomUUID(), name: p.name, sku: p.sku, rate: p.rate, exempt: p.exempt, ...totals(line.cost,line.quantity,p.rate) }; });
        const gross = integer(lines.reduce((sum,l)=>sum+BigInt(l.gross),0n)); const vat = integer(lines.reduce((sum,l)=>sum+BigInt(l.vat),0n));
        const number = this.number('PO'); this.db.prepare('INSERT INTO retail_purchases VALUES(?,?,?,?,?,?,?,?)').run(newId,number,c.supplierId,JSON.stringify(supplier),gross,vat,user.id,created);
        for (const l of lines) this.db.prepare('INSERT INTO retail_purchase_lines VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(l.id,newId,l.productId,l.name,l.sku,l.quantity,l.cost,l.rate,Number(l.exempt),l.gross,l.vat);
        this.audit(c.type,user.id,null,{ id: newId, number, supplier: supplier.name, gross, vat, lines }); return newId;
      }
      case 'purchase.receive': {
        this.row('SELECT id FROM retail_purchases WHERE id=?',c.purchaseId);
        if (this.db.prepare('SELECT purchase_id FROM retail_purchase_cancels WHERE purchase_id=?').get(c.purchaseId)) throw new Error('Purchase order is cancelled.');
        unique(c.lines.map(l=>l.lineId));
        const changes: { productId: string; before: { stock: number; cost: number; version: number }; after: { stock: number; cost: number; version: number } }[] = [];
        this.db.prepare('INSERT INTO retail_receipts VALUES(?,?,?,?)').run(newId,c.purchaseId,user.id,created);
        for (const line of c.lines) {
          const l = this.row('SELECT l.*,COALESCE((SELECT SUM(quantity) FROM retail_receive_lines WHERE line_id=l.id),0) AS received FROM retail_purchase_lines l WHERE l.id=? AND l.purchase_id=?',line.lineId,c.purchaseId);
          if (line.quantity > Number(l.quantity)-Number(l.received)) throw new Error('Receiving exceeds the ordered quantity.');
          const previous = this.product(String(l.product_id));
          this.db.prepare('INSERT INTO retail_receive_lines VALUES(?,?,?)').run(newId,line.lineId,line.quantity);
          this.stock(String(l.product_id),line.quantity,Number(l.cost),'receiving',newId,'Purchase receiving',user);
          this.db.prepare('UPDATE retail_products SET cost=?,version=version+1 WHERE id=?').run(l.cost,l.product_id);
          const next = this.product(String(l.product_id));
          changes.push({ productId: next.id, before: { stock: previous.stock, cost: previous.cost, version: previous.version }, after: { stock: next.stock, cost: next.cost, version: next.version } });
        }
        this.audit(c.type,user.id,{ products: changes.map(c=>({ productId: c.productId, ...c.before })) },{ receiptId: newId, purchaseId: c.purchaseId, lines: c.lines, products: changes.map(c=>({ productId: c.productId, ...c.after })) }); return newId;
      }
      case 'purchase.cancel': {
        this.row('SELECT id FROM retail_purchases WHERE id=?',c.purchaseId);
        if (this.row('SELECT COUNT(*) AS n FROM retail_receipts WHERE purchase_id=?',c.purchaseId).n !== 0) throw new Error('Received orders cannot be cancelled.');
        this.db.prepare('INSERT INTO retail_purchase_cancels VALUES(?,?,?,?)').run(c.purchaseId,c.reason,user.id,created);
        this.audit(c.type,user.id,{ id: c.purchaseId, cancelled: false },{ id: c.purchaseId, cancelled: true, reason: c.reason }); return c.purchaseId;
      }
      case 'expense.record': {
        const t = this.row('SELECT basis_points,exempt FROM tax_categories WHERE code=?',c.taxCode); const supplier = c.supplierId ? this.supplier(c.supplierId) : null;
        if (supplier && !supplier.active) throw new Error('Supplier is inactive.');
        if (c.method === 'cash' && !c.shiftId) throw new Error('Select an open shift for cash expenses.');
        const amount = totals(c.gross,1,Number(t.basis_points)); const number = this.number('EXP');
        this.db.prepare('INSERT INTO retail_expenses VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(newId,number,c.description,supplier ? JSON.stringify(supplier) : null,c.category,c.gross,amount.vat,t.basis_points,t.exempt,c.method,c.method === 'cash' ? c.shiftId! : null,user.id,created);
        if (c.method === 'cash') this.cash(c.shiftId!,-c.gross,'expense',newId,c.description,user);
        this.audit(c.type,user.id,null,{ id: newId, number, gross: c.gross, vat: amount.vat, description: c.description, method: c.method }); return newId;
      }
      case 'expense.void': {
        const expense = this.row('SELECT * FROM retail_expenses WHERE id=?',c.expenseId);
        if (expense.method === 'cash') { if (!c.shiftId) throw new Error('Select an open shift for returned cash.'); this.cash(c.shiftId,Number(expense.gross),'expense_reversal',newId,c.reason,user); }
        this.db.prepare('INSERT INTO retail_expense_voids VALUES(?,?,?,?,?)').run(c.expenseId,expense.method === 'cash' ? c.shiftId! : null,c.reason,user.id,created);
        this.audit(c.type,user.id,{ id: c.expenseId, gross: expense.gross, vat: expense.vat },{ id: c.expenseId, reversed: true, reason: c.reason }); return c.expenseId;
      }
    }
  }
  data(): LocalRetailData {
    const products = this.rows('SELECT id FROM retail_products ORDER BY name').map(p=>this.product(String(p.id)));
    const suppliers = this.rows('SELECT id FROM retail_suppliers ORDER BY name').map(s=>this.supplier(String(s.id)));
    const registers = this.rows('SELECT id,name,code FROM registers WHERE location_id=? ORDER BY code',this.location()).map(r=>({ id: String(r.id), name: String(r.name), code: String(r.code) }));
    const shifts = this.rows('SELECT s.*,c.created_at AS closed_at,c.counted,c.difference,c.reason FROM retail_shifts s LEFT JOIN retail_closures c ON c.shift_id=s.id ORDER BY s.created_at DESC').map(s=>({ id: String(s.id), registerId: String(s.register_id), openedAt: String(s.created_at), opening: Number(s.opening), expected: this.expected(String(s.id)), closedAt: s.closed_at === null ? null : String(s.closed_at), counted: s.counted === null ? null : Number(s.counted), difference: s.difference === null ? null : Number(s.difference), reason: s.reason === null ? null : String(s.reason) }));
    const cash = this.rows('SELECT * FROM retail_cash ORDER BY created_at DESC').map(c=>({ id: String(c.id), shiftId: String(c.shift_id), amount: Number(c.amount), kind: String(c.kind), reason: String(c.reason), createdAt: String(c.created_at) }));
    const sales = this.rows('SELECT * FROM retail_sales ORDER BY created_at DESC').map(s=>{
      const lines: LocalSaleLine[] = this.rows('SELECT * FROM retail_sale_lines WHERE sale_id=?',s.id).map(l=>({ productId: String(l.product_id), name: String(l.name), sku: String(l.sku), quantity: Number(l.quantity), price: Number(l.price), cost: Number(l.cost), rate: Number(l.rate), exempt: !!l.exempt, gross: Number(l.gross), vat: Number(l.vat), net: Number(l.net) }));
      const v = this.db.prepare('SELECT * FROM retail_sale_voids WHERE sale_id=?').get(s.id);
      return { correctionOf: s.correction_of === null ? null : String(s.correction_of), id: String(s.id), number: String(s.number), shiftId: String(s.shift_id), registerId: String(s.register_id), createdAt: String(s.created_at), gross: Number(s.gross), vat: Number(s.vat), net: Number(s.net), method: s.method as 'cash' | 'manual_card', paid: Number(s.paid), change: Number(s.change), receipt: JSON.parse(String(s.receipt_json)), lines, reversal: v ? { id: String(v.id), number: String(v.number), reason: String(v.reason), createdAt: String(v.created_at), shiftId: String(v.shift_id) } : null };
    });
    const purchases = this.rows('SELECT p.*,EXISTS(SELECT 1 FROM retail_purchase_cancels WHERE purchase_id=p.id) AS cancelled FROM retail_purchases p ORDER BY created_at DESC').map(p=>({
      id: String(p.id), number: String(p.number), supplier: JSON.parse(String(p.supplier_json)), createdAt: String(p.created_at), gross: Number(p.gross), vat: Number(p.vat), cancelled: !!p.cancelled,
      lines: this.rows('SELECT l.*,COALESCE((SELECT SUM(quantity) FROM retail_receive_lines WHERE line_id=l.id),0) AS received FROM retail_purchase_lines l WHERE purchase_id=?',p.id).map(l=>({ id: String(l.id), productId: String(l.product_id), name: String(l.name), sku: String(l.sku), quantity: Number(l.quantity), received: Number(l.received), cost: Number(l.cost), rate: Number(l.rate), exempt: !!l.exempt, gross: Number(l.gross), vat: Number(l.vat) })) as LocalPurchaseLine[],
    }));
    const expenses = this.rows('SELECT e.*,EXISTS(SELECT 1 FROM retail_expense_voids WHERE expense_id=e.id) AS reversed FROM retail_expenses e ORDER BY created_at DESC').map(e=>({ id: String(e.id), number: String(e.number), description: String(e.description), supplier: e.supplier_json === null ? null : JSON.parse(String(e.supplier_json)), category: String(e.category), gross: Number(e.gross), vat: Number(e.vat), rate: Number(e.rate), exempt: !!e.exempt, method: e.method as 'cash' | 'manual_bank', createdAt: String(e.created_at), reversed: !!e.reversed }));
    return { products, suppliers, registers, shifts, cash, sales, purchases, expenses };
  }
}
