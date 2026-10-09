# Skaga Kassi — implementation and verification status

## Authoritative production requirements

[WINDOWS_POS_SPECIFICATION.md](./WINDOWS_POS_SPECIFICATION.md) defines the mandatory Windows, same-computer SQLite, offline-operation, customer-display and administrator-configuration requirements. Those requirements supersede conflicting earlier product design choices. This file describes delivered capabilities and evidence only; it does not relax the production requirements.

The repository contains the desktop foundation and local retail phase described in [WINDOWS_FOUNDATION.md](./WINDOWS_FOUNDATION.md) and [LOCAL_RETAIL.md](./LOCAL_RETAIL.md). A real Windows NSIS candidate has now been built and the actual Electron runtime probe passed. Clean-install/offline-reboot/GUI/hardware acceptance and public distribution remain unexecuted. This is not a production Windows acceptance PASS.

## Delivery boundary

The running preview remains the **Supabase/PostgreSQL web edition**. The native branch uses same-PC SQLite and does not initialize cloud authentication. Web accounts/data are not copied, overwritten or silently synchronized with the local database.

Local source implements owner authentication, setup/configuration/audit/backups, product/stock administration, registers/shifts/cash, atomic checkout, original receipt snapshots/native manual print commands, full reversals/linked replacement sales, suppliers, purchasing/partial receiving and expenses/reversals. Current native scope is **one location and the local owner account**, cash and explicitly confirmed manual external payments. Employee/custom roles, partial refunds, split payments, customers/credit/loyalty, provider payments, live customer display, advanced receipt layout/auto-print, full accounting/reports and backup restore remain unfinished. Drawer/terminal switches remain unconfigured preferences, not working adapters. Do not deploy as the complete specified commercial POS.

## Executed native/software verification

- Project-wide renderer TypeScript: **PASS**.
- Production build and strict desktop TypeScript compilation: **PASS**.
- Foundation SQLite tests: **16/16 PASS**. Retail SQLite tests: **19/19 PASS**. Total **35/35 PASS** in the build machine's Node runtime. Covers authorization, atomicity, Unicode/hashing/reopen/lockout, protected configuration/history, safe receipt HTML, inclusive VAT/change, stale values, idempotency, multi-line rollback, negative-stock policy, closed shifts, reversals/replacement links, supplier snapshots, partial receiving, expenses, two-connection version/open-shift guards and preserving migration backups.
- Actual Windows Electron probe: **PASS** with **Electron 40.10.6 / embedded Node 24.15.0**. Executed local setup/login, product/stock creation, shift opening, cash checkout (349 kr., 35 kr. VAT, 51 kr. change), inventory effects, SQLite backup/integrity and re-login inside the real Electron main runtime. This is not a renderer/GUI or physical hardware test.
- Actual Windows x64 NSIS candidate build: **PASS**, electron-builder **26.15.3**, Windows build host reported **10.0.26300**. Candidate **NordurPOS-Setup-0.1.0-x64.exe**, SHA-256 **90fc3b8d5c5a492eb935f70478591a544189adfd3365223d52b2a10b852e7239**. See [WINDOWS_BUILD_EVIDENCE.md](./WINDOWS_BUILD_EVIDENCE.md).
- The candidate was generated in an **isolated verification workspace**, not a retained/public application download. Signing-tool invocation appeared in build output, but no trusted publisher certificate/identity or signature acceptance was verified. No signing PASS is claimed.
- Clean installer execution, installed GUI workflows, no-development-tools launch, offline Windows reboot, actual receipt output, scanner/drawer/second-monitor/disconnection/terminal behavior, installed update/uninstall preservation: **NOT EXECUTED**.
- Bundled DM Sans assets and independent native UI chunk are present. Build-only test/probe/packager scripts are excluded from the store-owner package.
- Native audit screen currently shows the latest 100 entries; all records remain stored. Full audit pagination/export and large-dataset performance remain future work.

Web data was preserved. All automated test identities/data lived in temporary fixtures and were removed by test/probe cleanup.

## Working web scope

- English/Icelandic interface resources; ISK whole-króna display; Reykjavík timestamp formatting; light/dark preferences.
- Supabase email authentication, callback and recovery handling, private workspace setup and owner employee record.
- Fifteen relational tables, tenant RLS on each, explicit role grants, read-only browser table access and permission-checked financial/employee RPCs.
- Fictional starter products and explicitly recorded opening inventory; authenticated workspaces contain no seeded sales.
- Product creation/editing, unique SKU/barcode constraints, explicit product VAT rate, inventory search, low-stock indicators, stock adjustments and movement ledger.
- Product/barcode POS search, cart quantities, percentage cart discounts, customer attachment and integer/BigInt preview totals.
- Atomic cash checkout; optional **manually recorded** card payments only, disabled by default. No terminal authorization or fund transfer is performed.
- Database stock row locking, validated request keys and duplicate-payload checks, transaction numbers and immutable price/cost/VAT/business snapshots.
- Filtered sales history, snapshot receipt view and browser print stylesheet.
- Authorized **full** refunds with original VAT reversal, reason, timestamp and optional resellable stock restoration. Refund entry records a ledger event; external payment must be reversed independently.
- Customer creation/search, optional checksum-valid kennitala and customer purchase totals.
- Employee management with real roster, generated EMP identifiers, contact details, default-role selection, active/inactive status, assigned locations, filters, pagination, CSV export and per-employee audit history.
- Email-bound seven-day invitation links, verified-email acceptance, idempotent acceptance, revocation and invitation status. Invitation email delivery is not configured; administrators manually share links.
- Owner/Administrator-only staff management and private staff-data RLS. Protected owner/self-access; deactivation blocks subsequent POS requests without deleting sales or audit records.
- Location-assignment checks for POS, inventory/sales reads and refunds. Inventory Manager can manage products/stock and see costs but cannot administer employees or change settings.
- Business/receipt-footer/manual-payment settings, setting audit records, read-only audit history and JSON configuration export.
- VAT/profit report using sale snapshots and dated refunds; custom periods, two-month presets, UTF-8 formula-safe CSV exports.
- Dashboard date presets, sales charts, payment distribution, top products, inventory alerts and receipt links. Anonymous charts are clearly labelled sample data.

## Web-edition limitations (separate from the local retail phase)

Phase 1 is partial: web employee administration is implemented, but there is no custom-role/permission editor, location administration, granular settings editor, register assignment, PIN login or offline authentication. Products currently use category/brand/variant text rather than full normalized master entities. Checkout selects the first authorized assigned location by code (the owner has access to all locations). No register/location selector or inter-PC synchronization is implemented.

No split payments, partial refunds, exchanges, holds, line discounts/price overrides, manager approvals, shift/register cash ledger, purchasing/receiving, supplier management, stock counts/transfers, customer groups, gift cards, store credit, loyalty, expenses, CSV imports, accounting mappings/export, email receipts, label printing, configuration import, native customer display or backup/restore. Navigation for unstarted modules explicitly says **Not implemented**; it contains no fake CRUD controls.

English/Icelandic screen strings are centralized. Technical database audit/action values, user-entered product names and backend error text are not all translated. The tax engine currently handles inclusive prices with explicit basis-point rates; a tax-category administration system, exempt-vs-zero distinctions, exclusive pricing and configurable rounding are not complete. Document numbers currently use a global monotonically increasing KV sequence, not configurable per-installation/year sequences.

## Icelandic acceptance tests

Tests marked PASS below were actually executed against PostgreSQL financial functions in a rollback-isolated test workspace. They verify **backend behavior only**, not browser interaction, real hardware, Windows, payment-provider authorization or SQLite. The suite creates and rolls back all test identities, catalog, sales and refund records. A synthesized checksum-valid identifier is test input, not asserted to belong to a fictional legal entity or a real person.

| # | Test | Result | Evidence / boundary |
|---|---|---|---|
| 1 | One 24% product, card | PASS (backend/manual recording only) | 2,490 kr. gross; 482 kr. VAT. Not a real card authorization. |
| 2 | One 11% product, cash | PASS (backend) | 349 kr. gross; 35 kr. VAT; 500 kr. received; 151 kr. change. |
| 3 | Mixed 24% + 11% | PASS (backend) | 2,839 kr. gross; 517 kr. VAT. |
| 4 | Discount transaction | PASS (backend) | 10% of 2,490 = 249 kr.; 2,241 charged; 434 VAT. |
| 5 | Partial mixed-VAT refund | NOT IMPLEMENTED | Only full refunds currently supported. |
| 6 | Full refund | PASS (backend recording) | Original gross/VAT reversed; resellable stock restored. No external funds moved. |
| 7 | Split cash/card | NOT IMPLEMENTED | Single payment method only. |
| 8 | Customer Icelandic characters | PASS (backend) | Þóra Ævarsdóttir round-tripped unchanged. |
| 9 | Business customer kennitala | PASS (backend text/checksum) | Synthesized test identifier retained as text. Business-specific invoice workflow incomplete. |
| 10 | Receipt Icelandic characters | FAIL (not verified end-to-end) | Receipt implemented, but browser/hardware printing was not executed. |
| 11 | End-of-day reconciliation | NOT IMPLEMENTED | No shift ledger. |
| 12 | VAT change preserves sale | PASS (backend) | Sale-line snapshot unchanged after product rate edit. |
| 13 | Price change preserves receipt data | PASS (backend data) | Sale-line snapshot unchanged after product price edit; visual reprint not executed. |
| 14 | Duplicate checkout | PASS (backend) | Identical request returned same sale ID; one sale exists. |
| 15 | Refund after VAT change | PASS (backend/full refund) | Original mixed-VAT refund reversed 517 kr., not current product VAT. |

Additional executed backend checks: insufficient-stock rejection PASS; cashier unauthorized stock adjustment rejection PASS; cashier cost redaction and raw-table restriction PASS; null cart rejection PASS; changed retry payload rejection PASS; stale expected-total rejection PASS. Concurrent multi-connection last-item race testing has not been executed. Authentication/signup/browser interaction tests have not been automated in this environment.

## Windows acceptance checklist

The full clean-install/GUI/offline-reboot/hardware acceptance scenarios below are **NOT EXECUTED**. This does not mean every underlying feature is unimplemented: the separately scoped Node/Electron/installer evidence above covers implemented software behavior, not these acceptance scenarios.

| # | Required Windows acceptance test | Status |
|---|---|---|
| 1 | Download Windows installer | NOT EXECUTED |
| 2 | Install on clean Windows PC | NOT EXECUTED |
| 3 | Launch without development tools | NOT EXECUTED |
| 4 | Complete native first-run setup | NOT EXECUTED |
| 5 | Verify local pos.db | NOT EXECUTED |
| 6 | Create products in Windows app | NOT EXECUTED |
| 7 | Create inventory in Windows app | NOT EXECUTED |
| 8 | Configure barcode scanner | NOT EXECUTED |
| 9 | Configure receipt printer | NOT EXECUTED |
| 10 | Enable customer display | NOT EXECUTED |
| 11 | Connect second monitor | NOT EXECUTED |
| 12 | Select monitor | NOT EXECUTED |
| 13 | Open native POS | NOT EXECUTED |
| 14 | Cashier screen on primary monitor | NOT EXECUTED |
| 15 | Customer screen on second monitor | NOT EXECUTED |
| 16 | Scan product on native POS | NOT EXECUTED |
| 17 | Immediate customer-display cart | NOT EXECUTED |
| 18 | Change native cart quantity | NOT EXECUTED |
| 19 | Customer-display quantity update | NOT EXECUTED |
| 20 | Apply discount on native POS | NOT EXECUTED |
| 21 | Customer-display discount update | NOT EXECUTED |
| 22 | Complete native cash payment | NOT EXECUTED |
| 23 | Thank-you display | NOT EXECUTED |
| 24 | Display change | NOT EXECUTED |
| 25 | Return display to idle | NOT EXECUTED |
| 26 | Disable display without stopping POS | NOT EXECUTED |
| 27 | Continue checkout with display disabled | NOT EXECUTED |
| 28 | Re-enable display | NOT EXECUTED |
| 29 | Persist display settings | NOT EXECUTED |
| 30 | Disconnect internet | NOT EXECUTED |
| 31 | Restart Windows offline | NOT EXECUTED |
| 32 | Launch POS offline | NOT EXECUTED |
| 33 | Offline employee login | NOT EXECUTED |
| 34 | Open shift offline | NOT EXECUTED |
| 35 | Scan products offline | NOT EXECUTED |
| 36 | Complete offline cash sale | NOT EXECUTED |
| 37 | Print native receipt offline | NOT EXECUTED |
| 38 | Verify sale in SQLite | NOT EXECUTED |
| 39 | Verify local inventory | NOT EXECUTED |
| 40 | Generate dagsuppgjör offline | NOT EXECUTED |
| 41 | Generate VSK report offline | NOT EXECUTED |
| 42 | Edit local settings | NOT EXECUTED |
| 43 | Restart native app | NOT EXECUTED |
| 44 | Persist local settings | NOT EXECUTED |
| 45 | Preserve local history after settings change | NOT EXECUTED |
| 46 | Create local backup | NOT EXECUTED |
| 47 | Verify backup integrity | NOT EXECUTED |
| 48 | Install native update | NOT EXECUTED |
| 49 | Preserve SQLite after update | NOT EXECUTED |
| 50 | Preserve settings after update | NOT EXECUTED |
| 51 | Preserve display settings after update | NOT EXECUTED |

## Required production architecture (not yet delivered)

Use a packaged Windows desktop host (e.g. Electron with an isolated preload and no renderer Node access) with an allowlisted typed IPC adapter. Authentication, authorization, validation and every financial transaction must execute in privileged local business logic, not in renderer code. Store SQLite in the application's per-installation user-data directory, separate from executable/update files. Enable foreign keys, transactions, WAL, busy timeout and tested locking/idempotency semantics. Port and independently test the web financial invariants; PostgreSQL RPCs cannot be assumed to work in SQLite unchanged.

Bundle UI fonts, all artwork, runtime, printing libraries and promotions. The optional customer window must receive presentation-only payloads (no costs, customer private fields or internal notes); enumerate monitors in the privileged process, remember stable display identity and recover from monitor removal without blocking checkout. Implement real receipt-printer/cash-drawer adapters for selected models rather than treating browser print as native hardware support.

Use vetted salted password/PIN hashing and rate limiting for local employee login. Implement local roles/permissions and immutable audited settings. Use SQLite's online backup mechanisms; verify backup integrity and support safe pre-migration/update/restore backups. Build and sign a Windows x64 installer on an appropriate Windows build environment and execute the complete clean-machine acceptance checklist before distributing.

Each cashier PC has independent offline state. There is **no implemented inter-PC/store synchronization**. Globally shared inventory, gift cards or credit cannot be strongly consistent while all PCs are disconnected. A future sync protocol requires installation IDs, collision-free document identity, append-only financial events, explicit ownership/reservations and conflict policies. Never claim independent databases share a single live balance without those guarantees.

External terminal, email, accounting and cloud-backup adapters remain separate optional integrations. No legal certification or verified Icelandic compliance is claimed.

## Build verification

Project-wide TypeScript checks: PASS. Vite production build: PASS. Client error-log snapshot: no recorded errors (not an interaction test). Database check: all twelve application tables have RLS enabled; zero test users, test workspaces, sales or refunds remained after rollback-isolated verification. Native/browser acceptance remains as documented above.

## Employee module verification

Executed `public.pos_staff_verification()` in rollback-isolated PostgreSQL fixtures. All 22 checks below returned PASS for backend behavior only:

- Owner provisioning; invitation idempotency; duplicate email rejection; changed-invitation-payload rejection.
- Wrong-email and unverified-email rejection; acceptance and replay produce one employee; expired/revoked invitation rejection.
- Cashier management denial; authenticated-role RLS prevents private roster, invitations and staff audit disclosure.
- Cross-workspace employee and location changes rejected; unassigned location hidden by RLS; existing workspace membership cannot be moved through an invite.
- Owner protection; self-access protection; administrator roster retrieval; Inventory Manager stock permission.
- Deactivation blocks checkout and preserves original sales and before/after audit; verified account email changes synchronize employee contact and create audit history.

Existing POS/VAT backend regression suite was rerun and retained its documented results; partial refunds, split payments and shift reconciliation remain unimplemented, and receipt-printing acceptance remains unverified. Zero test accounts and test invitations remained after rollback; all 15 public application tables have RLS.

Project-wide TypeScript check: PASS. Vite production build after employee implementation: PASS. Browser signup/email delivery/interaction acceptance has not been executed, so no end-to-end browser PASS is claimed. This does not change any Windows acceptance status.

## Current rebranding and delivery status

**Skaga Kassi 0.1.1** branding/configuration is implemented without changing persisted identities or data locations. Type checking passed. The new production build attempt timed out during verification snapshot setup; the prior 0.1.0 build evidence is historical only. No 0.1.1 installer, checksum, retained download or Windows acceptance is claimed. See [WINDOWS_BUILD_EVIDENCE.md](./WINDOWS_BUILD_EVIDENCE.md).
