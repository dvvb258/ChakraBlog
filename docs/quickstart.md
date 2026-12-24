# ChakraCore Local Startup & Full-Stack Debugging Guide

This guide consolidates local setup, startup, debugging, database migrations, and verification commands for **PostgreSQL**, **`Chakra.ApiHost`**, and **`chakra-web`**.

---

## 1. Prerequisites

- **.NET SDK**: `10.0.100` or later (see [chakra-api/global.json](../chakra-api/global.json)).
- **Node.js**: `20+` with `npm` (for `chakra-web`).
- **Docker / Docker Compose** (recommended): Runs PostgreSQL 17 (required) and optional Seq.
  - Without Docker, run PostgreSQL locally and create the `chakracore` database beforehand.

---

## 2. Start Infrastructure (PostgreSQL)

From the repository root (where `docker-compose.yml` lives):

### Minimal Startup (PostgreSQL Only, Recommended)

```powershell
docker compose up -d postgres
```

> Default credentials (see [docker-compose.yml](../docker-compose.yml)):
> - Host: `localhost` / Port: `5432`
> - Database: `chakracore`
> - Username / Password: `postgres` / `postgres`

### Full Startup (with Optional Seq)

```powershell
docker compose --profile full up -d
```

Check container health:

```powershell
docker compose ps
```

---

## 3. Start the Backend (`Chakra.ApiHost`)

### 3.1 Development Defaults

When running in `Development`, configuration comes from [appsettings.Development.json](../chakra-api/src/Host/Chakra.ApiHost/appsettings.Development.json) and [launchSettings.json](../chakra-api/src/Host/Chakra.ApiHost/Properties/launchSettings.json):

| Setting | Development Default | Notes |
| --- | --- | --- |
| `ConnectionStrings:DefaultConnection` | `Host=localhost;Port=5432;Database=chakracore;...` | Local PostgreSQL instance |
| `Database:AutoMigrate` | `true` | Runs DbUp SQL migrations and seeders on startup |
| `Identity:SeedAdmin` | `admin` / `Chakra@2026!` | Local development super-admin account |
| `OpenApi:Enabled` | `true` | Enables `/openapi/v1.json` and Scalar UI |
| `Cors:AllowedOrigins` | `http://localhost:3101`, `http://127.0.0.1:3101` | Vite dev server origins |
| Listening URLs (`ApiHost` profile) | `http://localhost:57060`, `https://localhost:57059` | Defined in `launchSettings.json` |

### 3.2 Run Migrations & Seed Only (Optional)

```powershell
dotnet run --project chakra-api/src/Host/Chakra.ApiHost -- --migrate-only
```

Creates the `system` and `logging` schemas, applies all pending embedded SQL scripts, executes seeders, and exits.

### 3.3 Start the API Host

```powershell
dotnet run --project chakra-api/src/Host/Chakra.ApiHost --urls http://localhost:57060
```

> Note: `Properties/launchSettings.json` is gitignored. On a fresh clone, pass `--urls http://localhost:57060` (or create a local `launchSettings.json`) so the API listens on the port expected by `chakra-web`'s Vite proxy.

- Liveness check: `http://localhost:57060/health/live`
- Readiness check: `http://localhost:57060/health/ready`
- OpenAPI JSON: `http://localhost:57060/openapi/v1.json`
- Scalar API Reference: `http://localhost:57060/scalar/v1`

### 3.4 Default Super-Admin Seeding

When no active super-administrator exists in `system.users`, [SystemDataSeeder](../chakra-api/src/Modules/System/Chakra.Modules.System/Infrastructure/Seeding/SystemDataSeeder.cs) seeds built-in roles (`super_admin`, `user`), permissions, navigation menus, public defaults, and the initial super-admin account (skipped once an active super-admin exists, so changed passwords are never overwritten):

- **`Development` default**: `admin` / `Chakra@2026!` (configured in `appsettings.Development.json`).
- **Non-`Development` requirement**: Placeholder secrets in [appsettings.json](../chakra-api/src/Host/Chakra.ApiHost/appsettings.json) are rejected at startup. Supply real values via environment variables (`JwtSettings__Secret` ≥ 32 chars, `ConnectionStrings__DefaultConnection`, `Identity__SeedAdmin__Password` or `Identity__SeedAdmin__Enabled=false`). `Database:AutoMigrate` defaults to `false`, so run `--migrate-only` before starting new instances.

---

## 4. Start the Frontend Console (`chakra-web`)

Once PostgreSQL and `Chakra.ApiHost` are running:

```powershell
cd chakra-web

# 1. Install dependencies (first run)
npm install

# 2. Copy local env template if not present (proxies /api to http://localhost:57060)
Copy-Item .env.example .env.local -ErrorAction Ignore

# 3. Start Vite dev server
npm run dev
```

Open **`http://localhost:3101`** and sign in with `admin` / `Chakra@2026!`.

> [vite.config.ts](../chakra-web/vite.config.ts) proxies `/api` and `/health` to `VITE_API_PROXY_TARGET` (default `http://localhost:57060`), so `VITE_API_BASE_URL` can remain empty in local development.

### Runtime White-Label Theme

Navigate to **System → System Configs** and update these public keys (served by `GET /api/system/configs/public`):
- `site.name`: Updates sidebar brand title and document `<title>`.
- `theme.primaryColor` (default `#0f4c5c`): Updates primary color and auto-computes WCAG-accessible foreground ink.
- `theme.radius`: Updates global border radius (e.g., `0.375rem`, `0.5rem`).

---

## 5. Adding Tables, DbContexts, and DbUp SQL Migrations

ChakraCore uses **EF Core 10** (runtime CRUD), **Dapper** (complex queries, reports, batched cleanups), and **DbUp** (embedded SQL migrations). Each module owns one PostgreSQL schema, an optional `<Module>DbContext`, embedded scripts under `Infrastructure/Persistence/Migrations/*.sql`, and `<schema>.schema_versions`. **EF Core Code First Migrations are not used.**

### 5.1 Entities & Persistence Mapping

1. Place domain entities in `Domain/Entities/`, inheriting `AuditableEntity` (audit timestamps, soft delete, optimistic concurrency `Version`) or `Entity`. Keep a private parameterless constructor for EF Core materialization.
2. Use PostgreSQL `BIGINT GENERATED BY DEFAULT AS IDENTITY` (`long`) primary keys and standard `snake_case` table/column names.
3. **Standard CRUD & Transactions**: Create `<Module>DbContext : ChakraDbContextBase(options, "<schema>")` and register it with `services.AddChakraDbContext<ModuleDbContext>()` in `<Module>Module.ConfigureServices`. This enables `UseSnakeCaseNamingConvention()`, global `is_del` soft-delete filtering, `Version` concurrency tokens, and `AuditSaveChangesInterceptor` automatically. Navigation properties are optional; scalar FK IDs keep module boundaries clean.
4. **Complex Reads, Reports & Batch Cleanups**: Use `IDbConnectionFactory` with explicit parameterized Dapper SQL (`DefaultTypeMap.MatchNamesWithUnderscores = true` maps `snake_case` columns directly to PascalCase DTOs).
5. **PostgreSQL Guardrails**:
   - Prefix every Dapper table reference with its schema (e.g., `FROM system.users`) and include `WHERE is_del = false` on soft-deleted tables.
   - Use partial unique indexes (`WHERE is_del = false`) on soft-deleted tables.
   - Never add cross-schema physical foreign keys.

### 5.2 Adding an Embedded SQL Migration

1. Add a sequentially numbered script under `Infrastructure/Persistence/Migrations/` (e.g., `0002_AddSomeChange.sql`) with **English** SQL comments.
2. Confirm the module `.csproj` embeds migration scripts:
   ```xml
   <ItemGroup>
     <EmbeddedResource Include="Infrastructure\Persistence\Migrations\*.sql" />
   </ItemGroup>
   ```
3. For a new business module, implement `IModuleMigrationProvider` (`ModuleName`, `Schema`, `Order >= 100`, `ConnectionName`, `MigrationAssembly`, `ScriptPrefix`) and register it as a singleton in `<Module>Module.ConfigureServices`.

### 5.3 Applying Migrations

- **`Development`**: Restart `Chakra.ApiHost` (`Database:AutoMigrate = true`); [DbUpModuleMigrator](../chakra-api/src/BuildingBlocks/Chakra.BuildingBlocks.Infrastructure/Data/DbUpModuleMigrator.cs) creates missing schemas, executes pending scripts inside per-script transactions, and runs `IDataSeeder` implementations in order.
- **Non-`Development`**: Run explicitly prior to rollout:
  ```powershell
  dotnet run --project chakra-api/src/Host/Chakra.ApiHost -- --migrate-only
  ```

---

## 6. Build, Typecheck & Test Commands

### Backend (`TreatWarningsAsErrors` + .NET 10 Analyzers)

```powershell
dotnet build chakra-api/ChakraCore.slnx
dotnet test chakra-api/ChakraCore.slnx
```

### Frontend (TypeScript + Production Bundle)

```powershell
cd chakra-web
npm run typecheck
npm run build
```

---

## 7. Quick Backend Smoke Script (PowerShell, Optional)

```powershell
$baseUrl = "http://localhost:57060"

Invoke-RestMethod "$baseUrl/health/ready"
Invoke-RestMethod "$baseUrl/api/system/configs/public" | ConvertTo-Json -Depth 5

$loginBody = @{ username = "admin"; password = "Chakra@2026!" } | ConvertTo-Json
$loginResp = Invoke-RestMethod -Method Post -Uri "$baseUrl/api/auth/login" -ContentType "application/json" -Body $loginBody
$headers = @{ Authorization = "Bearer $($loginResp.data.accessToken)" }

Invoke-RestMethod -Uri "$baseUrl/api/auth/me" -Headers $headers | ConvertTo-Json -Depth 8
Invoke-RestMethod -Uri "$baseUrl/api/admin/system/users" -Headers $headers | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "$baseUrl/api/admin/system/roles" -Headers $headers | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "$baseUrl/api/admin/system/menus" -Headers $headers | ConvertTo-Json -Depth 6
Invoke-RestMethod -Uri "$baseUrl/api/admin/logging/audit-logs" -Headers $headers | ConvertTo-Json -Depth 5

$refreshBody = @{ refreshToken = $loginResp.data.refreshToken } | ConvertTo-Json
$refreshResp = Invoke-RestMethod -Method Post -Uri "$baseUrl/api/auth/refresh" -ContentType "application/json" -Body $refreshBody
Invoke-RestMethod -Method Post -Uri "$baseUrl/api/auth/logout" -Headers @{ Authorization = "Bearer $($refreshResp.data.accessToken)" } -ContentType "application/json" -Body "{}"
```

---

## 8. Troubleshooting

1. **PostgreSQL connection failure on startup**: Ensure `docker compose up -d postgres` is `healthy` and local port `5432` is not occupied by another PostgreSQL instance.
2. **Frontend `/api/...` returns `502` or proxy errors**: Confirm `Chakra.ApiHost` is listening on `http://localhost:57060` and `chakra-web/.env.local` sets `VITE_API_PROXY_TARGET=http://localhost:57060`.
3. **Secret validation error outside `Development`**: Provide real `JwtSettings__Secret` and `Identity__SeedAdmin__Password` values via environment variables (placeholders are rejected).
4. **HTTP `429` on login or refresh**: Auth endpoints are rate-limited (10 requests/minute/IP by default). Wait a minute and retry.
5. **Docker image build**: Run `docker build -t chakracore-api .` from `chakra-api/`.
