import { app } from 'electron';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

app.whenReady().then(async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'nordur-electron-probe-'));
  let store: import('./local-store.cjs').LocalStore | undefined;
  try {
    const { LocalStore } = await import('./local-store.cjs');
    const { defaultDesktopSettings } = await import('../lib/desktop-api.js');
    store = new LocalStore(directory);
    const settings = defaultDesktopSettings();
    settings.business.name = 'Bundled runtime acceptance probe — test data only';
    store.setup({ settings, administrator: { name: 'Runtime probe', username: 'probe', password: 'Runtime-probe-password-2026!' } });
    const productResult = store.retail({ type: 'product.save', name: 'Probe Þ', sku: 'PROBE', barcode: '', price: 349, cost: 100, taxCode: 'reduced', active: true });
    const product = productResult.data.products[0];
    store.retail({ type: 'stock.adjust', productId: product.id, quantity: 2, reason: 'Probe only', key: randomUUID() });
    const shift = store.retail({ type: 'shift.open', registerId: productResult.data.registers[0].id, opening: 1000, key: randomUUID() }).documentId!;
    const result = store.retail({ type: 'sale.checkout', shiftId: shift, lines: [{ productId: product.id, quantity: 1, version: product.version }], expectedTotal: 349, expectedVat: 35, method: 'cash', paid: 400, manualConfirmed: false, key: randomUUID() });
    if (result.data.sales[0].change !== 51 || result.data.products[0].stock !== 1) throw new Error('Retail probe failed');
    await store.backup();
    store.logout();
    store.login('probe', 'Runtime-probe-password-2026!');
    if (store.integrityCheck().join() !== 'ok') throw new Error('SQLite integrity failed');
    console.log('[desktop-probe] Electron runtime SQLite/auth/checkout/backup probe passed', { electron: process.versions.electron, node: process.versions.node });
    store.close(); store = undefined;
    rmSync(directory, { recursive: true, force: true });
    app.exit(0);
  } catch (error) {
    console.error('[desktop-probe] Bundled runtime probe failed', error);
    store?.close();
    rmSync(directory, { recursive: true, force: true });
    app.exit(1);
  }
}).catch(error => { console.error('[desktop-probe] Electron startup failed', error); app.exit(1); });
