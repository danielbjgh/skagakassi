# Local retail workflows — delivery and acceptance boundary

## Implemented source

`src/desktop/retail-store.cts` executes fixed, validated commands inside privileged SQLite transactions. `src/components/DesktopRetail.tsx` exposes them under **Local retail / Staðbundin verslun** in the native application. The browser edition is unchanged and does not emulate SQLite with browser storage or Supabase.

This phase supports **one local location and the existing local owner account**. It is not the complete 43-section production specification. Local employee/custom-role administration, multi-location stock, remote synchronization, provider-authorized card payments, split payments, discounts, partial returns, gift cards, customers/credit/loyalty and full accounting/reporting remain separate work. No installer/hardware/compliance acceptance is inferred from source implementation.

### Products and inventory

- Create/edit products, unique SKU/nonempty barcode, activate/archive, VAT category, VAT-inclusive integer ISK sale/cost prices and optimistic version checks.
- Reasoned stock adjustments, immutable location-specific previous/change/resulting/cost movements.
- Negative stock denied by default; owner can explicitly enable the audited policy under register configuration. The actual stock/checkout actions enforce it.
- Current cost follows the last purchase receipt. This is not a FIFO/weighted-average inventory valuation implementation.

### Registers, shifts and cash

- Additional registers at the local location; one open shift per register, enforced in SQLite as well as transaction logic.
- Opening cash, signed cash entries with reasons, cash sales/expenses/refunds, counted cash, expected cash and discrepancy reason.
- Closing records are immutable. No subsequent cash entry can be inserted into a closed shift.
- Withdrawals/refunds cannot exceed recorded available cash. Record actual cash in first when necessary.

### Sales and corrections

- Product lookup and enabled keyboard-scanner auto-add, quantity edits, frozen cart price/VAT preview, explicit refresh of current catalog prices, open-register cash checkout, tender/change and stock updates.
- Integer/bigint money, mathematically extracted inclusive VAT rounded per line, stale product versions and stale total/VAT rejection, unique document numbers and idempotent transaction retries.
- Separate immutable line/product/name/SKU/cost/price/VAT and business/receipt/cashier/register snapshots. Future settings/catalog edits do not alter completed sales.
- Cash and **manually confirmed external card payments** only. The application never authorizes a card payment or executes a provider refund.
- Confirmed full void/return records a separate reversal, returns all units, preserves original totals/VAT and posts cash refund to a currently open shift on the original register. Old closed shifts are not edited.
- A reversed sale can have one linked replacement sale. The replacement has its own number and current price/VAT snapshots; original/reversal/replacement remain traceable. This intentionally requires two explicit financial operations: refund/void, then new checkout. Cancelling the replacement leaves a valid full reversal, not an erased original.
- Original receipt preview and manual native Windows print submission use document snapshots. The current selected Windows printer must be enabled/available. Printing failure never undoes a completed sale. Only an 80 mm-style layout is implemented here; configurable 58 mm/A4, copies and automatic printing remain production follow-ups.

### Suppliers and purchasing

- Supplier contact/reference create/edit/activation with optimistic version checks and before/after audit.
- Immutable purchase order with supplier/product/price/VAT snapshots and distinct document numbering.
- Partial receiving, immutable receipt lines, over-receiving rejection, idempotent retries, atomic stock/current-cost updates and before/after audit.
- Only entirely unreceived orders may be cancelled; received orders cannot silently disappear.
- Ordering/receiving does not execute payment or automatically create an expense. This prevents falsely claiming banking/accounting integration or silently double-counting procurement.

### Expenses

- Description/category, optional supplier snapshot, VAT-inclusive amount and historical VAT/exemption, cash or manual bank recording.
- Cash expense requires an open shift and posts a negative cash movement.
- Audited reversal retains the original expense/VAT. Returned cash posts to a currently open shift; manual bank recording/reversal never transfers money.

## Preservation and security

Schema version 2 is migrated atomically, including immutability triggers. Existing configured version-1 databases get a consistent `VACUUM INTO` snapshot and SHA-256 file in `migration-backups` before migration. Accounts/settings/audit are preserved; unknown/newer databases are refused.

No renderer SQL/filesystem primitive is exposed. The native host verifies the calling main window/frame, and `LocalStore.retail` requires a valid local owner session before invoking the engine. All product/supplier/configuration/stock/shift/financial mutations are audited. Immutability is enforced against ordinary application/SQL updates/deletes, not against an operating-system administrator replacing a database or dropping its triggers.

The owner audit screen currently displays the latest 100 entries; all records remain stored. Retail documents remain visible through the local module screens. Dedicated audit pagination/export and large-dataset performance acceptance are not delivered in this phase.

## Verification and installer gate

The build runs the existing foundation suite plus `retail-store.test.cts`. These are Node/SQLite backend checks, not browser/Windows GUI acceptance. See `IMPLEMENTATION_STATUS.md` for actual executed results.

`src/desktop/verify-windows.cts` detects the real build platform. On Windows it launches the actual Electron runtime probe (including checkout), then invokes the real NSIS packager, verifies the `.exe` exists and computes its SHA-256. On other platforms it explicitly reports Windows verification as **NOT EXECUTED**. Explicit Windows packaging fails on unsupported hosts instead of silently producing no installer.

Candidates produced inside an isolated verification workspace are not automatically a persistent/public download. A real retained, publisher-signed artifact and clean Windows install/update/offline/hardware acceptance evidence are still required before store-owner distribution. The manual CI workflow uploads an explicitly unverified candidate, not an approved public release.
