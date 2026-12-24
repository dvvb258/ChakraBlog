# AGENTS.md — ChakraCore Frontend Engineering Guide

This repository is the React + Vite + TypeScript + shadcn/ui + Tailwind CSS v4 + TanStack Query frontend for **Chakra.ApiHost** (.NET 10 Modular Monolith).

Follow every rule in this document strictly when adding pages, components, or API integrations.

---

## 1. Design System & Anti-AI-Slop Rules

This console is designed as a crisp, high-density, flat enterprise workspace anchored by Deep Teal `#0f4c5c`.

### Hard Visual Prohibitions
- **NEVER use gradients** (`bg-gradient-*`, `linear-gradient`, `radial-gradient`) on backgrounds, buttons, badges, headers, or cards.
- **NEVER use decorative glow shadows**, blur blobs, glassmorphism (`backdrop-blur`), or flashy entrance animations.
- **NEVER hardcode hex/rgb color classes** (such as `bg-[#70ca63]`, `text-green-600`, `bg-blue-500`) inside business modules. Always use semantic tokens: `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `text-primary-foreground`, `bg-accent`, `border-border`, `text-muted-foreground`, `text-destructive`.
- **NEVER build a dark heavy sidebar** unless dark mode is globally active. Light mode uses a crisp neutral sidebar (`bg-sidebar`) separated by a single `1px` border (`border-border`).
- **Keep color discipline**: Reserve `bg-primary` for the single primary action per view (e.g., "New User", "Save") and active focus/selection indicators. Secondary buttons must use `variant="outline"` or `variant="ghost"`. Destructive actions use `variant="destructive"`.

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
│   └── logging/        # audit-logs
├── stores/             # Zustand client state ONLY (auth tokens, profile, UI prefs)
└── types/              # Shared TypeScript contracts
```

### State Separation Rule
- **Server state** (tables, trees, profiles, configs, audit logs): MUST use **TanStack Query** (`useQuery` / `useMutation`). Never store API list responses in Zustand or manually fetch inside `useEffect`.
- **Client UI state** (tokens, current user snapshot, sidebar collapsed state, dark mode): lives in `src/stores/auth-store.ts`.

---

## 3. Mandatory Component Reuse Rules

Do NOT introduce a second UI library (no Ant Design, MUI, Chakra UI, or PrimeReact). Reuse the built-in primitives:

1. **Paginated lists** -> `src/components/data-table/data-table.tsx` (`<DataTable />`). Supports server-side pagination, row multi-selection, batch action bars, and column visibility toggle.
2. **Forms** -> `react-hook-form` + `zod` (`zodResolver`). Always wire backend `422` field errors with `applyApiValidationErrors(err, form.setError)`.
3. **Single-choice options** -> `<Select />` (5+ options) or `<RadioGroup />` (2–4 mutually exclusive options, e.g., Menu Type, Status filter).
4. **Multi-choice options** -> `<MultiSelect />` (dropdown tags) or grouped `<Checkbox />` panels (permissions).
5. **Hierarchies & Parent pickers** -> `<DataTree />` (with search, expand/collapse, single-select or parent-child cascading multi-select) and `<TreeSelect />` (popover parent selector).
6. **Permission gating** -> Wrap buttons and actions with `<Can permission="module:resource:action">`. Never check `roles.includes('super_admin')` directly; rely on `usePermission()` which respects `isSuperAdmin` and `permissions`.

---

## 4. Backend API & Security Contract Rules

All API communication MUST go through `src/lib/http.ts`. Never call raw `fetch` inside pages or hooks.

- **Envelope Unwrapping**: Every backend response is wrapped in `ApiResult<T>` (`{ code, errorCode, message, data, traceId, timestamp }`). `http.request<T>()` returns `T` directly and throws `ApiError` on failure.
- **Single-Flight Token Refresh**: The backend rotates refresh tokens atomically with reuse detection (`RefreshTokenHandler`). `http.ts` serializes concurrent `401` responses behind a single in-flight refresh promise. Never call `/api/auth/refresh` manually from components.
- **PostgreSQL `BIGINT` Identity IDs**: Backend emits `long` IDs as native JSON numbers. Use plain `number` in TypeScript.
- **Optimistic Concurrency**: When updating entities with a `version` field (e.g., `PUT /api/admin/system/configs/{key}`), ALWAYS send `expectedVersion`. On HTTP `409` (`SYSTEM.CONCURRENCY_CONFLICT`), inform the user and invalidate the query so fresh data loads.
- **Idempotency**: Mutating calls (`POST`, `PUT`, `DELETE`) can pass `{ idempotencyKey: crypto.randomUUID() }` (or rely on `http.ts` default idempotency header for create/upsert operations).
- **Traceability**: On unhandled errors, show the `traceId` in the error toast so operators can query `/logging/audit-logs` immediately.

---

## 5. SOP: Adding a New Business Module (e.g. `Orders`)

1. Create `src/api/orders.ts` using `http.get` / `http.post` / `http.put` / `http.delete` and export typed query keys (`orderKeys`).
2. Create `src/modules/orders/list/index.tsx` exporting a default React component (`export default function OrdersPage()`).
3. Ensure the backend `IMenuSeedProvider` registers `Component: "orders/list/index"`.
   - `src/app/module-registry.ts` uses `import.meta.glob('../modules/**/index.tsx')`, so the route mounts automatically with **zero changes to `router.tsx`**.
4. Gate create/edit/delete buttons using `<Can permission="orders:order:create">` matching the backend `IPermissionDefinitionProvider`.
5. Run `npm run typecheck` and `npm run build` before finishing.

---

## 6. Quality Checklist Before Committing

- [ ] `npm run typecheck` passes with zero errors.
- [ ] `npm run build` succeeds cleanly.
- [ ] No gradients, glow shadows, or hardcoded color classes introduced.
- [ ] All dialogs/forms reset state cleanly when closed or switched between create/edit.
- [ ] Destructive actions require `<AlertDialog />` confirmation.
- [ ] Empty, loading, and error states are handled cleanly.
