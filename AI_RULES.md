# Tech Stack

- You are building a React application.
- Use TypeScript.
- Use React Router. KEEP the routes in src/App.tsx
- Always put source code in the src folder.
- Put pages into src/pages/
- Put components into src/components/
- The main page (default page) is src/pages/Index.tsx
- UPDATE the main page to include the new components. OTHERWISE, the user can NOT see any components!
- ALWAYS try to use the shadcn/ui library.
- Tailwind CSS: always use Tailwind CSS for styling components. Utilize Tailwind classes extensively for layout, spacing, colors, and other design aspects.

Available packages and libraries:

- The lucide-react package is installed for icons.
- You ALREADY have ALL the shadcn/ui components and their dependencies installed. So you don't need to install them again.
- You have ALL the necessary Radix UI components installed.
- Use prebuilt components from the shadcn/ui library after importing them. Note that these files shouldn't be edited, so make new components if you need to change them.

# POS Production Requirements

- Read WINDOWS_POS_SPECIFICATION.md for the mandatory product architecture and configuration requirements; IMPLEMENTATION_STATUS.md records actual delivery/test evidence separately.
- Production target: installable Windows desktop app with bundled runtime, same-PC SQLite pos.db, local authentication/configuration/backups and offline core workflows. The existing Supabase web edition is not a substitute for this target.
- Desktop architecture: Electron host/sandboxed preload and local business logic in src/desktop; independent native interface in src/pages/DesktopFoundation.tsx, selected in src/main.tsx without initializing the Supabase web application. See WINDOWS_FOUNDATION.md for packaging and delivery boundaries.
- Keep database/filesystem authorization in privileged local code behind fixed typed IPC. Desktop source compiles separately with tsconfig.desktop.json. Verify built-in SQLite support in the actual Electron runtime before installer packaging; Node-only tests are insufficient.
- Customer display is optional, locally driven, monitor-selectable, privacy-limited and administrator-configurable; its absence must never block checkout.
- Prefer administrator configuration over hard-coded store behavior. Protect completed sales/refunds, historical VAT/prices, closed shifts and audit history from silent edits.
- Preserve existing data. Never claim installers, native hardware, offline operation, integrations or compliance are verified by web-preview/backend tests; require actual Windows acceptance evidence.
