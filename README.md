# ChakraBlog

A full-stack personal tech blog powered by **[ChakraCore](https://github.com/dvvb258/ChakraCore)** as its modular-monolith foundation.

- **Foundation (`ChakraCore`)**: Keeps `upstream` linked to `git@github.com:dvvb258/ChakraCore.git` so core platform updates (`BuildingBlocks`, `Modules.System`, `Modules.Logging`, and `chakra-web` admin console) can be merged cleanly.
- **Blog Backend (`chakra-api/src/Modules/Blog`)**: Schema-isolated `blog` module (`Order = 100`) using PostgreSQL 17 `BIGINT` identity PKs internally and time-ordered UUIDv7 (`public_id`) externally.
- **Public Blog Site (`chakra-blog-web`)**: Next.js 15 + React 19 public frontend featuring the Naruto anime theme, Markdown rendering, series, global search, RSS/Feed, and sitemap.
- **Admin Console (`chakra-web`)**: React 19 + Vite + TypeScript admin workspace inherited from ChakraCore (blog management & review UI planned for v2).

## Repository Layout

```text
ChakraBlog/
├── chakra-api/                   # .NET 10 modular monolith API (ChakraCore.slnx)
│   └── src/Modules/Blog/         # Blog business module (schema: blog, Order: 100)
├── chakra-web/                   # React 19 + Vite + TypeScript admin console (from ChakraCore)
├── chakra-blog-web/              # Next.js 15 public blog frontend (Naruto theme)
├── docs/                         # Base ChakraCore docs (kept aligned with upstream)
├── .github/workflows/            # CI and GHCR release workflows
├── docker-compose.yml            # Local PostgreSQL 17 (+ optional Seq)
├── docker-compose.prod.yml       # Production stack using GHCR images
└── .env.example                  # Environment template for docker-compose.prod.yml
```

## Quick Start (Local Development)

Requires **.NET 10 SDK**, **Node.js 20+**, and **Docker** (for PostgreSQL 17).

```powershell
# 1. Start PostgreSQL
docker compose up -d postgres

# 2. Start the backend API (http://localhost:57060)
dotnet run --project chakra-api/src/Host/Chakra.ApiHost --urls http://localhost:57060

# 3. Start the public blog frontend (http://localhost:3000)
cd chakra-blog-web
npm install
Copy-Item .env.example .env.local -ErrorAction Ignore
npm run dev

# 4. (Optional) Start the admin console (http://localhost:3101)
cd chakra-web
npm install
Copy-Item .env.example .env.local -ErrorAction Ignore
npm run dev
```

Default development super-admin account for the admin console (`http://localhost:3101`):

- **Username**: `admin`
- **Password**: `Chakra@2026!`

## Syncing Upstream `ChakraCore` Updates

```powershell
git fetch upstream
git checkout main
git merge upstream/main
```

Upstream-touching files in `ChakraBlog` are intentionally minimized to:
- `chakra-api/ChakraCore.slnx`
- `chakra-api/src/Host/Chakra.ApiHost/Program.cs`
- `chakra-api/src/Host/Chakra.ApiHost/Chakra.ApiHost.csproj`
- `chakra-api/Dockerfile`
- `chakra-api/src/Host/Chakra.ApiHost/appsettings*.json`
- `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `.github/workflows/release.yml`, `chakra-web/index.html`, and this `README.md`.

## Verification

```powershell
# Backend (TreatWarningsAsErrors enabled)
dotnet build chakra-api/ChakraCore.slnx
dotnet test chakra-api/ChakraCore.slnx

# Admin Console
cd chakra-web
npm run typecheck
npm run build

# Public Blog Frontend
cd chakra-blog-web
npm run typecheck
npm run build
```

## Documentation & Governance

Base platform architecture and engineering guidelines are inherited directly from **ChakraCore** and remain valid for all development in this repository:

- [AGENTS.md](AGENTS.md) — Workspace-wide governance and cross-stack contracts
- [chakra-api/AGENTS.md](chakra-api/AGENTS.md) — Backend architecture & coding rules
- [chakra-web/AGENTS.md](chakra-web/AGENTS.md) — Admin console design & API rules
- [docs/chakracore.md](docs/chakracore.md) — Base architecture blueprint
- [docs/quickstart.md](docs/quickstart.md) — Local startup & DbUp migrations
- [docs/deploy.md](docs/deploy.md) — Production deployment guide

## License

This repository is licensed under the **MIT License** — see [LICENSE](LICENSE). Built on top of [ChakraCore](https://github.com/dvvb258/ChakraCore) (MIT).
