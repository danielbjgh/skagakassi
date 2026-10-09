import { BrowserWindow, screen } from 'electron';
import { z } from 'zod';
import type { DesktopSettings, CustomerDisplayInput } from '../lib/desktop-api.js';
import type { LocalProduct, LocalSale } from '../lib/local-retail.js';

export const displayInputSchema = z.object({
  phase: z.enum(['cart', 'payment']),
  lines: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(100000), version: z.number().int().min(1) }).strict()).max(200),
}).strict();
export interface DisplaySnapshot {
  phase: 'idle' | 'cart' | 'payment' | 'completed';
  lines: { name: string; quantity: number; price: number; gross: number }[];
  total: number;
  vat: number;
  paid?: number;
  change?: number;
  manualCard?: boolean;
}
const idle = (): DisplaySnapshot => ({ phase: 'idle', lines: [], total: 0, vat: 0 });
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const money = (value: number) => `${new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 }).format(value)} kr.`;

export function cartSnapshot(products: LocalProduct[], input: unknown): DisplaySnapshot {
  const parsed = displayInputSchema.parse(input);
  const seen = new Set<string>();
  let total = 0n;
  let vat = 0n;
  const lines = parsed.lines.map(line => {
    if (seen.has(line.productId)) throw new Error('Vara er tvítekin á skjá.');
    seen.add(line.productId);
    const product = products.find(p => p.id === line.productId && p.active && p.version === line.version);
    if (!product) throw new Error('Vara hefur breyst. Uppfærðu körfuna.');
    const gross = BigInt(product.price) * BigInt(line.quantity);
    const denominator = 10000n + BigInt(product.rate);
    total += gross;
    vat += (gross * BigInt(product.rate) + denominator / 2n) / denominator;
    if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Upphæð er of há.');
    return { name: product.name, quantity: line.quantity, price: product.price, gross: Number(gross) };
  });
  return { phase: lines.length ? parsed.phase : 'idle', lines, total: Number(total), vat: Number(vat) };
}

export function saleSnapshot(sale: LocalSale): DisplaySnapshot {
  return { phase: 'completed', lines: sale.lines.map(l => ({ name: l.name, quantity: l.quantity, price: l.price, gross: l.gross })), total: sale.gross, vat: sale.vat, paid: sale.paid, change: sale.change, manualCard: sale.method === 'manual_card' };
}

export function customerDisplayHtml(settings: DesktopSettings, snapshot: DisplaySnapshot): string {
  const is = settings.language === 'is';
  const title = snapshot.phase === 'completed' ? (settings.hardware.displayThankYou ?? (is ? 'Takk fyrir viðskiptin!' : 'Thank you!')) : snapshot.phase === 'payment' ? (is ? 'Til greiðslu' : 'Payment due') : snapshot.phase === 'cart' ? (is ? 'Karfan þín' : 'Your basket') : (settings.hardware.displayWelcome ?? (is ? 'Velkomin!' : 'Welcome!'));
  const logo = settings.receipt.logo ? `<img class="logo" src="${escape(settings.receipt.logo)}" alt="">` : '';
  const rows = snapshot.lines.map(l => `<tr><td>${escape(l.name)}<small>${l.quantity} × ${money(l.price)}</small></td><td>${money(l.gross)}</td></tr>`).join('');
  const status = snapshot.phase === 'completed' ? `<p class="status">${is ? 'Sala skráð' : 'Sale recorded'}${snapshot.manualCard ? (is ? ' · Kortagreiðsla staðfest handvirkt af gjaldkera' : ' · Card payment manually confirmed by cashier') : ''}</p><p>${is ? 'Greitt' : 'Paid'}: ${money(snapshot.paid ?? 0)} · ${is ? 'Til baka' : 'Change'}: ${money(snapshot.change ?? 0)}</p>` : '';
  return `<!doctype html><html lang="${settings.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>${escape(settings.business.name)}</title><style>html{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#edf5f5;color:#173e47;font:${settings.hardware.displayFontSize ?? 26}px 'Segoe UI',sans-serif;padding:4vw}.layout{max-width:1400px;margin:auto}header{display:flex;align-items:center;gap:24px;margin-bottom:32px}.logo{max-width:220px;max-height:120px;object-fit:contain}h1{font-size:1.7em;margin:0}h2{font-size:1.5em;margin:0 0 24px}.card{background:#fff;border:1px solid #cadfe2;border-radius:28px;padding:32px}.idle{text-align:center;padding:12vh 24px}table{width:100%;border-collapse:collapse}td{padding:18px 0;border-bottom:1px solid #cadfe2}td:last-child{text-align:right;white-space:nowrap;padding-left:20px}small{display:block;font-size:.72em;color:#44646c;margin-top:8px}.total{display:flex;justify-content:space-between;gap:24px;font-size:1.65em;font-weight:700;margin-top:30px;color:#076b77}.status{color:#076b77;font-weight:700}p{line-height:1.5}footer{margin-top:20px;color:#44646c;font-size:.7em}</style></head><body><div class="layout"><header>${logo}<h1>${escape(settings.business.name)}</h1></header><main class="card ${snapshot.phase === 'idle' ? 'idle' : ''}"><h2>${escape(title)}</h2>${snapshot.phase === 'idle' ? '' : `<table><tbody>${rows}</tbody></table><div class="total"><span>${is ? 'Samtals' : 'Total'}</span><span>${money(snapshot.total)}</span></div><p>${is ? 'VSK innifalinn' : 'VAT included'}: ${money(snapshot.vat)}</p>${status}`}</main></div></body></html>`;
}

export class CustomerDisplay {
  private window: BrowserWindow | null = null;
  private displayId: number | null = null;
  private snapshot = idle();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private rendering = false;
  private pending: { settings: DesktopSettings; snapshot: DisplaySnapshot } | null = null;

  async open(settings: DesktopSettings) {
    if (!settings.hardware.customerDisplay) throw new Error('Viðskiptavinaskjár er óvirkur.');
    const display = screen.getAllDisplays().find(d => d.id === settings.hardware.displayId);
    if (!display || display.id === screen.getPrimaryDisplay().id) throw new Error('Veldu tiltækan HDMI-aukaskjá, ekki aðalskjá gjaldkera.');
    this.close();
    this.displayId = display.id;
    const window = new BrowserWindow({ ...display.bounds, fullscreen: settings.hardware.displayFullscreen ?? true, autoHideMenuBar: true, backgroundColor: '#edf5f5', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, devTools: false } });
    this.window = window;
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', e => e.preventDefault());
    window.on('closed', () => { if (this.window === window) this.close(); });
    await this.render(settings, this.snapshot);
  }
  close() {
    const window = this.window;
    this.window = null;
    this.displayId = null;
    this.pending = null;
    this.snapshot = idle();
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (window && !window.isDestroyed()) window.destroy();
  }
  removed(id: number): boolean { if (this.displayId !== id) return false; this.close(); return true; }
  async update(settings: DesktopSettings, products: LocalProduct[], input: CustomerDisplayInput) {
    if (!this.window) return;
    const next = cartSnapshot(products, input);
    if (next.phase === 'idle' && this.snapshot.phase === 'completed') return;
    if (this.timer) clearTimeout(this.timer);
    this.snapshot = next;
    await this.render(settings, next);
  }
  async completed(settings: DesktopSettings, sale: LocalSale) {
    if (!this.window) return;
    if (this.timer) clearTimeout(this.timer);
    this.snapshot = saleSnapshot(sale);
    this.timer = setTimeout(() => { this.snapshot = idle(); void this.render(settings, this.snapshot).catch(error => console.error('[customer-display] Idle rendering failed', error)); }, (settings.hardware.displayCompletedSeconds ?? 10) * 1000);
    await this.render(settings, this.snapshot);
  }
  async cancelPayment(settings: DesktopSettings) {
    if (this.snapshot.phase !== 'payment') return;
    this.snapshot = { ...this.snapshot, phase: 'cart' };
    await this.render(settings, this.snapshot);
  }
  private async render(settings: DesktopSettings, snapshot: DisplaySnapshot) {
    this.pending = { settings, snapshot };
    if (this.rendering) return;
    this.rendering = true;
    try {
      while (this.pending && this.window && !this.window.isDestroyed()) {
        const next = this.pending;
        this.pending = null;
        const window = this.window;
        try { await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(customerDisplayHtml(next.settings, next.snapshot))}`); }
        catch (error) { if (this.window === window && !window.isDestroyed()) throw error; }
      }
    } finally { this.rendering = false; }
  }
}
