# Skaga Kassi — Windows foundation

## Delivery boundary

This phase adds **desktop source and an installer-building pipeline**, not a downloadable or production-approved Windows application. No retained/public `.exe` is available in the application workspace. The build now attempts actual runtime probing and NSIS candidate generation on a Windows host; see IMPLEMENTATION_STATUS.md for executed evidence. There is no fabricated download link. Store owners must eventually receive the verified installer, never source code, Node.js or development commands.

The existing Supabase web edition and its data remain separate and unchanged. See [LOCAL_RETAIL.md](./LOCAL_RETAIL.md) for the subsequent retail delivery and preserving schema-2 migration. The desktop foundation does not import the web application or initialize its cloud authentication. **Web sales/products/employees are not copied into SQLite**, and local employee administration remains unimplemented. Local checkout, shifts, suppliers, purchasing/receiving and expenses are implemented in the follow-up documented in LOCAL_RETAIL.md. Do not mistake the desktop settings interface for a complete POS.

## Architecture and implemented source

- Electron host: `src/desktop/main.cts`; isolated, sandboxed preload: `src/desktop/preload.cts`.
- Fixed typed IPC methods, sender/main-frame checks, Node disabled in the renderer, external navigation/new windows blocked, permission requests denied, network requests blocked. Local static assets are served by a bounded `nordur-pos://app` protocol with restrictive CSP.
- Independently loaded React interface: `src/pages/DesktopFoundation.tsx`; the web routes remain in `src/App.tsx`.
- SQLite store: `%APPDATA%\NordurPOS\pos.db`, independent of executable/installer paths. One app instance per Windows account; foreign keys, WAL, busy timeout and immediate transactions. An existing unknown/newer database is refused, never overwritten.
- First-run wizard: language → business → VAT → local owner → register → scanner → printer → drawer → optional customer display → backups → confirmation. Re-running setup is rejected atomically.
- Offline owner username/password authentication; unique normalized username, random salt, scrypt hash, persistent five-attempt/five-minute lockout and configurable inactivity expiry. Local employee/role administration is a later phase; no manager/administrator account can yet be created locally.
- Locally persisted business data, configurable VAT basis points, first register, receipt header/footer/PNG/JPEG logo, hardware preferences, language, security and backup configuration.
- Append-only audit records enforced by SQLite triggers, recording old/new settings and authenticated actor. This is application-level immutability, **not proof against an OS administrator editing the database directly**. Passwords, salts and hashes are not exposed to the renderer or audit.
- Manual and automatic daily SQLite online backups while the app runs; include committed WAL state, integrity/foreign-key checks, SHA-256 sidecar manifest and bounded retention of application-created files. Shutdown waits for an in-flight backup. Missing/unwritable directories produce an error and preserve the original database.
- Keyboard-wedge scanner input test. Native OS printer enumeration and actual test print submission. An accepted spool job is **not** physical-print confirmation.
- Optional second-monitor enumeration/selection and explicit sample display, including Icelandic characters and 1,848 kr. gross / 325 kr. included sample VAT. Main monitor selection is refused. Disconnect closes the sample window and warns; no financial/private customer data is sent.
- Cash-drawer/payment-terminal toggles only persist preferences. They remain unconfigured; no drawer command, terminal authorization or payment transfer is performed. Customer-display live checkout mirroring is not implemented.
- Bundled DM Sans typography; no Google Fonts request is required.

## Packaging and publisher workflow

`electron-builder.json` describes a per-user Windows x64 NSIS installer with bundled Electron/Node runtime, selectable installation directory, Start menu/desktop shortcuts and retained app data on uninstall. Package updates use the same fixed user-data directory. Preservation during real install/update/uninstall still requires Windows acceptance testing.

The manually triggered `Windows installer candidate` workflow uses a Windows runner to:

1. Install build dependencies.
2. Typecheck the renderer and compile the privileged desktop source.
3. Execute foundation and retail SQLite/authentication/financial/configuration/backup tests.
4. Run a **real Electron process** to probe SQLite, offline local authentication and backup availability in its embedded Node runtime. The installer job must stop if the builtin/runtime combination is unsupported.
5. Build an actual x64 installer candidate and record its SHA-256 hash.
6. Upload the candidate as an explicitly **unverified** build artifact; do not publish it as a public store-owner download.

No code-signing certificate is configured. Unsigned candidates may trigger Windows SmartScreen and are not production-approved. A public download must point to an actual built, authenticated publisher-signed and Windows-accepted artifact with recorded version/checksum. No GitHub build was triggered in this editing environment.

## Verification boundary

Tests in `src/desktop/local-store.test.cts` run against SQLite in the build machine's Node runtime, not through the browser or Windows GUI. They cover cold database reopen, no-fetch authentication, Unicode, salted hashes, atomic setup, authorization, persistent lockout, validation, tax/register settings, immutable audit, WAL-safe backups, checksums, retention, daily scheduling, failure preservation, unknown/newer database refusal and session expiry.

The actual Windows Electron probe and NSIS candidate build have passed; see WINDOWS_BUILD_EVIDENCE.md for exact versions/checksum. This was an isolated build, not installed-product acceptance. No clean-machine install, offline reboot, actual printer/drawer/monitor test, installer upgrade preservation or production acceptance result is claimed from Node/Vite/type checks.

## Required follow-up phases

- Local employees/custom permissions, advanced checkout (partial returns, split payments, discounts/holds/approvals), customers/credit/loyalty and complete offline reporting.
- Inventory counts/transfers and accounting integrations. Core suppliers, purchasing/receiving and expenses are delivered in LOCAL_RETAIL.md, not yet a complete general ledger.
- Advanced receipt layouts/copies/auto-print, device-specific printer/drawer/terminal adapters and privacy-limited live customer display.
- Authorized backup restore with pre-restore backup and installer-update backup/preservation acceptance. Schema-1→2 migration backup/preservation is implemented and regression-tested.
- Retain/verify-sign the actual installer artifact, clean-machine GUI/offline/hardware/update acceptance and gated public distribution.

The complete authoritative acceptance list remains in `WINDOWS_POS_SPECIFICATION.md`; this foundation does not relax it.
