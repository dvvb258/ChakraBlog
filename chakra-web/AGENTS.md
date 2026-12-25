# AGENTS.md — ChakraCore Frontend Engineering Guide

This repository is the React + Vite + TypeScript + shadcn/ui + Tailwind CSS v4 + TanStack Query frontend for **Chakra.ApiHost** (.NET 10 Modular Monolith).

Follow these conventions when adding pages, components, or API integrations.

---

## 1. Visual Guidelines

This console is a flat, high-density enterprise workspace anchored by Deep Teal (`#0f4c5c`).

### Styling Rules
- Avoid gradients (`bg-gradient-*`, `linear-gradient`, `radial-gradient`), glow shadows, blur blobs, glassmorphism (`backdrop-blur`), and flashy entrance animations.
- Avoid hardcoded hex/rgb color classes (such as `bg-[#123456]`, `text-green-600`, `bg-blue-500`) inside business modules. Use semantic tokens: `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `text-primary-foreground`, `bg-accent`, `border-border`, `text-muted-foreground`, `text-destructive`.
- Light mode uses a neutral sidebar (`bg-sidebar`) separated by a `1px` `border-border`; reserve dark surfaces for dark mode.
- Reserve `bg-primary` for the single primary action per view and active indicators. Use `variant="outline"` or `variant="ghost"` for secondary buttons and `variant="destructive"` for destructive actions.

### Theme & White-Label Customization
- Default brand primary is `#0f4c5c` paired with crisp white ink foreground (`#ffffff`) so button contrast passes WCAG AAA (> 9.5:1).
- Runtime white-label overrides come from `GET /api/system/configs/public` via `src/lib/theme.ts`:
  - `site.name`: updates document title and brand header.
  - `theme.primaryColor`: updates `--primary`, `--ring`, `--sidebar-primary`, and automatically computes legible `--primary-foreground` based on relative luminance.
  - `theme.radius`: updates `--radius` (e.g., `0.375rem`, `0.5rem`).

---

## 2. Architecture & Directory Conventions

```text
src/
├── api/                # Thin typed API wrappers matching OpenAPI v1 routes
├── app/                # Providers, dynamic route builder, module registry
├── components/
│   ├── ui/             # shadcn/ui primitives ONLY (Radix + Tailwind)
│   ├── data-table/     # Reusable <DataTable /> and <MultiSelect />
│   ├── tree/           # Reusable <DataTree /> and <TreeSelect />
│   ├── report/         # Reusable <ReportViewer />
│   ├── auth/           # <Can permission="..." /> and usePermission()
│   └── layout/         # <AppShell /> and Lucide icon resolver
├── lib/
│   ├── http.ts         # Single HTTP client (ApiResult unwrap + Single-Flight refresh)
│   ├── theme.ts        # Dynamic CSS variable injection
│   └── utils.ts        # cn(), date formatting, CSV export, RHF 422 mapper
├── modules/            # Feature pages mirrored by backend Menu.Component paths
│   ├── auth/
│   ├── dashboard/
│   ├── system/         # users, roles, menus, configs
│   ├── logging/        # audit-logs
│   └── reports/        # viewer
├── stores/             # Zustand client state ONLY (auth tokens, profile, UI prefs)
└── types/              # Shared TypeScript contracts
```

### State Separation
- **Server state** (tables, trees, profiles, configs, audit logs): Use **TanStack Query** (`useQuery` / `useMutation`). Keep API responses out of Zustand and avoid manual `useEffect` fetching.
- **Client UI state** (tokens, current user snapshot, sidebar collapsed state, dark mode): Lives in `src/stores/auth-store.ts`.

---

## 3. Component Reuse

Reuse the built-in primitives rather than introducing another UI library:

1. **Paginated lists** -> `src/components/data-table/data-table.tsx` (`<DataTable />`). Supports server-side pagination, row multi-selection, batch action bars, and column visibility toggle.
2. **Forms** -> `react-hook-form` + `zod` (`zodResolver`). Always wire backend `422` field errors with `applyApiValidationErrors(err, form.setError)`.
3. **Single-choice options** -> `<Select />` (5+ options) or `<RadioGroup />` (2–4 mutually exclusive options, e.g., Menu Type, Status filter).
4. **Multi-choice options** -> `<MultiSelect />` (dropdown tags) or grouped `<Checkbox />` panels (permissions).
5. **Hierarchies & Parent pickers** -> `<DataTree />` (with search, expand/collapse, single-select or parent-child cascading multi-select) and `<TreeSelect />` (popover parent selector).
6. **Permission gating** -> Wrap buttons and actions with `<Can permission="module:resource:action">`. Never check `roles.includes('super_admin')` directly; rely on `usePermission()` which respects `isSuperAdmin` and `permissions`.

---

## 4. Backend API & Security Contracts

All API communication goes through `src/lib/http.ts` (avoid raw `fetch` inside pages or hooks).

- **Envelope Unwrapping**: Backend responses use `ApiResult<T>` (`{ code, errorCode, message, data, traceId, timestamp }`). `http.request<T>()` returns `T` directly and throws `ApiError` on failure.
- **Single-Flight Token Refresh**: The backend rotates refresh tokens atomically with reuse detection (`RefreshTokenHandler`). `http.ts` serializes concurrent `401` responses behind a single in-flight refresh promise; avoid calling `/api/auth/refresh` manually from components.
- **PostgreSQL `BIGINT` Identity IDs**: Backend emits `long` IDs as native JSON numbers. Use plain `number` in TypeScript.
- **Optimistic Concurrency**: For entities with a `version` field (e.g., `PUT /api/admin/system/configs/{key}`), pass `expectedVersion`. On HTTP `409` (`SYSTEM.CONCURRENCY_CONFLICT`), inform the user and invalidate the query to refresh data.
- **Idempotency**: Mutating calls (`POST`, `PUT`, `DELETE`) can pass `{ idempotencyKey: crypto.randomUUID() }` (or rely on `http.ts` default idempotency header for create/upsert operations).
- **Traceability**: On unhandled errors, show the `traceId` in the error toast so operators can query `/logging/audit-logs`.

---

## 5. Adding a New Business Module (e.g., `Orders`)

1. Create `src/api/orders.ts` using `http.get` / `http.post` / `http.put` / `http.delete` and export typed query keys (`orderKeys`).
2. Create `src/modules/orders/list/index.tsx` exporting a default React component (`export default function OrdersPage()`).
3. Ensure the backend `IMenuSeedProvider` registers `Component: "orders/list/index"`.
   - `src/app/module-registry.ts` uses `import.meta.glob('../modules/**/index.tsx')`, so the route mounts automatically without editing `router.tsx`.
4. Gate create/edit/delete buttons using `<Can permission="orders:order:create">` matching the backend `IPermissionDefinitionProvider`.
5. Run `npm run typecheck` and `npm run build` before committing.

---

## 6. Verification Checklist

- `npm run typecheck` passes with zero errors and `npm run build` succeeds.
- Semantic tokens only (no gradients, glow shadows, or hardcoded color classes).
- Dialogs and forms reset state cleanly when closed or switched between create/edit.
- Destructive actions require `<AlertDialog />` confirmation.
- Empty, loading, and error states are handled cleanly.
