import type { LocalRetailCommand, LocalRetailResult } from './local-retail.js';
export type DesktopLanguage = 'is' | 'en';
export interface DesktopSettings {
  language: DesktopLanguage;
  business: { name: string; address: string; kennitala: string; phone: string; email: string; website: string };
  vat: { standard: number; reduced: number };
  inventory?: { allowNegativeStock: boolean };
  receipt: { header: string; footer: string; logo: string };
  register: { name: string };
  hardware: { scanner: boolean; printer: boolean; printerName: string; drawer: boolean; customerDisplay: boolean; displayId: number | null; terminal: boolean; displayFullscreen?: boolean; displayAutoOpen?: boolean; displayWelcome?: string; displayThankYou?: string; displayCompletedSeconds?: number; displayFontSize?: number };
  backup: { directory: string; automatic: boolean; retention: number };
  security: { idleMinutes: number };
}
export interface DesktopUser { id: string; name: string; username: string; role: 'owner' }
export interface DesktopAudit { id: number; action: string; actor: string | null; createdAt: string; before: unknown; after: unknown }
export interface DesktopState {
  initialized: boolean;
  user: DesktopUser | null;
  language?: DesktopLanguage;
  settings?: DesktopSettings;
  audit?: DesktopAudit[];
  databasePath?: string;
  lastBackup?: string | null;
}
export interface DesktopSetup { settings: DesktopSettings; administrator: { name: string; username: string; password: string } }
export interface CustomerDisplayInput { phase: 'cart' | 'payment'; lines: { productId: string; quantity: number; version: number }[] }
export interface DesktopAPI {
  getState(): Promise<DesktopState>;
  retail(command: LocalRetailCommand): Promise<LocalRetailResult>;
  touchSession(): Promise<void>;
  setup(input: DesktopSetup): Promise<DesktopState>;
  login(username: string, password: string): Promise<DesktopState>;
  logout(): Promise<DesktopState>;
  saveSettings(settings: DesktopSettings): Promise<DesktopState>;
  backup(): Promise<{ filename: string; sha256: string }>;
  integrityCheck(): Promise<string[]>;
  chooseBackupDirectory(): Promise<string | null>;
  chooseLogo(): Promise<string | null>;
  printers(): Promise<{ name: string; displayName: string }[]>;
  printTest(draft?: DesktopSettings): Promise<void>;
  printSale(saleId: string): Promise<void>;
  screens(): Promise<{ id: number; label: string; primary: boolean; width: number; height: number }[]>;
  testDisplay(draft?: DesktopSettings): Promise<void>;
  openDisplay(): Promise<void>;
  updateDisplay(input: CustomerDisplayInput): Promise<void>;
  closeDisplay(): Promise<void>;
}
declare global { interface Window { nordurDesktop?: DesktopAPI } }
export const defaultDesktopSettings = (): DesktopSettings => ({
  language: 'is',
  business: { name: '', address: '', kennitala: '', phone: '', email: '', website: '' },
  vat: { standard: 2400, reduced: 1100 },
  inventory: { allowNegativeStock: false },
  receipt: { header: '', footer: 'Takk fyrir viðskiptin!', logo: '' },
  register: { name: 'Kassi 1' },
  hardware: { scanner: true, printer: false, printerName: '', drawer: false, customerDisplay: false, displayId: null, terminal: false },
  backup: { directory: '', automatic: true, retention: 14 },
  security: { idleMinutes: 15 },
});
