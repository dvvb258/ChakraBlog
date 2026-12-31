# ChakraBlog Local Startup & Full-Stack Debugging Guide

This guide consolidates local setup, startup, debugging, database migrations, and verification commands for **PostgreSQL**, **`Chakra.ApiHost`**, **`chakra-blog-web`** (public blog), and **`chakra-web`** (admin console).

---

## 1. Prerequisites

- **.NET SDK**: `10.0.100` or later (see [chakra-api/global.json](../chakra-api/global.json)).
- **Node.js**: `20+` with `npm` (for `chakra-blog-web` and `chakra-web`).
- **Docker / Docker Compose** (recommended): Runs PostgreSQL 17 (required) and optional Seq.
  - Without Docker, run PostgreSQL locally and create the `chakrablog` database beforehand.

---

## 2. Start Infrastructure (PostgreSQL)

From the repository root (where `docker-compose.yml` lives):

### Minimal Startup (PostgreSQL Only, Recommended)

```powershell
docker compose up -d postgres
```

> Default credentials (see [docker-compose.yml](../docker-compose.yml)):
> - Host: `localhost` / Port: `5432`
> - Database: `chakrablog`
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

When running in `Development`, configuration comes from [appsettings.Development.json](../chakra-api/src/Host/Chakra.ApiHost/appsettings.Development.json) and `Properties/launchSettings.json` (gitignored, optional locally):

| Setting | Development Default | Notes |
| --- | --- | --- |
| `ConnectionStrings:DefaultConnection` | `Host=localhost;Port=5432;Database=chakrablog;...` | Local PostgreSQL instance |
| `Database:AutoMigrate` | `true` | Runs DbUp SQL migrations and seeders on startup |
| `Identity:SeedAdmin` | `admin` / `Chakra@2026!` | Local development super-admin account |
| `OpenApi:Enabled` | `true` | Enables `/openapi/v1.json` and Scalar UI |
| `Cors:AllowedOrigins` | `localhost:3101`, `127.0.0.1:3101`, `localhost:3000`, `127.0.0.1:3000` | Admin console & blog dev server origins |
| `AISettings:AutoGenerateEnabled` | `false` | Optional scheduled RSS + OpenAI-compatible article generation |
| Listening URLs | `http://localhost:57060` | Pass `--urls http://localhost:57060` on fresh clones |

### 3.2 Run Migrations & Seed Only (Optional)

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project chakra-api/src/Host/Chakra.ApiHost -- --migrate-only
```

Creates the `system`, `logging`, and `blog` schemas, applies all pending embedded SQL scripts, executes seeders, and exits.

### 3.3 Start the API Host

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project chakra-api/src/Host/Chakra.ApiHost --urls http://localhost:57060
```

> Note: `Properties/launchSettings.json` is gitignored. On a fresh clone, set `ASPNETCORE_ENVIRONMENT=Development` (so it reads `Host=localhost` instead of `Host=postgres`) and pass `--urls http://localhost:57060`.

- Liveness check: `http://localhost:57060/health/live`
- Readiness check: `http://localhost:57060/health/ready`
- OpenAPI JSON: `http://localhost:57060/openapi/v1.json`
- Scalar API Reference: `http://localhost:57060/scalar/v1`
- Public Blog APIs: `/api/blog/articles`, `/api/blog/categories`, `/api/blog/series`, `/api/blog/stats/visits`
- Admin Blog APIs: `/api/admin/blog/articles`, `/api/admin/blog/categories`, `/api/admin/blog/series`

### 3.4 Optional AI Auto-Generation (Local Testing)

Keep real API keys out of Git (use environment variables or gitignored `appsettings.Local.json`):

```powershell
$env:AISettings__AutoGenerateEnabled = "true"
$env:AISettings__MaxArticlesPerDay = "2"
$env:AISettings__IntervalMinutes = "60"
$env:AISettings__Endpoint = "https://your-openai-compatible-endpoint/v1"
$env:AISettings__ModelName = "your-model"
$env:AISettings__Key = "your-api-key"
```

Uses native .NET `BackgroundService` + `PeriodicTimer`, PostgreSQL `pg_try_advisory_lock` for replica safety, and `blog.articles` daily counts (no Hangfire or Redis required).

---

## 4. Start the Public Blog Site (`chakra-blog-web`)

Once PostgreSQL and `Chakra.ApiHost` are running:

```powershell
cd chakra-blog-web

# 1. Install dependencies (first run)
npm install

# 2. Copy local env template if not present
Copy-Item .env.example .env.local -ErrorAction Ignore

# 3. Start Next.js dev server
npm run dev
```

Open **`http://localhost:3000`**. Theme branding, author info, and Naruto asset URLs live statically in [chakra-blog-web/src/config/site.ts](../chakra-blog-web/src/config/site.ts).

---

## 5. Start the Admin Console (`chakra-web`)

```powershell
cd chakra-web
npm install
Copy-Item .env.example .env.local -ErrorAction Ignore
npm run dev
```

Open **`http://localhost:3101`** and sign in with `admin` / `Chakra@2026!`.

---

## 6. Adding Tables, DbContexts, and DbUp SQL Migrations

ChakraBlog inherits ChakraCore's hybrid persistence: **EF Core 10** (runtime CRUD), **Dapper** (complex queries, reports, batched cleanups), and **DbUp** (embedded SQL migrations). Each module owns one PostgreSQL schema and `<schema>.schema_versions`. **EF Core Code First Migrations are not used.**

1. Place domain entities in `Domain/Entities/` inheriting `AuditableEntity` or `Entity` (private parameterless constructor for EF Core).
2. Use `BIGINT GENERATED BY DEFAULT AS IDENTITY` (`long`) for internal primary keys; the `blog` module exposes time-ordered UUIDv7 (`Guid.CreateVersion7(utcNow)`) as `public_id`.
3. Add sequentially numbered SQL scripts under `Infrastructure/Persistence/Migrations/` (English comments, `<EmbeddedResource>` in `.csproj`).
4. Never add cross-schema physical foreign keys, and include schema prefixes + `WHERE is_del = false` in Dapper queries.

---

## 7. Build, Typecheck & Test Commands

```powershell
# Backend (TreatWarningsAsErrors + .NET 10 Analyzers)
dotnet build chakra-api/ChakraCore.slnx
dotnet test chakra-api/ChakraCore.slnx

# Public blog frontend
cd chakra-blog-web
npm run typecheck
npm run build

# Admin console
cd chakra-web
npm run typecheck
npm run build
```

---

## 8. Troubleshooting

1. **`Host=postgres` connection failure locally**: Set `$env:ASPNETCORE_ENVIRONMENT = "Development"` before running `dotnet run`.
2. **PostgreSQL connection failure**: Ensure `docker compose up -d postgres` is `healthy` and local port `5432` is not occupied.
3. **Frontend API proxy errors**: Confirm `Chakra.ApiHost` is listening on `http://localhost:57060` (`INTERNAL_API_BASE_URL=http://localhost:57060/api` for `chakra-blog-web`, `VITE_API_PROXY_TARGET=http://localhost:57060` for `chakra-web`).
4. **Secret validation error outside `Development`**: Provide real `JwtSettings__Secret` and `Identity__SeedAdmin__Password` values via environment variables (placeholders containing `CHANGE_ME` are rejected).
5. **Docker image builds**:
   - Backend: `docker build -t chakrablog-api chakra-api`
   - Admin console: `docker build -t chakrablog-web chakra-web`
   - Public blog: `docker build -t chakrablog-site chakra-blog-web`
