# ChakraCore Admin (`chakra-web`)

Modern, flat, enterprise-ready React admin console built for **Chakra.ApiHost** (.NET 10 Modular Monolith).

> **Local startup, infrastructure setup, and full-stack debugging instructions** are centralized in [../docs/quickstart.md](../docs/quickstart.md).

## Stack

- **React 19 + Vite 6 + TypeScript 5.8**
- **Tailwind CSS v4 + shadcn/ui (Radix UI)** — semantic CSS variables, zero gradients, `#0f4c5c` Deep Teal brand theme
- **TanStack Query v5** — server state & cache invalidation
- **TanStack Table v8** — reusable server-paginated table with multi-select & column visibility
- **React Hook Form + Zod** — schema validation + automatic backend `400/422` field error mapping
- **Zustand** — minimal client auth & layout store
- **React Router v7** — dynamic route mounting driven by `/api/auth/me`

## Included Modules & UI Patterns

- **Authentication**: Login, Single-Flight rotating refresh tokens, Change Password, Single-device / All-devices logout.
- **Users (`/system/users`)**: Paginated DataTable, search & status radio filter, row multi-select CSV export, Create/Edit/Assign Roles dialogs, and integrated Report Viewer export.
- **Roles (`/system/roles`)**: CRUD, grouped multi-select Permissions picker, cascading parent-child `<DataTree />` Menu assignment.
- **Menus (`/system/menus`)**: Expandable hierarchical Tree Table, `<TreeSelect />` single-select parent picker, `<RadioGroup />` Menu Type selector (Directory / Page / Button).
- **System Configs (`/system/configs`)**: Paginated CRUD with optimistic concurrency (`expectedVersion`), public flag switch, live white-label theme preview (`site.name`, `theme.primaryColor`, `theme.radius`).
- **Audit Logs (`/logging/audit-logs`)**: Multi-criteria filters (Action, Trace ID, User ID, Outcome radio, UTC Date Range), paginated table, Slide-over detail Sheet with sanitized stack trace and one-click Trace ID copy.
- **Reports (`/reports/viewer`)**: Generic HTML preview, browser print, and backend QuestPDF / ClosedXML export.

See [`AGENTS.md`](./AGENTS.md) for frontend engineering rules and AI-assisted development conventions.
