# Skaga Kassi — mandatory Windows production specification

**Status: required target architecture, not an implementation or certification claim.**

This specification records the owner's non-negotiable Windows/local-database requirements. It supersedes conflicting earlier **product design choices**, including use of a hosted database as the primary production database. It extends, rather than removes, the existing retail modules and Icelandic localization requirements. A web edition is not an alternative that satisfies this specification.

Core principle: **configuration instead of hard-coding; editable business configuration, protected financial history.**

Actual delivery and test results belong in [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md). Do not infer implementation from a requirement appearing below.

## 1. Windows desktop delivery

Deliver a downloadable x64 Windows installer, such as `RetailPOS-Setup-x64.exe`, for the Windows 11 target. The owner downloads it, double-clicks, installs, launches from Desktop or Start Menu, completes first-run setup and operates the POS.

Bundle all production runtime components, UI assets, fonts and necessary local dependencies. The installed application must not require Base44, Dyad, source access, separately installed Node.js/Python, developer tools, a terminal, npm commands, a development server or continuous internet. A bundled runtime is acceptable; asking the owner to install development tooling is not.

Updates must preserve the database, configuration, document identities and customer-display settings. Installation/update files must be separated from persistent application data. An executable filename or packaging configuration alone is not a delivered installer.

## 2. Primary local database

The primary production source of truth is **SQLite `pos.db` physically on the same Windows computer as the cashier application**. Local privileged business logic mediates all access.

Do not substitute Supabase, Base44, another cloud database, browser LocalStorage or IndexedDB for the primary financial database. Cloud services may be optional integrations only. Store local configuration in SQLite or appropriate secure local configuration; do not fetch required settings from cloud servers on startup.

Use normalized relationships, foreign keys, indexes, versioned migrations, atomic transactions, idempotency and tested locking/concurrency behavior. Preserve existing records during migrations; do not erase the current web data as a shortcut to desktop delivery. Any web-to-local migration must be explicit, validated, audited and backed up.

## 3. Offline-first operation

After installation and setup, disconnect internet and restart Windows. Employee login, register opening, product search, barcode scanning, cart operations, cash checkout, sales, inventory updates, customer lookup/creation, receipts/printing, returns/refunds, stock adjustments, suppliers, purchase orders, receiving, shift closing, dagsuppgjör, VSK/sales reports and local backups must work locally.

Internet may be needed only for inherently external services: cloud backup, update downloads, accounting synchronization, email, remote management and real card-provider communication. Offline mode must never falsely authorize a payment requiring an online provider.

## 4. Optional customer display

Provide **Viðskiptavinaskjár / Customer Display** under **Settings → Hardware → Customer Display**. Administrators can enable or disable it. Disabled or unavailable customer-display hardware must never block cashier checkout.

When enabled, the local application opens a dedicated customer-facing window. Display communication must be local and immediate, not routed through cloud services.

## 5. Second-monitor control

Enumerate connected Windows displays, let the administrator select a monitor, remember its identity and support fullscreen, borderless where appropriate and automatic opening. Settings include enabled, selected monitor, fullscreen and auto-open.

Do not represent browser popup positioning as verified Windows multi-monitor control. If the remembered monitor is missing, warn without interrupting checkout and offer safe reopen/reselection.

## 6. Live cart presentation

Show configurable store logo/name and each cart item's product, variant, quantity, unit price, discount and line total. Prominently show subtotal, discount, VSK and total, using ISK presentation such as `12.490 kr.`.

Adding/scanning, removing, quantity changes and discounts must update the display immediately without internet. Snapshot/render only customer-facing fields.

## 7. Customer-display state machine

- **Idle:** editable welcome heading/message, logo, optional image/slideshow, promotion and clock.
- **Cart:** current items and customer-facing totals.
- **Payment:** total due and actual payment status, for example `Til greiðslu`.
- **Completed:** truthful completion status, configured thank-you message and optional total, paid amount and change. `Greiðsla samþykkt` must not imply terminal authorization for a manually recorded card payment.
- After a configurable completed-sale timeout, return to idle. Idle timeout is independently configurable. Cancelled/failed payments must not enter successful-completion state.

## 8. Customer-display configuration

Administrators can configure:

- Enable, monitor, fullscreen, auto-start.
- Logo, background, welcome heading, welcome message and thank-you message.
- Show/hide product images, names, quantities, unit prices, discounts, VAT, subtotal, total, payment status, change, clock and store logo.
- Font size, logo size, product-image size, number of visible cart lines, layout, text alignment, idle timeout and completed-sale timeout.

Provide a visual preview where practical. Apply readability/contrast and scaling limits to prevent unreadable critical payment information. Persist configuration locally across app and Windows restarts.

## 9. Local promotional content

Administrators can create locally stored images, promotional banners, announcements and campaign slides. Configure promotions enabled, slide duration, order, active/inactive status and optional start/end dates.

Rotate active eligible slides during idle operation. Content must remain available offline; a remote image URL alone does not meet local-media storage requirements. Handle image/file input safely and preserve Icelandic Unicode text.

## 10. During-sale layouts

Support administrator selection of:

- Full-screen cart.
- Cart plus promotional panel.

Promotional content must not obscure current items, payment status or total.

## 11. Customer-display privacy

Never transmit or render passwords/PINs, employee/admin controls, cost prices, profit margins, supplier costs, internal notes or sensitive customer information. Use a narrowly allowlisted presentation payload, not a raw cart/product/customer/session object. Customer-window permissions must be separate from cashier/admin privileges.

## 12. Configuration principle

Normal business customization must be possible in administrator settings without source changes. Configuration is validated, permission-controlled, locally persistent and audited where important. A setting only counts as implemented if changing it actually changes the associated workflow.

## 13. Settings sections

Provide these sections:

General; Business; Localization; POS; Products; Inventory; Customers; Suppliers; Purchasing; Payments; Taxes / VSK; Receipts; Invoices; Registers; Shifts; Cash Drawer; Customer Display; Barcode Scanner; Receipt Printer; Label Printer; Employees; Roles; Permissions; Discounts; Loyalty; Gift Cards; Store Credit; Reports; Accounting; Backups; Hardware; Notifications; Security; Appearance; Numbering; Import / Export; System; Advanced.

Related configuration may share one underlying schema rather than diverging between overlapping pages. Do not add nonfunctional switches or sections that pretend unfinished capabilities work.

## 14. General settings

Editable application/store display name, default/secondary languages, country, currency, timezone, date/time/number formats and first day of week.

Defaults remain Iceland, IS, ISK/kr., is-IS with English, Atlantic/Reykjavik, DD.MM.YYYY and 24-hour time. Changing presentation/currency configuration must not silently reinterpret or redenominate completed financial records.

## 15. Business settings

Editable store name, legal company name, kennitala, VAT registration information, address, postal code, city, country, phone, email, website and logo. Kennitala is text with normalization and validation; foreign entities remain supported.

Use business snapshots for financial documents where required so edits do not silently rewrite historical documents.

## 16. Appearance settings

Editable store/POS logos, light/dark mode, interface density, product tile size, product-image visibility, category colors where applicable, button sizes, font scaling, sidebar behavior and POS layout preferences.

Critical totals, payment status and safety confirmations must remain readable and touch-usable in every supported configuration.

## 17. POS settings

Editable default POS screen; product grid/images/category-bar visibility; search/barcode behavior; auto-add scans; combine identical cart lines; successful/failed scan sounds; confirmation before clear/void; held-sale enablement/maximum; default quantity; negative-stock policy; price override and discount behavior; receipt behavior after sale.

Every setting must be enforced in the actual local action where relevant, not just visually. Holds, overrides or void settings must not be presented as working before their complete business logic exists.

## 18. Payment settings

Enable/disable, rename where configurable, reorder and choose supported icons/behavior for payment methods. Defaults include cash, debit card, credit card, gift card, store credit, bank transfer and other, with Icelandic/English labels.

Configuration cannot bypass provider authorization. Clearly distinguish pending, authorized, approved, declined, cancelled, reversed, error and manually recorded payments. Unconfigured terminals show **Not configured / Manual confirmation mode** as applicable. Gift-card/credit balances require atomic ledger operations, not editable balances.

## 19. Taxes / VSK settings

Create, edit and deactivate tax categories; set a default and assign products explicitly. Defaults: 24%, 11%, 0% and exempt. Exempt treatment must be distinguishable from zero-rated treatment. Rates and legal/accounting classifications remain configurable.

Support inclusive/exclusive pricing as required by the broader specification. For inclusive pricing, extract VAT mathematically, not by multiplying gross by the nominal rate. Store historical rate, category, gross, net, discounts, VAT and rounding snapshots. Rate changes never recalculate completed sales or original-VAT refunds.

## 20. Receipt settings

Editable logo, business name, kennitala, address, phone, email, header/footer, thank-you text, visibility of cashier/SKU/barcode/customer/VAT/payment/change, paper width, copies and auto-print. Support 58 mm, 80 mm and A4 where applicable, with live preview where practical.

Printing must use the actual supported local printer path and work offline. Browser print preview is not verification of thermal hardware or cash-drawer integration. Historical values come from original document snapshots; template changes cannot change historical amounts or tax.

## 21. Numbering settings

Support prefixes, initial starting number, length and optional year with patterns such as `SALE-{YEAR}-{NUMBER}`, `KV-{YEAR}-{NUMBER}`, `PO-{NUMBER}` and `RET-{NUMBER}`.

Generate numbers atomically. Restrict starting-number changes to appropriate initial setup and validate collision safety. Never renumber completed records or reuse a completed, voided or refunded document number. Corrections retain their own traceable references.

## 22. Product settings

Configure fields, default VAT, markup/category, inventory tracking, barcode requirements, SKU generation, images, variants, units, low-stock and negative-stock behavior. Support custom fields where practical with defined types/validation.

Current product edits never alter historical product-name, variant, SKU, price, cost or VAT snapshots.

## 23. Customer settings

Configure number format, required/optional fields, kennitala visibility, groups/default group, loyalty, store credit, marketing consent where applicable and practical custom fields. Ordinary retail kennitala remains optional. Customer privacy restrictions also apply to receipts/displays/exports as appropriate.

## 24. Inventory settings

Editable low-stock defaults, negative-stock policy, reorder defaults, stock-count behavior, adjustment/damage reasons and supported valuation settings.

Every actual stock change creates an immutable movement with location, previous/change/new quantity, type/reference/reason, employee and timestamp. Configuration must not silently change stock or financial history.

## 25. Employee settings

Configure employee roles, permissions, active status, assigned register/location, PIN/login behavior, manager approvals and session timeout. Authentication and permission enforcement must work locally when offline, using secure credential hashing, access controls and rate limiting.

## 26. Custom roles and permission editor

Provide Owner, Administrator, Manager, Cashier and Inventory Manager defaults, and allow custom roles such as Supervisor. Use permission checkboxes, not only a fixed-role selector.

Permissions include POS access; refund; void; discount; price override; view cost/profit; manage products/inventory/customers/suppliers/employees; view reports; edit settings/VAT; backup/restore; open drawer; close shift. Enforce permissions in local action handlers and sensitive data reads. Restrict role/permission escalation and preserve recoverable administrator access.

## 27. Granular settings permissions

Include View Settings and separate edit permissions for General, POS, VAT, Receipt, Payment, Hardware, Employee, Backup and Security settings. Owner/Administrator controls access. Editing settings cannot grant unauthorized financial privileges indirectly.

## 28. Settings audit log

Every important change records employee, setting/key, old value, new value and timestamp. This includes VAT, negative stock, numbering, payment enablement, display enablement and refund permissions. Do not log plaintext secrets. Normal users cannot edit/delete audit records.

## 29. Settings search

Search section names and actual setting labels/keywords, with Icelandic and English aliases. Queries such as `receipt`, `VSK` and `customer display` reveal the relevant settings, not only unrelated section headings. Search results respect permissions.

## 30. Safe resets

Provide Reset to Default for appropriate configuration with confirmation and audit. Appearance reset must not reset the database, transactions, numbering, balances, employee credentials or immutable history. Dangerous settings require appropriate permissions and warnings.

## 31. Configuration export/import

Authorized configuration export produces a versioned JSON file such as `pos-settings-backup.json`. Exclude secrets and financial records.

Import workflow: validate format/schema/values/permissions and supported capabilities; show proposed changes; require confirmation; create a settings backup; apply changes atomically; audit old/new values. Reject unknown or dangerous values rather than silently accepting them. Never overwrite historical financial documents through settings import. Support safe failure/rollback.

## 32. Advanced settings

Restricted technical settings may expose database diagnostics, backup paths, logging level, hardware/printer/display configuration, update channel and local service status. Normal cashiers must not access dangerous options. Warn before disruptive operations; no unrestricted filesystem/SQL command interface.

## 33. Editable, not destroyable

Products, customers, suppliers, employees, receipt templates, layout, display, payment methods and business configuration are editable according to permissions.

Completed sales/refunds, audit logs, closed shifts, historical VAT and historical prices are not ordinary editable records. Use authorized voids, reversals, corrections and refund documents instead. Preserve original history and financial/inventory reconciliation; archives are preferable to destructive financial deletion.

## 34. System → Database

Show actual database type **SQLite**, status, location, size, schema version, last integrity check and last backup in the desktop edition. Provide working Check Database, Backup Now and Open Backup Folder actions, protected by permissions.

Do not falsely label the current PostgreSQL web database SQLite. Ordinary users cannot directly edit database files from the application. Diagnostics must report actual checked results, not assumed health.

## 35. Backup settings

Editable automatic backups, frequency, retention, local/external backup directories and warning thresholds. Recommended defaults: automatic daily backups ON; backup before update, migration and restore ON.

Use a safe SQLite backup method that includes committed WAL state correctly. Verify backup integrity, handle unavailable external drives and disk-space/access failures, audit sensitive actions and preserve usable retention. Backup/restore must work locally without internet. Restore requires authorization, confirmation and a pre-restore backup; never claim integrity from file existence alone.

## 36. Central hardware page

Settings → Hardware includes Barcode Scanner, Receipt Printer, Cash Drawer, Customer Display, Label Printer and Payment Terminal. Each exposes actual enabled state, status, configuration and a working applicable test.

Unknown hardware models remain explicitly unconfigured until supported/tested. Printer tests must actually send a test job; drawer tests must require permission; terminal tests must not simulate successful authorization. Keyboard-wedge scanning can be supported without falsely claiming a proprietary driver integration.

## 37. Customer-display test mode

Provide Settings → Hardware → Customer Display → Test Display. Open the selected customer display with clearly labelled sample data, including:

- Nýmjólk 1L — 349 kr.
- Kaffi — 1.499 kr.
- VAT and total calculated consistently.
- `ÁÐÉÍÓÚÝÞÆÖ` and `áðéíóúýþæö`.

Allow visual confirmation of the actual second monitor. Test data must not create a sale, inventory movement or successful payment claim.

## 38. Monitor disconnection

Monitor removal must neither crash POS nor block checkout. Show a cashier/admin warning equivalent to **Customer display unavailable**. Allow safe reconnect/reopen/reselection after reconnection. Maintain a usable cashier monitor; handle missing remembered monitors at startup.

## 39. Local configuration persistence

Persist store, POS, display, hardware/printer, backup and security configuration locally. Offline cold startup after Windows restart must restore it without any Base44/Supabase/cloud request. Configuration storage permissions and backups must protect sensitive local data.

## 40. First-run wizard

Language → Business → VSK → Administrator → Register → Barcode Scanner → Receipt Printer → Cash Drawer → Customer Display → Backup → Finish.

At Customer Display ask whether a second customer-facing screen is used. YES: detect/select monitor, open test and save configuration. NO: disable display; it can be enabled later. Clearly distinguish intentionally disabled optional hardware from failed/unconfigured hardware. Do not require the owner to use development tools. Apply initial schema/configuration safely and never rerun setup destructively over an existing installation.

## 41. Required architecture

```text
Windows POS computer
├── Cashier monitor → local React UI
├── Optional customer monitor ← presentation-only live payload
└── Bundled local application host
    ├── Local employee authentication / session management
    ├── Business logic / permissions / input validation
    ├── Atomic financial operations / exact money / snapshots
    ├── Customer-display controller / monitor management
    ├── Native printing / hardware adapters
    ├── SQLite pos.db (same computer, source of truth)
    └── Local backups + optional external backup directory

Internet: optional external adapters only; not a core-operation dependency.
```

Use a secure desktop host with isolated UI and narrowly allowlisted IPC. Do not expose arbitrary filesystem, SQL, shell or hardware operations to the renderer/customer window. Electron or another appropriate host is an implementation option, not evidence of completion.

Each cashier PC requires a defined installation/database ownership model. Future cross-PC/store synchronization must be explicit, conflict-aware and audited. Independent offline databases cannot promise globally consistent stock, gift-card balances or credit without a synchronization/reservation policy.

## 42. Final acceptance gate

Execute **all 51 Windows acceptance steps** listed in [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md), from downloading/installing on a clean PC through second-monitor operations, offline reboot/login/cash sale/printing, SQLite verification, dagsuppgjör/VSK reports, persistent settings/history, verified backups and update preservation.

Only mark a production requirement PASS after the real applicable test succeeds. A web backend PASS does not become a SQLite/Windows PASS. A browser popup or print preview does not prove native monitor/printing acceptance. Record application/installer version, Windows environment, hardware models, evidence and date; report FAIL or NOT IMPLEMENTED rather than fabricate a pass. All required steps must succeed before the product is accepted as complete.

The broader 15 Icelandic transaction/VAT acceptance tests still apply and must be rerun against the actual local desktop backend and documents; previous PostgreSQL tests are not portable evidence.

## 43. Platform limitations and external packaging

This repository is currently a **React/Vite web project maintained in Dyad**, not a verified Base44 desktop export. Its installed dependencies/scripts do not presently include a native host, SQLite runtime or Windows installer build. Existing Supabase authentication/SQL functions require internet and are web-edition functionality only.

The available preview/build verification produces web assets. It does not provide clean-Windows installation testing, actual monitor detection, connected printer/drawer/terminal access or evidence of offline desktop operation. Base44-specific capabilities cannot be verified from this repository and must not be claimed.

If native delivery requires an external Windows packaging layer, provide/export its real application host, secure IPC adapter, local authentication, SQLite schema/migrations/business logic, local settings/media, display controller, printing/hardware adapters, backup system, installer configuration and automated tests. Documentation, interfaces or empty scaffolds alone are not those working components. Build/package on a suitable environment and test the actual executable on Windows; do not shift developer tooling requirements to the store owner.

Do not replace an unavailable native capability with a cloud implementation and call it equivalent. Preserve working web modules and records while porting applicable logic, but verify local transaction guarantees independently. No legal, tax, fiscal-device or payment-terminal certification is implied.

## Mandatory delivery checklist

The product must deliver: downloadable installer; real Windows desktop app; same-PC SQLite; offline core operations; Icelandic/English; ISK; configurable Icelandic VSK; barcode scanner; thermal printing; cash drawer; optional second screen; display enable/disable/live cart/promotions/design settings; extensive administrator, POS, receipt, VAT, payment, custom-role, hardware, appearance, business and backup configuration; settings search/audit/import/export/safe reset; automatic local and external backups; data/settings preserved across updates.

**None of these may be labelled delivered solely because this specification lists them.** Current implementation remains separately and truthfully documented.
