# Windows candidate build evidence

## Actual executed build

The production verification action ran in an **isolated Git working-tree overlay** and returned success. This was a real build, not a planned filename or placeholder download.

- Windows host reported by electron-builder: `10.0.26300`.
- Electron: `40.10.6`.
- Embedded Electron Node: `24.15.0`.
- electron-builder: `26.15.3`.
- Artifact generated: `release/NordurPOS-Setup-0.1.0-x64.exe`.
- SHA-256: `90fc3b8d5c5a492eb935f70478591a544189adfd3365223d52b2a10b852e7239`.
- Build snapshot identifier: `.dyad-build-qIopB7`.
- Total Node/SQLite regression tests: **35 passed, 0 failed, 0 skipped**.
- Strict desktop compilation and renderer production bundle: passed.

The actual Electron process printed:

> [desktop-probe] Electron runtime SQLite/auth/checkout/backup probe passed { electron: '40.10.6', node: '24.15.0' }

The actual packager reported the `nsis` x64 target, generated the installer and blockmap, and the verification helper checked the file's existence and computed the checksum above.

This checksum identifies that particular isolated candidate. It is not a checksum promise for future builds or subsequent working-tree changes. Always compute/verify the checksum of the exact artifact being distributed.

## Scope of the runtime probe

The probe launched the real Electron main process and dynamically loaded the local SQLite engine. It created a clearly labelled temporary test store/account/product, recorded stock and an open shift, completed a 349 kr. cash sale with 35 kr. included VAT and 51 kr. change, verified stock, backed up/checked the database and logged in again. Test files were removed afterward.

This proves the selected embedded runtime supports the SQLite/authentication/financial/backup code exercised by the probe. It **does not prove** sandboxed-renderer GUI interaction, installation, Windows reboot, printer/scanner/drawer/monitor operation, terminal authorization, full specification coverage or legal compliance.

## Not executed or not available

- No clean Windows installer execution or installed Desktop/Start menu launch.
- No installed first-run wizard/GUI checkout interaction or no-development-tools acceptance.
- No internet-disconnected Windows cold reboot.
- No actual printer output, keyboard scanner device, cash-drawer pulse, second-monitor/hot-unplug or payment-terminal acceptance.
- No installed upgrade/uninstall data-preservation test.
- No verified trusted publisher signature. Generic signing-tool messages in packaging output are not certificate/publisher verification.
- No production approval, legal certification or complete 51-step acceptance.
- No retained/public application download was created by the isolated build action. Artifact retention/export must be established before distribution. No fabricated link is shown.

The manually triggered Windows CI workflow can generate and retain an **unverified candidate artifact** for an authorized acceptance tester. Public store-owner distribution remains gated on a retained, authenticated signed artifact and recorded clean-machine/hardware acceptance results.

## Skaga Kassi 0.1.1 test candidate

- Visible web/native/mobile branding and NSIS product name changed to **Skaga Kassi**. Planned filename: `SkagaKassi-Test-Setup-0.1.1-x64.exe`; this is not proof of artifact delivery.
- Compatibility identifiers remain unchanged: `com.nordurpos.desktop`, `%APPDATA%\NordurPOS\pos.db`, `nordur-pos` protocol, preload bridge and browser preference keys. Existing business data and historical documents are not renamed.
- Type checking passed after branding/packaging changes.
- The production build action **timed out during snapshot setup**. No successful 0.1.1 Electron probe, regression-test execution, NSIS artifact or SHA-256 is claimed. No build logs were available from the server-log query.
- Artifact retention/public download remains **BLOCKED**: project-scoped tools cannot access the external isolated build-snapshot directory, and this attempt produced no accessible artifact. The old 0.1.0 checksum above must not be used for 0.1.1.
- A successful Windows packaging run now generates `release/windows-test-release.json` with actual byte size, version, SHA-256, build time and explicit unverified acceptance statuses. Windows CI retains it together with the actual `.exe` and `.sha256` for 14 days; the workflow has not been executed in this turn.
- Test downloads may be offered to acceptance testers once an actual artifact is retained; full production/hardware approval is not claimed or required merely to label a release as a test candidate. Publisher signing, clean installation, offline reboot, physical hardware and update/uninstall preservation still need independent Windows acceptance evidence.
