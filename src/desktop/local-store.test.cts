import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { LocalStore } from './local-store.cjs';
import type { DesktopSetup } from '../lib/desktop-api.js';

const password = 'Sterkt-staðbundið-lykilorð-2026!';
function input(directory: string): DesktopSetup {
  return {
    administrator: { name: 'Þóra Ævarsdóttir', username: 'Þóra', password },
    settings: {
      language: 'is', business: { name: 'Prófunarverslun — ekki raunveruleg sala', address: 'Ægisgata', kennitala: '', phone: '', email: '', website: '' },
      vat: { standard: 2400, reduced: 1100 }, receipt: { header: 'ÁÐÉÍÓÚÝÞÆÖ', footer: 'áðéíóúýþæö', logo: '' },
      register: { name: 'Kassi 1' }, hardware: { scanner: true, printer: false, printerName: '', drawer: false, customerDisplay: false, displayId: null, terminal: false },
      backup: { directory: path.join(directory, 'backups'), automatic: true, retention: 2 }, security: { idleMinutes: 15 },
    },
  };
}
function fixture() {
  const directory = mkdtempSync(path.join(tmpdir(), 'nordur-local-test-'));
  const store = new LocalStore(directory);
  return { directory, store, close: () => { store.close(); rmSync(directory, { recursive: true, force: true }); } };
}

test('fresh database exposes no private configuration or audit before setup', () => {
  const f = fixture(); try { assert.deepEqual(f.store.getState(), { initialized: false, user: null }); } finally { f.close(); }
});
test('atomic first setup stores Unicode, register and distinct zero/exempt tax categories', () => {
  const f = fixture(); try {
    const state = f.store.setup(input(f.directory));
    assert.equal(state.user?.name, 'Þóra Ævarsdóttir'); assert.equal(state.settings?.receipt.header, 'ÁÐÉÍÓÚÝÞÆÖ');
    const db = new DatabaseSync(f.store.databasePath, { readOnly: true });
    try { assert.equal(db.prepare('SELECT count(*) AS n FROM registers').get()?.n, 1); assert.equal(db.prepare('SELECT count(*) AS n FROM tax_categories WHERE basis_points=0').get()?.n, 2); } finally { db.close(); }
  } finally { f.close(); }
});
test('passwords are salted hashes and never appear in state or audit', () => {
  const f = fixture(); try {
    const state = f.store.setup(input(f.directory)); assert.ok(!JSON.stringify(state).includes(password));
    const db = new DatabaseSync(f.store.databasePath, { readOnly: true });
    try { const row = db.prepare('SELECT salt,password_hash FROM users').get()!; assert.equal(String(row.salt).length, 32); assert.equal(String(row.password_hash).length, 128); assert.notEqual(row.password_hash, password); } finally { db.close(); }
  } finally { f.close(); }
});
test('re-running setup cannot replace an existing owner or configuration', () => {
  const f = fixture(); try { const state = f.store.setup(input(f.directory)); const other = input(f.directory); other.settings.business.name = 'Overwrite'; assert.throws(() => f.store.setup(other), /þegar lokið/); assert.equal(f.store.getState().user?.id, state.user?.id); assert.equal(f.store.getState().settings?.business.name, state.settings?.business.name); } finally { f.close(); }
});
test('authentication survives cold restart without fetch or cloud access', t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Network disabled in this backend test'); });
  const f = fixture(); f.store.setup(input(f.directory)); f.store.close();
  const reopened = new LocalStore(f.directory);
  try { assert.equal(reopened.getState().user, null); assert.equal(reopened.login('ÞÓRA', password).user?.name, 'Þóra Ævarsdóttir'); } finally { reopened.close(); rmSync(f.directory, { recursive: true, force: true }); }
});
test('unauthenticated configuration, integrity and backup commands are rejected', async () => {
  const f = fixture(); try { const state = f.store.setup(input(f.directory)); f.store.logout(); assert.throws(() => f.store.saveSettings(state.settings!), /Innskráning/); assert.throws(() => f.store.integrityCheck(), /Innskráning/); await assert.rejects(f.store.backup(), /Innskráning/); assert.deepEqual(f.store.getState(), { initialized: true, user: null, language: 'is' }); } finally { f.close(); }
});
test('five failed attempts lock authentication across restart', () => {
  const f = fixture(); f.store.setup(input(f.directory)); f.store.logout();
  for (let i = 0; i < 5; i++) assert.throws(() => f.store.login('þóra', 'wrong-password'), /rangt/);
  f.store.close(); const reopened = new LocalStore(f.directory);
  try { assert.throws(() => reopened.login('þóra', password), /fimm mínútur/); } finally { reopened.close(); rmSync(f.directory, { recursive: true, force: true }); }
});
test('invalid settings and active SVG logos are rejected without writes', () => {
  const f = fixture(); try {
    const state = f.store.setup(input(f.directory)); const settings = state.settings!;
    assert.throws(() => f.store.saveSettings({ ...settings, backup: { ...settings.backup, retention: 0 } }));
    assert.throws(() => f.store.saveSettings({ ...settings, receipt: { ...settings.receipt, logo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' } }));
    assert.throws(() => f.store.saveSettings({ ...settings, business: { ...settings.business, kennitala: 'not-a-kennitala' } }));
    assert.equal(f.store.getState().audit?.length, 1);
  } finally { f.close(); }
});
test('settings changes atomically update register, VAT and before/after audit', () => {
  const f = fixture(); try {
    const old = f.store.setup(input(f.directory)).settings!;
    const next = { ...old, register: { name: 'Kassi Þ' }, vat: { standard: 2500, reduced: 1200 }, receipt: { ...old.receipt, footer: 'Nýr fótur' } };
    const state = f.store.saveSettings(next); assert.deepEqual(state.audit?.[0].before, old); assert.deepEqual(state.audit?.[0].after, next);
    const db = new DatabaseSync(f.store.databasePath, { readOnly: true });
    try { assert.equal(db.prepare("SELECT basis_points FROM tax_categories WHERE code='standard'").get()?.basis_points, 2500); assert.equal(db.prepare('SELECT name FROM registers').get()?.name, 'Kassi Þ'); } finally { db.close(); }
  } finally { f.close(); }
});
test('audit records reject direct update and deletion at database level', () => {
  const f = fixture(); try {
    f.store.setup(input(f.directory)); const db = new DatabaseSync(f.store.databasePath);
    try { assert.throws(() => db.exec("UPDATE audit_logs SET action='changed'"), /immutable/); assert.throws(() => db.exec('DELETE FROM audit_logs'), /immutable/); } finally { db.close(); }
    assert.equal(f.store.getState().audit?.length, 1);
  } finally { f.close(); }
});
test('WAL-safe backup contains committed changes and a matching SHA-256 manifest', async () => {
  const f = fixture(); try {
    const old = f.store.setup(input(f.directory)).settings!; f.store.saveSettings({ ...old, receipt: { ...old.receipt, footer: 'Gögn sem eru enn í WAL' } });
    const result = await f.store.backup(); const filename = path.join(old.backup.directory, result.filename);
    const bytes = await readFile(filename); assert.equal(createHash('sha256').update(bytes).digest('hex'), result.sha256);
    const manifest = JSON.parse(await readFile(filename + '.json', 'utf8')); assert.equal(manifest.sha256, result.sha256);
    const db = new DatabaseSync(filename, { readOnly: true });
    try { assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok'); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0); assert.equal(JSON.parse(String(db.prepare('SELECT value FROM settings').get()?.value)).receipt.footer, 'Gögn sem eru enn í WAL'); } finally { db.close(); }
    assert.equal(f.store.getState().audit?.[0].action, 'backup.completed');
  } finally { f.close(); }
});
test('backup retention keeps latest backup and leaves unrelated files untouched', async () => {
  const f = fixture(); try {
    const settings = f.store.setup(input(f.directory)).settings!;
    await f.store.backup(); writeFileSync(path.join(settings.backup.directory, 'unrelated.txt'), 'preserve');
    await f.store.backup(); const last = await f.store.backup(); const files = await readdir(settings.backup.directory);
    assert.equal(files.filter(file => file.endsWith('.db')).length, 2); assert.ok(files.includes(last.filename)); assert.ok(files.includes('unrelated.txt'));
  } finally { f.close(); }
});
test('automatic backup runs without a user session and is daily/idempotent', async () => {
  const f = fixture(); try {
    f.store.setup(input(f.directory)); f.store.logout(); await f.store.runScheduledBackup(); await f.store.runScheduledBackup();
    const state = f.store.login('þóra', password); assert.ok(state.lastBackup);
    assert.equal(state.audit?.filter(entry => entry.action === 'backup.completed').length, 1); assert.equal(state.audit?.find(entry => entry.action === 'backup.completed')?.actor, null);
  } finally { f.close(); }
});
test('missing/unwritable backup directory fails visibly without modifying original configuration', async () => {
  const f = fixture(); try {
    const settings = f.store.setup(input(f.directory)).settings!; const file = path.join(f.directory, 'not-a-directory'); writeFileSync(file, 'preserve');
    f.store.saveSettings({ ...settings, backup: { ...settings.backup, directory: file } }); await assert.rejects(f.store.backup());
    assert.equal(f.store.getState().audit?.[0].action, 'backup.failed'); assert.deepEqual(f.store.integrityCheck(), ['ok']);
    f.store.saveSettings(settings); await f.store.backup();
  } finally { f.close(); }
});
test('unknown and newer databases are preserved and refused rather than reset', () => {
  for (const newer of [false, true]) {
    const directory = mkdtempSync(path.join(tmpdir(), 'nordur-version-test-')); const filename = path.join(directory, 'pos.db');
    const db = new DatabaseSync(filename); db.exec("CREATE TABLE preserved(value TEXT); INSERT INTO preserved VALUES('Keep me');" + (newer ? 'PRAGMA user_version=3;' : '')); db.close();
    try { assert.throws(() => new LocalStore(directory), newer ? /nýrri/ : /Óþekktur/); const check = new DatabaseSync(filename, { readOnly: true }); try { assert.equal(check.prepare('SELECT value FROM preserved').get()?.value, 'Keep me'); assert.equal(check.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='users'").get()?.n, 0); } finally { check.close(); } } finally { rmSync(directory, { recursive: true, force: true }); }
  }
});
test('expired sessions cannot read protected data or change settings', t => {
  const f = fixture(); try {
    const settings = f.store.setup(input(f.directory)).settings!; f.store.saveSettings({ ...settings, security: { idleMinutes: 1 } });
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() }); t.mock.timers.tick(61_000);
    assert.equal(f.store.getState().user, null); assert.throws(() => f.store.saveSettings(settings), /Innskráning/);
  } finally { f.close(); }
});
