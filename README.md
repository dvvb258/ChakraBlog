# ChakraCore

A lean, full-stack modular-monolith foundation combining a **.NET 10** backend (`chakra-api`) and a **React 19 + Vite + TypeScript** admin console (`chakra-web`), backed by **PostgreSQL 17**.

## Features

- **Lean Modular Monolith**: Schema-isolated modules (`system`, `logging`) with explicit registration, DDD 4-layer structure, EF Core 10 + Dapper + embedded DbUp SQL migrations (no Code First migrations, no Redis/Snowflake required by default).
- **Authentication & Session Security**: JWT access tokens, atomic refresh-token rotation with concurrent grace window and reuse-detection family revocation, IP rate limiting, single-flight frontend refresh, and password change session revocation.
- **RBAC & Anti-Escalation**: Fine-grained `module:resource:action` permissions, dynamic menu trees driving frontend routes automatically, `<Can />` button gating, live cache invalidation on revocation, and server-side super-admin / ownership guards.
- **Platform Capabilities**: System key-value configs with optimistic concurrency (`expectedVersion` / HTTP `409`), idempotency lock (`X-Idempotency-Key`), runtime white-label branding (`site.name`, `theme.primaryColor`, `theme.radius`), audit/exception logging, and generic report preview + PDF/Excel export.
- **Crisp Enterprise UI**: React 19, Vite 6, Tailwind CSS v4, shadcn/ui, TanStack Query & Table, Deep Teal flat theme with light/dark mode.

## Repository Layout

```text
ChakraCore/
├── chakra-api/              # .NET 10 modular monolith API (ChakraCore.slnx)
├── chakra-web/              # React 19 + Vite + TypeScript admin console
├── docs/
│   ├── chakracore.md        # Architecture blueprint (SSOT)
│   ├── quickstart.md        # Local development & debugging guide
│   └── deploy.md            # Production deployment using GitHub Actions images/archives
├── .github/workflows/
│   ├── ci.yml               # Build, test, typecheck, and bundle verification
│   └── release.yml          # GHCR Docker images + release tarball packaging
├── docker-compose.yml       # Local PostgreSQL 17 (+ optional Seq)
├── docker-compose.prod.yml  # Production stack using GHCR images
└── .env.example             # Environment template for docker-compose.prod.yml
```

## Quick Start (Local Development)

Requires **.NET 10 SDK**, **Node.js 20+**, and **Docker** (for PostgreSQL 17).

```powershell
# 1. Start PostgreSQL
docker compose up -d postgres

# 2. Start the backend API (http://localhost:57060)
dotnet run --project chakra-api/src/Host/Chakra.ApiHost --urls http://localhost:57060

# 3. Start the frontend console (http://localhost:3101)
cd chakra-web
npm install
Copy-Item .env.example .env.local -ErrorAction Ignore
npm run dev
```

Open `http://localhost:3101` and sign in with the development super-admin account:

- **Username**: `admin`
- **Password**: `Chakra@2026!`

> Note: `Properties/launchSettings.json` is gitignored, so fresh clones should pass `--urls http://localhost:57060` (or create a local `launchSettings.json`) to match the Vite proxy target. See [docs/quickstart.md](docs/quickstart.md) for full details.

## Production Deployment

GitHub Actions builds and publishes both **GHCR Docker images** and **release archives** (`chakracore-api-<version>.tar.gz`, `chakracore-web-<version>.tar.gz`) whenever a `v*` tag is pushed or `Release & Package` is triggered manually.

See **[docs/deploy.md](docs/deploy.md)** for step-by-step instructions (Docker Compose deployment, bare-metal/binary deployment, required environment variables, and database upgrade workflow).

## Documentation

- [docs/quickstart.md](docs/quickstart.md) — Local startup, DbUp migrations, and smoke checks
- [docs/deploy.md](docs/deploy.md) — Deploying CI-built images and release archives
- [docs/chakracore.md](docs/chakracore.md) — Backend architecture blueprint

## Verification

```powershell
# Backend (TreatWarningsAsErrors enabled)
dotnet build chakra-api/ChakraCore.slnx
dotnet test chakra-api/ChakraCore.slnx

# Frontend
cd chakra-web
npm run typecheck
npm run build
```

## License

This repository is licensed under the **MIT License** — see [LICENSE](LICENSE).

> **Third-Party License Note (`QuestPDF`)**: PDF report rendering in the optional `Chakra.BuildingBlocks.Reporting` project uses [QuestPDF](https://www.questpdf.com/), which is free under the **Community License** for organizations below \$1M USD annual gross revenue. Organizations exceeding that threshold should obtain a QuestPDF commercial license or omit/replace the `IReportPdfRenderer` implementation. Core dependencies (`MediatR 12.5.0`, `FluentAssertions 7.x`, EF Core 10, Dapper, DbUp) are MIT / Apache-2.0 licensed.
