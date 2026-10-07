import type { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';

export function migrateRetail(db: DatabaseSync, directory: string) {
  if (Number(db.prepare('PRAGMA user_version').get()?.user_version) === 2) return;
  if (db.prepare('SELECT id FROM settings LIMIT 1').get()) {
    const backupDirectory = path.join(directory, 'migration-backups');
    mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
    const filename = path.join(backupDirectory, `schema-1-before-2-${randomUUID()}.db`);
    db.prepare('VACUUM INTO ?').run(filename);
    writeFileSync(filename + '.sha256', createHash('sha256').update(readFileSync(filename)).digest('hex'), { mode: 0o600 });
  }
  db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE retail_products(id TEXT PRIMARY KEY, sku TEXT NOT NULL UNIQUE, barcode TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL CHECK(price BETWEEN 0 AND 1000000000), cost INTEGER NOT NULL CHECK(cost BETWEEN 0 AND 1000000000), tax_code TEXT NOT NULL REFERENCES tax_categories(code), active INTEGER NOT NULL CHECK(active IN(0,1)), version INTEGER NOT NULL) STRICT;
    CREATE UNIQUE INDEX retail_barcode_unique ON retail_products(barcode) WHERE barcode<>'';
    CREATE TABLE retail_inventory(product_id TEXT NOT NULL REFERENCES retail_products(id), location_id TEXT NOT NULL REFERENCES locations(id), quantity INTEGER NOT NULL CHECK(quantity BETWEEN -1000000000 AND 1000000000), PRIMARY KEY(product_id,location_id)) STRICT;
    CREATE TABLE retail_stock(id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES retail_products(id), location_id TEXT NOT NULL REFERENCES locations(id), previous INTEGER NOT NULL, delta INTEGER NOT NULL, resulting INTEGER NOT NULL CHECK(resulting=previous+delta), cost INTEGER NOT NULL, kind TEXT NOT NULL, reference TEXT NOT NULL, reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_shifts(id TEXT PRIMARY KEY, register_id TEXT NOT NULL REFERENCES registers(id), opening INTEGER NOT NULL CHECK(opening>=0), actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_closures(shift_id TEXT PRIMARY KEY REFERENCES retail_shifts(id), expected INTEGER NOT NULL, counted INTEGER NOT NULL CHECK(counted>=0), difference INTEGER NOT NULL CHECK(difference=counted-expected), reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_cash(id TEXT PRIMARY KEY, shift_id TEXT NOT NULL REFERENCES retail_shifts(id), amount INTEGER NOT NULL, kind TEXT NOT NULL, reference TEXT NOT NULL, reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_sales(id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, shift_id TEXT NOT NULL REFERENCES retail_shifts(id), register_id TEXT NOT NULL REFERENCES registers(id), gross INTEGER NOT NULL CHECK(gross>=0), vat INTEGER NOT NULL CHECK(vat>=0), net INTEGER NOT NULL CHECK(net=gross-vat), method TEXT NOT NULL CHECK(method IN('cash','manual_card')), paid INTEGER NOT NULL CHECK(paid>=gross), change INTEGER NOT NULL CHECK(change=paid-gross), receipt_json TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, correction_of TEXT UNIQUE REFERENCES retail_sales(id)) STRICT;
    CREATE TABLE retail_sale_lines(sale_id TEXT NOT NULL REFERENCES retail_sales(id), product_id TEXT NOT NULL REFERENCES retail_products(id), name TEXT NOT NULL, sku TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), price INTEGER NOT NULL, cost INTEGER NOT NULL, rate INTEGER NOT NULL, exempt INTEGER NOT NULL, gross INTEGER NOT NULL, vat INTEGER NOT NULL, net INTEGER NOT NULL CHECK(net=gross-vat), PRIMARY KEY(sale_id,product_id)) STRICT;
    CREATE TABLE retail_sale_voids(id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, sale_id TEXT NOT NULL UNIQUE REFERENCES retail_sales(id), shift_id TEXT NOT NULL REFERENCES retail_shifts(id), reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_suppliers(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, reference TEXT NOT NULL, active INTEGER NOT NULL CHECK(active IN(0,1)), version INTEGER NOT NULL) STRICT;
    CREATE TABLE retail_purchases(id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, supplier_id TEXT NOT NULL REFERENCES retail_suppliers(id), supplier_json TEXT NOT NULL, gross INTEGER NOT NULL, vat INTEGER NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_purchase_lines(id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES retail_purchases(id), product_id TEXT NOT NULL REFERENCES retail_products(id), name TEXT NOT NULL, sku TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), cost INTEGER NOT NULL CHECK(cost>=0), rate INTEGER NOT NULL, exempt INTEGER NOT NULL, gross INTEGER NOT NULL, vat INTEGER NOT NULL, UNIQUE(purchase_id,product_id)) STRICT;
    CREATE TABLE retail_receipts(id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES retail_purchases(id), actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_receive_lines(receipt_id TEXT NOT NULL REFERENCES retail_receipts(id), line_id TEXT NOT NULL REFERENCES retail_purchase_lines(id), quantity INTEGER NOT NULL CHECK(quantity>0), PRIMARY KEY(receipt_id,line_id)) STRICT;
    CREATE TABLE retail_purchase_cancels(purchase_id TEXT PRIMARY KEY REFERENCES retail_purchases(id), reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_expenses(id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, description TEXT NOT NULL, supplier_json TEXT, category TEXT NOT NULL, gross INTEGER NOT NULL CHECK(gross>0), vat INTEGER NOT NULL, rate INTEGER NOT NULL, exempt INTEGER NOT NULL, method TEXT NOT NULL CHECK(method IN('cash','manual_bank')), shift_id TEXT REFERENCES retail_shifts(id), actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_expense_voids(expense_id TEXT PRIMARY KEY REFERENCES retail_expenses(id), shift_id TEXT REFERENCES retail_shifts(id), reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL) STRICT;
    CREATE TABLE retail_requests(key TEXT PRIMARY KEY, payload TEXT NOT NULL, document_id TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id)) STRICT;
    CREATE INDEX retail_stock_product ON retail_stock(product_id,location_id);
    CREATE INDEX retail_cash_shift ON retail_cash(shift_id);
    CREATE INDEX retail_sales_shift ON retail_sales(shift_id);
    CREATE INDEX retail_purchase_lines_parent ON retail_purchase_lines(purchase_id);
    CREATE INDEX retail_receiving_line ON retail_receive_lines(line_id);
    CREATE TRIGGER retail_one_open_shift BEFORE INSERT ON retail_shifts WHEN EXISTS(SELECT 1 FROM retail_shifts s WHERE s.register_id=NEW.register_id AND NOT EXISTS(SELECT 1 FROM retail_closures c WHERE c.shift_id=s.id)) BEGIN SELECT RAISE(ABORT,'Register already has an open shift'); END;
    CREATE TRIGGER retail_closed_cash BEFORE INSERT ON retail_cash WHEN EXISTS(SELECT 1 FROM retail_closures WHERE shift_id=NEW.shift_id) BEGIN SELECT RAISE(ABORT,'Closed shifts are immutable'); END;
    PRAGMA user_version=2;`);
  const immutable = ['retail_stock','retail_shifts','retail_closures','retail_cash','retail_sales','retail_sale_lines','retail_sale_voids','retail_purchases','retail_purchase_lines','retail_receipts','retail_receive_lines','retail_purchase_cancels','retail_expenses','retail_expense_voids','retail_requests'];
  try {
    for (const table of immutable) for (const operation of ['UPDATE', 'DELETE']) db.exec(`CREATE TRIGGER ${table}_no_${operation.toLowerCase()} BEFORE ${operation} ON ${table} BEGIN SELECT RAISE(ABORT,'Financial records are immutable'); END;`);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
