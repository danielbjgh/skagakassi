export type Product = { id: string; name: string; sku: string; barcode: string; category: string; brand: string; variant: string; price: number; cost: number; vat: number; reorder: number; image: string; stock: number; active: boolean };
export type Customer = { id: string; name: string; email: string; phone: string; kennitala: string; address: string };
export type SaleLine = { id?: string; sale_id?: string; product_id: string; name: string; sku: string; variant: string; quantity: number; price: number; cost: number; discount: number; vat: number; tax: number; total: number };
export type Sale = { id: string; number: number; created_at: string; status: string; total: number; subtotal: number; discount: number; tax: number; cost: number; paid: number; change: number; payment_method: string; customer_id?: string; business_snapshot: { name: string; settings: Record<string, unknown> }; lines: SaleLine[] };
export type Movement = { id: string; product_id: string; previous: number; change: number; quantity: number; type: string; reason: string; created_at: string };
export type Workspace = { id: string; name: string; settings: Record<string, unknown> };
export type CartLine = { product: Product; quantity: number };
export const money = (n: number) => new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 }).format(n) + ' kr.';
export const documentNumber = (n: number) => `KV-${String(n).padStart(6, '0')}`;
export const dateTime = (value: string) => new Intl.DateTimeFormat('is-IS', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Atlantic/Reykjavik' }).format(new Date(value));
export function cartTotals(cart: CartLine[], discountBps: number) {
  let subtotal = 0, discount = 0, tax = 0;
  for (const line of cart) {
    const gross = BigInt(line.product.price) * BigInt(line.quantity);
    const d = (gross * BigInt(discountBps) + 5000n) / 10000n;
    const denominator = BigInt(10000 + line.product.vat);
    const vat = ((gross - d) * BigInt(line.product.vat) * 2n + denominator) / (denominator * 2n);
    subtotal += Number(gross); discount += Number(d); tax += Number(vat);
  }
  return { subtotal, discount, tax, total: subtotal - discount };
}
export function validKennitala(value: string) {
  if (!value) return true;
  const s = value.replace(/[-\s]/g, '');
  if (!/^\d{10}$/.test(s)) return false;
  const weights = [3, 2, 7, 6, 5, 4, 3, 2];
  const check = (11 - weights.reduce((sum, w, i) => sum + Number(s[i]) * w, 0) % 11) % 11;
  return check !== 10 && check === Number(s[8]) && ['0', '8', '9'].includes(s[9]);
}
export function exportCSV(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const escape = (value: unknown) => { const text = String(value ?? ''); return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""') + '"'; };
  const csv = '\uFEFF' + [columns.map(escape).join(','), ...rows.map(r => columns.map(k => escape(r[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
