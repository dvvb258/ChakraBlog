# Deployment Guide (GitHub Actions Artifacts & GHCR Images)

This guide covers deploying **ChakraBlog** (built on **ChakraCore**) using the artifacts produced by [`.github/workflows/release.yml`](../.github/workflows/release.yml).

---

## 1. Triggering a Release Build

The `Release & Package` workflow runs automatically when you push a version tag, or manually from the **Actions** tab (`workflow_dispatch`):

```bash
git tag <version>
git push origin <version>
```

It produces:

- **Docker images (GHCR)**:
  - `ghcr.io/<owner>/chakrablog-api:<version>` (and `:latest` on tag pushes)
  - `ghcr.io/<owner>/chakrablog-web:<version>` (and `:latest` on tag pushes) — admin console
  - `ghcr.io/<owner>/chakrablog-site:<version>` (and `:latest` on tag pushes) — public Next.js blog (Naruto theme)
- **Release archives** (attached to the GitHub Release and workflow artifacts):
  - `chakrablog-api-<version>.tar.gz` (framework-dependent .NET 10 publish output)
  - `chakrablog-web-<version>.tar.gz` (built static `dist/` bundle + sample `nginx.conf`)
  - `docker-compose.prod.yml`
  - `.env.example`

> If your repository is private, run `docker login ghcr.io` on the target server with a Personal Access Token (`read:packages`). For public repositories, set package visibility to **Public** under GitHub Packages settings.

---

## 2. Option A — Deploy with Docker Compose (Recommended)

### 2.1 Prepare Environment File

Copy [`.env.example`](../.env.example) to `.env` next to `docker-compose.prod.yml` and replace every `CHANGE_ME_*` value. Leaving `CHANGE_ME` values in place is **intentionally rejected at startup** outside `Development`.

**Option 1 — Copy and edit manually:**

```bash
cp .env.example .env
# Edit POSTGRES_PASSWORD, JWT_SECRET (>= 32 chars), SEED_ADMIN_PASSWORD, BLOG_SITE_URL, and optional AI_* variables
```

**Option 2a — One-line generation (Linux / macOS / Git Bash):**

```bash
cp .env.example .env \
  && sed -i.bak "s|CHANGE_ME_STRONG_DB_PASSWORD|$(openssl rand -hex 16)|" .env \
  && sed -i.bak "s|CHANGE_ME_GENERATE_WITH_OPENSSL_RAND_HEX_32|$(openssl rand -hex 32)|" .env \
  && sed -i.bak "s|CHANGE_ME_STRONG_ADMIN_PASSWORD|$(openssl rand -base64 18)|" .env \
  && rm -f .env.bak \
  && grep -E "^(POSTGRES_PASSWORD|SEED_ADMIN_USERNAME|SEED_ADMIN_PASSWORD)=" .env
```

**Option 2b — One-line generation (PowerShell):**

```powershell
$pg = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(16)).ToLower()
$jwt = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower()
$admin = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(18))
(Get-Content .env.example) `
  -replace 'CHANGE_ME_STRONG_DB_PASSWORD', $pg `
  -replace 'CHANGE_ME_GENERATE_WITH_OPENSSL_RAND_HEX_32', $jwt `
  -replace 'CHANGE_ME_STRONG_ADMIN_PASSWORD', $admin | Set-Content .env
Select-String -Path .env -Pattern '^(POSTGRES_PASSWORD|SEED_ADMIN_USERNAME|SEED_ADMIN_PASSWORD)='
```

> Key blog & AI environment variables in `.env`:
> - `BLOG_PORT` (default `3000`): Host port for the public blog frontend (`blog` service).
> - `BLOG_SITE_URL` (default `http://localhost:3000`): Injected at **runtime** as `SITE_URL` for `canonical`, `sitemap.xml`, `robots.txt`, `feed.xml`/`rss.xml`, and OpenGraph URLs — a single prebuilt GHCR `chakrablog-site` image works across any domain.
> - `PUBLIC_IMAGE_DOMAINS` (optional): Only needed if using `/_next/image` optimization for external HTTPS hosts (external cover/theme URLs load directly without proxy by default).
> - `AI_AUTOGEN_ENABLED` (default `false`), `AI_MAX_PER_DAY` (default `2`), `AI_INTERVAL_MINUTES` (default `60`), `AI_ENDPOINT`, `AI_MODEL_NAME`, `AI_KEY`: Optional scheduled RSS + OpenAI-compatible AI article generator (`BackgroundService` + PostgreSQL advisory lock, no Hangfire or Redis required).

### 2.2 Start the Stack

```bash
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

What happens automatically:
1. `postgres` starts and passes `pg_isready`.
2. `migrate` runs `Chakra.ApiHost --migrate-only`, applies embedded DbUp SQL migrations (`system`, `logging`, and `blog` schemas), seeds built-in roles/permissions/menus and the initial super-admin (when absent), and exits `0`.
3. `api` starts with `Database__AutoMigrate=false` and `ReverseProxy__TrustPrivateNetworks=true`.
4. `web` (Nginx) serves the admin console on `WEB_PORT` (default `8080`) and proxies `/api/*` and `/health/*` to `http://api:8080`.
5. `blog` (Next.js 15 standalone) serves the public blog on `BLOG_PORT` (default `3000`) and rewrites `/api/*` to `http://api:8080/api`.

> If migrating existing data from an older deployment, start `postgres` and `migrate` first (`docker compose -f docker-compose.prod.yml up -d postgres migrate`), apply your external SQL migration script manually, then run `up -d` for `api`, `web`, and `blog`.

### 2.3 Verify

```bash
docker compose -f docker-compose.prod.yml ps
curl -fsS http://localhost:8080/health/ready
```

- Public blog: `http://<server-ip>:3000`
- Admin console: `http://<server-ip>:8080` (sign in with `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`)

### 2.4 Upgrading to a New Version

1. Back up PostgreSQL before upgrading.
2. Update `API_IMAGE`, `WEB_IMAGE`, and `BLOG_WEB_IMAGE` in `.env` (e.g. `v0.2.0`).
3. Pull and recreate (`migrate` re-runs automatically and applies only pending SQL scripts):
   ```bash
   docker compose -f docker-compose.prod.yml pull
   docker compose -f docker-compose.prod.yml up -d
   ```

---

## 3. Option B — Deploy with Release Archives (No Docker for App Services)

Requirements on the server:
- **.NET 10 ASP.NET Core Runtime** (`aspnetcore-runtime-10.0`)
- **PostgreSQL 17** (or compatible)
- **Nginx** (or Caddy / another reverse proxy)
- Optional (for PDF export CJK fonts): `fontconfig` and Noto CJK fonts (e.g., `fonts-noto-cjk` on Debian/Ubuntu)

### 3.1 Unpack

```bash
sudo mkdir -p /opt/chakrablog/api /var/www/chakrablog-web
sudo tar -xzf chakrablog-api-<version>.tar.gz -C /opt/chakrablog/api
sudo tar -xzf chakrablog-web-<version>.tar.gz -C /var/www/chakrablog-web
```

### 3.2 Configure Environment & Run Migrations

Export required variables (or load them from a `systemd` `EnvironmentFile`):

```bash
export ASPNETCORE_ENVIRONMENT=Production
export ASPNETCORE_URLS=http://127.0.0.1:8080
export ConnectionStrings__DefaultConnection="Host=127.0.0.1;Port=5432;Database=chakrablog;Username=postgres;Password=<strong-db-password>;"
export Database__AutoMigrate=false
export JwtSettings__Secret="<at-least-32-chars-random-secret>"
export Identity__SeedAdmin__Enabled=true
export Identity__SeedAdmin__Username=admin
export Identity__SeedAdmin__Password="<strong-admin-password>"
export Cors__AllowedOrigins__0="https://admin.your-domain.example"
export Cors__AllowedOrigins__1="https://blog.your-domain.example"
export ReverseProxy__KnownProxies__0="127.0.0.1"

cd /opt/chakrablog/api
dotnet Chakra.ApiHost.dll --migrate-only
```

Then run `dotnet Chakra.ApiHost.dll` under `systemd` (or your process supervisor) with `Identity__SeedAdmin__Enabled=false`.

### 3.3 Configure Nginx

Use the included `/var/www/chakrablog-web/nginx.conf` as a starting point, updating:
- `root /var/www/chakrablog-web;`
- `proxy_pass http://127.0.0.1:8080;` for `/api/` and `/health/`
- Add TLS (`listen 443 ssl;`) and `server_name your-domain.example;` for production traffic.

---

## 4. Production Notes & Checklist

- **Never use placeholder secrets**: Outside `Development`, placeholder values for `JwtSettings__Secret` and `Identity__SeedAdmin__Password` are rejected at startup.
- **Persistent uploads**: Mount `/app/uploads` (already configured in `docker-compose.prod.yml`) if you use local file storage (`IStorageService`).
- **Adding new backend modules**: Remember to add any new module `.csproj` path to the `COPY` restore stage in [`chakra-api/Dockerfile`](../chakra-api/Dockerfile) so Docker layer caching continues to build cleanly.
- **HTTPS**: Terminate TLS in front of the `blog` and `web` containers (e.g., host Nginx, Caddy, Traefik, or a cloud load balancer) and update `BLOG_SITE_URL` and `PUBLIC_ORIGIN` to `https://...`.
- **Upgrades**: Never run `docker compose down -v` during upgrades — `-v` deletes the `pgdata` and `api_uploads` volumes. Always add new numbered SQL migrations instead of editing already-executed scripts.
- **Changing secrets after first boot**:
  - `POSTGRES_PASSWORD`: Only applied when `pgdata` is initialized for the first time. To rotate later, run `docker compose -f docker-compose.prod.yml exec postgres psql -U postgres -c "ALTER USER postgres WITH PASSWORD '<new-password>';"` first, then update `.env` and run `up -d`.
  - `SEED_ADMIN_PASSWORD`: Ignored once an active super-admin exists. Change the admin password from the web console (and optionally set `SEED_ADMIN_ENABLED=false` after initial setup).
  - `JWT_SECRET`: Takes effect immediately on `api` recreate and invalidates existing access tokens (users must sign in again).
- **Database inspection**: `postgres` is intentionally not published to host port `5432`. Inspect it with `docker compose -f docker-compose.prod.yml exec postgres psql -U postgres -d chakrablog`.
