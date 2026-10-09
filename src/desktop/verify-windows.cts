import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

if (process.platform !== 'win32') {
  if (process.argv.includes('--require-windows')) throw new Error('A Windows build host is required for installer packaging.');
  console.log('[windows-verification] NOT EXECUTED: build host is', process.platform, '— actual Electron/Windows installer and physical hardware acceptance require Windows.');
} else {
  function run(script: string, args: string[], timeout: number) {
    const result = spawnSync(process.execPath, [script, ...args], { cwd: process.cwd(), shell: false, encoding: 'utf8', timeout, windowsHide: true });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.error || result.status !== 0) throw result.error ?? new Error(`Windows verification step failed with exit code ${result.status}`);
  }
  run(path.resolve('node_modules/electron/cli.js'), [path.resolve('.desktop-build/desktop/runtime-probe.cjs')], 60_000);
  run(path.resolve('node_modules/electron-builder/out/cli/cli.js'), ['--config','electron-builder.json','--win','nsis','--x64'], 600_000);
  const pkg = JSON.parse(readFileSync('package.json','utf8'));
  const filename = path.resolve('release', `SkagaKassi-Test-Setup-${pkg.version}-x64.exe`);
  if (!existsSync(filename)) throw new Error('Packaging returned without producing an installer.');
  const artifact = readFileSync(filename);
  const sha256 = createHash('sha256').update(artifact).digest('hex');
  writeFileSync(filename + '.sha256', sha256 + '\n');
  writeFileSync(path.resolve('release', 'windows-test-release.json'), JSON.stringify({ product: 'Skaga Kassi', version: pkg.version, filename: path.basename(filename), bytes: artifact.length, sha256, builtAt: new Date().toISOString(), platform: process.platform, releaseType: 'unverified-test', acceptance: { signing: 'not-verified', cleanInstall: 'not-executed', offlineReboot: 'not-executed', hardware: 'not-executed', updatePreservation: 'not-executed' } }, null, 2) + '\n');
  console.log('[windows-verification] Actual installer candidate built', { filename, sha256 });
  console.log('[windows-verification] TEST CANDIDATE ONLY: signing, clean install/update and physical hardware acceptance remain unverified. Isolated build artifacts must be retained before offering a download.');
}
