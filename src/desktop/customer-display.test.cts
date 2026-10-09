import test from 'node:test';
import assert from 'node:assert/strict';
import { cartSnapshot, customerDisplayHtml, saleSnapshot } from './customer-display.cjs';
import { defaultDesktopSettings } from '../lib/desktop-api.js';
import type { LocalProduct, LocalSale } from '../lib/local-retail.js';

const product: LocalProduct = { id: '9f992710-889a-4a28-81cd-7b7ef67a13e1', sku: 'SKU', barcode: '', name: 'Nýmjólk ÞÆÖ', price: 349, cost: 210, taxCode: 'reduced', rate: 1100, exempt: false, stock: 10, active: true, version: 1 };
const input = { phase: 'cart', lines: [{ productId: product.id, quantity: 2, version: 1 }] };

test('customer display totals are authoritative and contain no product costs', () => {
  const result = cartSnapshot([product], input);
  assert.equal(result.total, 698);
  assert.equal(result.vat, 69);
  assert.deepEqual(Object.keys(result.lines[0]).sort(), ['gross', 'name', 'price', 'quantity']);
  assert.equal(JSON.stringify(result).includes('cost'), false);
});
test('renderer cannot submit completed state or extra private fields', () => {
  assert.throws(() => cartSnapshot([product], { ...input, phase: 'completed' }));
  assert.throws(() => cartSnapshot([product], { ...input, employee: 'secret' }));
  assert.throws(() => cartSnapshot([product], { ...input, lines: [{ ...input.lines[0], price: 1 }] }));
});
test('stale, unknown, inactive and repeated products are rejected', () => {
  assert.throws(() => cartSnapshot([{ ...product, version: 2 }], input));
  assert.throws(() => cartSnapshot([], input));
  assert.throws(() => cartSnapshot([{ ...product, active: false }], input));
  assert.throws(() => cartSnapshot([product], { ...input, lines: [...input.lines, ...input.lines] }));
});
test('empty basket is idle; payment only exists for a nonempty basket', () => {
  assert.equal(cartSnapshot([], { phase: 'payment', lines: [] }).phase, 'idle');
  assert.equal(cartSnapshot([product], { ...input, phase: 'payment' }).phase, 'payment');
  assert.throws(() => cartSnapshot([product], { ...input, lines: [{ ...input.lines[0], quantity: 0 }] }));
});
test('display HTML escapes product and business text and excludes scripts and remote dependencies', () => {
  const settings = defaultDesktopSettings();
  settings.business.name = '<script>alert(1)</script>';
  settings.hardware.displayWelcome = '<img onerror=alert(1)>';
  const html = customerDisplayHtml(settings, cartSnapshot([{ ...product, name: '<script>private</script>' }], input));
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('&lt;script&gt;private&lt;/script&gt;'));
  assert.ok(html.includes('Nýmjólk') === false);
  assert.equal(html.includes('https://'), false);
  assert.equal(html.includes('210 kr.'), false);
  assert.ok(customerDisplayHtml(settings, cartSnapshot([], { phase: 'cart', lines: [] })).includes('&lt;img onerror=alert(1)&gt;'));
});
test('sale completion uses allowlisted stored values and labels manual card confirmation honestly', () => {
  const sale = { gross: 349, vat: 35, paid: 349, change: 0, method: 'manual_card', lines: [{ name: product.name, quantity: 1, price: 349, gross: 349, cost: 210 }], receipt: { cashier: 'SECRET CASHIER' } } as unknown as LocalSale;
  const result = saleSnapshot(sale);
  assert.equal(result.phase, 'completed');
  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes('cost'), false);
  assert.equal(serialized.includes('SECRET'), false);
  assert.ok(customerDisplayHtml(defaultDesktopSettings(), result).includes('Kortagreiðsla staðfest handvirkt'));
});
