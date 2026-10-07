# Norður POS — implementation and verification status

## Authoritative production requirements

[WINDOWS_POS_SPECIFICATION.md](./WINDOWS_POS_SPECIFICATION.md) defines the mandatory Windows, same-computer SQLite, offline-operation, customer-display and administrator-configuration requirements. Those requirements supersede conflicting earlier product design choices. This file describes delivered capabilities and evidence only; it does not relax the production requirements.

The specification update does not deliver a native runtime or installer and does not change any existing financial data or test results. All 51 Windows acceptance steps below remain **NOT IMPLEMENTED**.

## Delivery boundary

This repository currently delivers a **web workspace**, backed by Supabase/PostgreSQL. It is **not** the approved offline Windows/SQLite production product. Supabase is not presented as its primary production database. Internet is required to authenticate, read and save this web workspace. Browser storage contains only authentication and presentation preferences, not a financial database.

No Windows installer, desktop runtime, SQLite database, native hardware driver, certified payment integration or legal certification has been delivered. Do not deploy this edition as the specified offline commercial POS.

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

## Not completed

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

Every Windows test is **NOT IMPLEMENTED** for this edition. Web counterparts are not evidence of Windows acceptance.

| # | Required Windows acceptance test | Status |
|---|---|---|
| 1 | Download Windows installer | NOT IMPLEMENTED |
| 2 | Install on clean Windows PC | NOT IMPLEMENTED |
| 3 | Launch without development tools | NOT IMPLEMENTED |
| 4 | Complete native first-run setup | NOT IMPLEMENTED |
| 5 | Verify local pos.db | NOT IMPLEMENTED |
| 6 | Create products in Windows app | NOT IMPLEMENTED |
| 7 | Create inventory in Windows app | NOT IMPLEMENTED |
| 8 | Configure barcode scanner | NOT IMPLEMENTED |
| 9 | Configure receipt printer | NOT IMPLEMENTED |
| 10 | Enable customer display | NOT IMPLEMENTED |
| 11 | Connect second monitor | NOT IMPLEMENTED |
| 12 | Select monitor | NOT IMPLEMENTED |
| 13 | Open native POS | NOT IMPLEMENTED |
| 14 | Cashier screen on primary monitor | NOT IMPLEMENTED |
| 15 | Customer screen on second monitor | NOT IMPLEMENTED |
| 16 | Scan product on native POS | NOT IMPLEMENTED |
| 17 | Immediate customer-display cart | NOT IMPLEMENTED |
| 18 | Change native cart quantity | NOT IMPLEMENTED |
| 19 | Customer-display quantity update | NOT IMPLEMENTED |
| 20 | Apply discount on native POS | NOT IMPLEMENTED |
| 21 | Customer-display discount update | NOT IMPLEMENTED |
| 22 | Complete native cash payment | NOT IMPLEMENTED |
| 23 | Thank-you display | NOT IMPLEMENTED |
| 24 | Display change | NOT IMPLEMENTED |
| 25 | Return display to idle | NOT IMPLEMENTED |
| 26 | Disable display without stopping POS | NOT IMPLEMENTED |
| 27 | Continue checkout with display disabled | NOT IMPLEMENTED |
| 28 | Re-enable display | NOT IMPLEMENTED |
| 29 | Persist display settings | NOT IMPLEMENTED |
| 30 | Disconnect internet | NOT IMPLEMENTED |
| 31 | Restart Windows offline | NOT IMPLEMENTED |
| 32 | Launch POS offline | NOT IMPLEMENTED |
| 33 | Offline employee login | NOT IMPLEMENTED |
| 34 | Open shift offline | NOT IMPLEMENTED |
| 35 | Scan products offline | NOT IMPLEMENTED |
| 36 | Complete offline cash sale | NOT IMPLEMENTED |
| 37 | Print native receipt offline | NOT IMPLEMENTED |
| 38 | Verify sale in SQLite | NOT IMPLEMENTED |
| 39 | Verify local inventory | NOT IMPLEMENTED |
| 40 | Generate dagsuppgjör offline | NOT IMPLEMENTED |
| 41 | Generate VSK report offline | NOT IMPLEMENTED |
| 42 | Edit local settings | NOT IMPLEMENTED |
| 43 | Restart native app | NOT IMPLEMENTED |
| 44 | Persist local settings | NOT IMPLEMENTED |
| 45 | Preserve local history after settings change | NOT IMPLEMENTED |
| 46 | Create local backup | NOT IMPLEMENTED |
| 47 | Verify backup integrity | NOT IMPLEMENTED |
| 48 | Install native update | NOT IMPLEMENTED |
| 49 | Preserve SQLite after update | NOT IMPLEMENTED |
| 50 | Preserve settings after update | NOT IMPLEMENTED |
| 51 | Preserve display settings after update | NOT IMPLEMENTED |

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
