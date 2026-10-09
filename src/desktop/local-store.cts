import { DatabaseSync, backup as sqliteBackup } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, writeFile, rename, unlink, readdir } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { DesktopSettings, DesktopSetup, DesktopState, DesktopUser } from '../lib/desktop-api.js';
import type { LocalRetailCommand } from '../lib/local-retail.js';
import { RetailStore } from './retail-store.cjs';
import { migrateRetail } from './retail-schema.cjs';

const text = (max: number) => z.string().max(max);
const requiredText = (max: number) => text(max).trim().min(1);
const usernameSchema = requiredText(80).regex(/^[\p{L}\p{N}._@+\-]+$/u).transform(value => value.toLowerCase());
const passwordSchema = z.string().min(12).max(128);
const logoSchema = text(350_000).refine(value => {
  if (!value) return true;
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2], 'base64');
  return bytes.length <= 256_000 && (match[1] === 'png'
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255);
}, 'Lógó þarf að vera PNG/JPEG og að hámarki 256 KB.');
const kennitalaSchema = text(24).transform(value => value.replace(/[\s-]/g, '')).refine(value => {
  if (!value) return true;
  if (!/^\d{9}[089]$/.test(value)) return false;
  const digits = value.split('').map(Number);
  const weights = [3, 2, 7, 6, 5, 4, 3, 2];
  const checksum = 11 - weights.reduce((sum, weight, i) => sum + weight * digits[i], 0) % 11;
  let day = Number(value.slice(0, 2));
  if (day > 40) day -= 40;
  const month = Number(value.slice(2, 4));
  const year = Number(value.slice(4, 6)) + ({ '0': 2000, '9': 1900, '8': 1800 }[value[9]] ?? 0);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (checksum === 11 ? 0 : checksum) === digits[8] && day > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}, 'Ógild kennitala.');
export const settingsSchema = z.object({
  language: z.enum(['is', 'en']),
  business: z.object({ name: requiredText(160), address: text(500), kennitala: kennitalaSchema, phone: text(80), email: text(200).refine(value => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Ógilt netfang.'), website: text(300) }).strict(),
  vat: z.object({ standard: z.number().int().min(0).max(10000), reduced: z.number().int().min(0).max(10000) }).strict(),
  inventory: z.object({ allowNegativeStock: z.boolean() }).strict().default({ allowNegativeStock: false }),
  receipt: z.object({ header: text(2000), footer: text(2000), logo: logoSchema }).strict(),
  register: z.object({ name: requiredText(80) }).strict(),
  hardware: z.object({ scanner: z.boolean(), printer: z.boolean(), printerName: text(300), drawer: z.boolean(), customerDisplay: z.boolean(), displayId: z.number().int().nullable(), terminal: z.boolean(), displayFullscreen: z.boolean().default(true), displayAutoOpen: z.boolean().default(true), displayWelcome: text(300).default('Velkomin!'), displayThankYou: text(300).default('Takk fyrir viðskiptin!'), displayCompletedSeconds: z.number().int().min(2).max(120).default(10), displayFontSize: z.number().int().min(18).max(48).default(26) }).strict(),
  backup: z.object({ directory: text(2048), automatic: z.boolean(), retention: z.number().int().min(1).max(365) }).strict(),
  security: z.object({ idleMinutes: z.number().int().min(1).max(120) }).strict(),
}).strict();
const setupSchema = z.object({ settings: settingsSchema, administrator: z.object({ name: requiredText(120), username: usernameSchema, password: passwordSchema }).strict() }).strict();
type UserRow = { id: string; name: string; username: string; role: 'owner'; active: number; salt: string; password_hash: string; failed_attempts: number; locked_until: number };

export class LocalStore {
  readonly databasePath: string;
  private readonly db: DatabaseSync;
  private session: DesktopUser | null = null;
  private lastActivity = 0;
  private backupRunning = false;
  private backupFinished: Promise<void> | null = null;

  constructor(private readonly directory: string) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.databasePath = path.join(directory, 'pos.db');
    this.db = new DatabaseSync(this.databasePath);
    try {
      this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
      const version = Number(this.db.prepare('PRAGMA user_version').get()?.user_version);
      if (version > 2) throw new Error('Gagnagrunnurinn er nýrri en þessi útgáfa. Gögn voru ekki yfirskrifuð.');
      if (version === 0) {
        if (this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().length) throw new Error('Óþekktur gagnagrunnur. Fyrirliggjandi gögn voru ekki yfirskrifuð.');
        this.db.exec(`BEGIN IMMEDIATE;
          CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL) STRICT;
          CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK(role='owner'), active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), salt TEXT NOT NULL, password_hash TEXT NOT NULL, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0) STRICT;
          CREATE TABLE locations (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL) STRICT;
          CREATE TABLE registers (id TEXT PRIMARY KEY, location_id TEXT NOT NULL REFERENCES locations(id), code TEXT NOT NULL UNIQUE, name TEXT NOT NULL) STRICT;
          CREATE TABLE tax_categories (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, basis_points INTEGER NOT NULL CHECK(basis_points BETWEEN 0 AND 10000), exempt INTEGER NOT NULL CHECK(exempt IN (0,1))) STRICT;
          CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
          CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, actor TEXT, before_json TEXT, after_json TEXT, created_at TEXT NOT NULL) STRICT;
          CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT,'Audit records are immutable'); END;
          CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT,'Audit records are immutable'); END;
          PRAGMA user_version=1;
          COMMIT;`);
      }
      const existing = this.configured();
      migrateRetail(this.db, directory);
      if (version === 1 && existing) this.audit('schema.migrated', null, { version: 1 }, { version: 2, backupDirectory: 'migration-backups' });
      this.db.exec('PRAGMA journal_mode=WAL;');
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  private transaction<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = work(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  private audit(action: string, actor: string | null, before: unknown, after: unknown) {
    this.db.prepare('INSERT INTO audit_logs(action,actor,before_json,after_json,created_at) VALUES(?,?,?,?,?)').run(action, actor, before === null ? null : JSON.stringify(before), after === null ? null : JSON.stringify(after), new Date().toISOString());
  }
  private configured(): boolean { return !!this.db.prepare('SELECT id FROM settings WHERE id=1').get(); }
  private configuration(): DesktopSettings {
    const row = this.db.prepare('SELECT value FROM settings WHERE id=1').get();
    if (!row) throw new Error('Fyrstu uppsetningu er ekki lokið.');
    return settingsSchema.parse(JSON.parse(String(row.value)));
  }
  private authorize(): DesktopUser {
    const user = this.session;
    if (!user) throw new Error('Innskráning er nauðsynleg.');
    const row = this.db.prepare('SELECT active,role FROM users WHERE id=?').get(user.id);
    if (!row || row.active !== 1 || row.role !== 'owner' || Date.now() - this.lastActivity > this.configuration().security.idleMinutes * 60_000) {
      this.session = null;
      throw new Error('Innskráning rann út. Skráðu þig aftur inn.');
    }
    this.lastActivity = Date.now();
    return user;
  }
  retail(command: LocalRetailCommand) {
    const user = this.authorize();
    return new RetailStore(this.db, () => this.configuration(), (action, actor, before, after) => this.audit(action, actor, before, after)).execute(command, user);
  }
  authorizeConfiguration() { if (this.configured()) this.authorize(); }
  touchSession() { this.authorize(); }
  getState(): DesktopState {
    const initialized = this.configured();
    const loggedOut = { initialized, user: null, ...(initialized ? { language: this.configuration().language } : {}) };
    if (!this.session) return loggedOut;
    try { this.authorize(); } catch { return loggedOut; }
    const rows = this.db.prepare('SELECT id,action,actor,before_json,after_json,created_at FROM audit_logs ORDER BY id DESC LIMIT 100').all();
    return {
      initialized, user: { ...this.session! }, settings: this.configuration(), databasePath: this.databasePath,
      lastBackup: String(this.db.prepare("SELECT value FROM metadata WHERE key='last_backup'").get()?.value ?? '') || null,
      audit: rows.map(row => ({ id: Number(row.id), action: String(row.action), actor: row.actor === null ? null : String(row.actor), createdAt: String(row.created_at), before: row.before_json === null ? null : JSON.parse(String(row.before_json)), after: row.after_json === null ? null : JSON.parse(String(row.after_json)) })),
    };
  }
  setup(input: DesktopSetup): DesktopState {
    const parsed = setupSchema.parse(input);
    if (!parsed.settings.backup.directory) parsed.settings.backup.directory = path.join(this.directory, 'backups');
    const id = randomUUID();
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(parsed.administrator.password, salt, 64).toString('hex');
    this.transaction(() => {
      if (this.configured()) throw new Error('Uppsetningu er þegar lokið. Engin gögn voru yfirskrifuð.');
      this.db.prepare('INSERT INTO users(id,name,username,role,salt,password_hash) VALUES(?,?,?,?,?,?)').run(id, parsed.administrator.name, parsed.administrator.username, 'owner', salt, hash);
      this.db.prepare('INSERT INTO settings(id,value) VALUES(1,?)').run(JSON.stringify(parsed.settings));
      const location = randomUUID();
      this.db.prepare('INSERT INTO locations(id,code,name) VALUES(?,?,?)').run(location, 'LOC-001', parsed.settings.business.name);
      this.db.prepare('INSERT INTO registers(id,location_id,code,name) VALUES(?,?,?,?)').run(randomUUID(), location, 'REG-001', parsed.settings.register.name);
      for (const [code, basisPoints, exempt] of [['standard', parsed.settings.vat.standard, 0], ['reduced', parsed.settings.vat.reduced, 0], ['zero', 0, 0], ['exempt', 0, 1]] as const) this.db.prepare('INSERT INTO tax_categories(id,code,name,basis_points,exempt) VALUES(?,?,?,?,?)').run(randomUUID(), code, exempt ? 'Undanþegið VSK' : `${basisPoints / 100}%`, basisPoints, exempt);
      this.audit('installation.setup', id, null, { settings: parsed.settings, administrator: { name: parsed.administrator.name, username: parsed.administrator.username } });
    });
    this.session = { id, name: parsed.administrator.name, username: parsed.administrator.username, role: 'owner' };
    this.lastActivity = Date.now();
    return this.getState();
  }
  login(username: string, password: string): DesktopState {
    const normalized = usernameSchema.parse(username);
    z.string().min(1).max(128).parse(password);
    const row = this.db.prepare('SELECT * FROM users WHERE username=?').get(normalized) as UserRow | undefined;
    if (row && row.locked_until > Date.now()) {
      this.audit('auth.login_blocked', row.id, null, { username: normalized });
      throw new Error('Of margar tilraunir. Reyndu aftur eftir fimm mínútur.');
    }
    const hash = scryptSync(password, row?.salt ?? 'unregistered-local-account', 64);
    const expected = row ? Buffer.from(row.password_hash, 'hex') : Buffer.alloc(64);
    const matches = expected.length === hash.length && timingSafeEqual(hash, expected);
    if (!row || !row.active || !matches) {
      this.transaction(() => {
        if (row) {
          const failures = row.locked_until > 0 && row.locked_until <= Date.now() ? 1 : row.failed_attempts + 1;
          this.db.prepare('UPDATE users SET failed_attempts=?,locked_until=? WHERE id=?').run(failures, failures >= 5 ? Date.now() + 300_000 : 0, row.id);
        }
        this.audit('auth.login_failed', row?.id ?? null, null, { username: normalized });
      });
      throw new Error('Notandanafn eða lykilorð er rangt.');
    }
    this.transaction(() => {
      this.db.prepare('UPDATE users SET failed_attempts=0,locked_until=0 WHERE id=?').run(row.id);
      this.audit('auth.login', row.id, null, { username: normalized });
    });
    this.session = { id: row.id, name: row.name, username: row.username, role: row.role };
    this.lastActivity = Date.now();
    return this.getState();
  }
  logout(): DesktopState {
    if (this.session) this.audit('auth.logout', this.session.id, null, null);
    this.session = null;
    return this.getState();
  }
  saveSettings(input: DesktopSettings): DesktopState {
    const user = this.authorize();
    const settings = settingsSchema.parse(input);
    if (!settings.backup.directory) throw new Error('Veldu afritamöppu.');
    const before = this.configuration();
    this.transaction(() => {
      this.db.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));
      this.db.prepare('UPDATE registers SET name=? WHERE code=?').run(settings.register.name, 'REG-001');
      this.db.prepare('UPDATE locations SET name=? WHERE code=?').run(settings.business.name, 'LOC-001');
      for (const [code, rate] of Object.entries(settings.vat)) this.db.prepare('UPDATE tax_categories SET name=?,basis_points=? WHERE code=?').run(`${rate / 100}%`, rate, code);
      this.audit('settings.updated', user.id, before, settings);
    });
    return this.getState();
  }
  integrityCheck(): string[] {
    this.authorize();
    return this.db.prepare('PRAGMA integrity_check').all().map(row => String(row.integrity_check));
  }
  async backup(): Promise<{ filename: string; sha256: string }> {
    return this.createBackup(this.authorize().id);
  }
  async runScheduledBackup(): Promise<void> {
    if (!this.configured() || this.backupRunning || !this.configuration().backup.automatic) return;
    const last = String(this.db.prepare("SELECT value FROM metadata WHERE key='last_backup'").get()?.value ?? '');
    if (last && Date.now() - Date.parse(last) < 86_400_000) return;
    await this.createBackup(null);
  }
  private async createBackup(actor: string | null): Promise<{ filename: string; sha256: string }> {
    if (this.backupRunning) throw new Error('Afritun stendur þegar yfir.');
    const settings = this.configuration();
    this.backupRunning = true;
    let finish!: () => void;
    this.backupFinished = new Promise<void>(resolve => { finish = resolve; });
    const filename = `nordur-pos-backup-${new Date().toISOString().replace(/:/g, '-')}-${randomUUID()}.db`;
    const finalPath = path.join(settings.backup.directory, filename);
    const tempPath = finalPath + '.tmp';
    try {
      mkdirSync(settings.backup.directory, { recursive: true, mode: 0o700 });
      await sqliteBackup(this.db, tempPath);
      const copy = new DatabaseSync(tempPath, { readOnly: true });
      try {
        if (copy.prepare('PRAGMA integrity_check').all().some(row => row.integrity_check !== 'ok')) throw new Error('Heilleikapróf afrits mistókst.');
        if (copy.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Tengsl í afriti eru ekki heil.');
      } finally { copy.close(); }
      const sha256 = createHash('sha256').update(await readFile(tempPath)).digest('hex');
      const createdAt = new Date().toISOString();
      await writeFile(finalPath + '.json.tmp', JSON.stringify({ formatVersion: 1, schemaVersion: Number(this.db.prepare('PRAGMA user_version').get()?.user_version), createdAt, filename, sha256 }, null, 2), { flag: 'wx', mode: 0o600 });
      await rename(tempPath, finalPath);
      await rename(finalPath + '.json.tmp', finalPath + '.json');
      this.transaction(() => {
        this.db.prepare("INSERT INTO metadata(key,value) VALUES('last_backup',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(createdAt);
        this.audit('backup.completed', actor, null, { filename, sha256, automatic: actor === null });
      });
      const files = (await readdir(settings.backup.directory, { withFileTypes: true }))
        .filter(file => file.isFile() && file.name !== filename && /^nordur-pos-backup-[0-9TZ.\-]+-[a-f0-9\-]{36}\.db$/.test(file.name))
        .map(file => file.name).sort().reverse();
      for (const old of files.slice(settings.backup.retention - 1)) {
        await unlink(path.join(settings.backup.directory, old));
        await unlink(path.join(settings.backup.directory, old + '.json')).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error; });
        this.audit('backup.retention_removed', actor, { filename: old }, null);
      }
      return { filename, sha256 };
    } catch (error) {
      await unlink(tempPath).catch(() => {});
      await unlink(finalPath + '.json.tmp').catch(() => {});
      this.audit('backup.failed', actor, null, { message: error instanceof Error ? error.message : 'Backup failed' });
      throw error;
    } finally { this.backupRunning = false; finish(); this.backupFinished = null; }
  }
  async waitForBackup(): Promise<void> { await this.backupFinished; }
  close() { this.session = null; this.db.close(); }
}
