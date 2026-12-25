# Deployment Guide (GitHub Actions Artifacts & GHCR Images)

This guide covers deploying **ChakraCore** using the artifacts produced by [`.github/workflows/release.yml`](../.github/workflows/release.yml).

---

## 1. Triggering a Release Build

The `Release & Package` workflow runs automatically when you push a version tag, or manually from the **Actions** tab (`workflow_dispatch`):

```bash
git tag <version>
git push origin <version>
```

It produces:

- **Docker images (GHCR)**:
  - `ghcr.io/<owner>/chakracore-api:<version>` (and `:latest` on tag pushes)
  - `ghcr.io/<owner>/chakracore-web:<version>` (and `:latest` on tag pushes)
- **Release archives** (attached to the GitHub Release and workflow artifacts):
  - `chakracore-api-<version>.tar.gz` (framework-dependent .NET 10 publish output)
  - `chakracore-web-<version>.tar.gz` (built static `dist/` bundle + sample `nginx.conf`)
  - `docker-compose.prod.yml`
  - `.env.example`

> If your repository is private, run `docker login ghcr.io` on the target server with a Personal Access Token (`read:packages`). For public repositories, set package visibility to **Public** under GitHub Packages settings.

---

## 2. Option A — Deploy with Docker Compose (Recommended)

### 2.1 Prepare Environment File

Copy [`.env.example`](../.env.example) to `.env` next to `docker-compose.prod.yml` and replace every `CHANGE_ME_*` value (Docker Compose automatically loads `.env` from the same directory). Leaving `CHANGE_ME` values in place is **intentionally rejected at startup** outside `Development` to prevent deploying with known template secrets.

**Option 1 — Copy and edit manually:**

```bash
cp .env.example .env
# Edit POSTGRES_PASSWORD, JWT_SECRET (>= 32 chars), and SEED_ADMIN_PASSWORD in .env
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

> `POSTGRES_PASSWORD` only takes effect when the `pgdata` volume is initialized for the first time. Changing `.env` later does not update an existing PostgreSQL user's password.

### 2.2 Start the Stack

```bash
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

What happens automatically:
1. `postgres` starts and passes `pg_isready`.
2. `migrate` runs `Chakra.ApiHost --migrate-only`, applies embedded DbUp SQL migrations, seeds built-in roles/permissions/menus and the initial super-admin (when absent), and exits `0`.
3. `api` starts with `Database__AutoMigrate=false` and `ReverseProxy__TrustPrivateNetworks=true`.
4. `web` (Nginx) serves the SPA and proxies `/api/*` and `/health/*` to `http://api:8080`.

### 2.3 Verify

```bash
docker compose -f docker-compose.prod.yml ps
curl -fsS http://localhost:8080/health/ready
```

Open `http://<server-ip>:8080` and sign in with `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`, then rotate the password if desired.

### 2.4 Upgrading to a New Version

1. Back up PostgreSQL before upgrading.
2. Update `API_IMAGE` and `WEB_IMAGE` in `.env` (e.g. `v1.1.0`).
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
sudo mkdir -p /opt/chakracore/api /var/www/chakracore-web
sudo tar -xzf chakracore-api-<version>.tar.gz -C /opt/chakracore/api
sudo tar -xzf chakracore-web-<version>.tar.gz -C /var/www/chakracore-web
```

### 3.2 Configure Environment & Run Migrations

Export required variables (or load them from a `systemd` `EnvironmentFile`):

```bash
export ASPNETCORE_ENVIRONMENT=Production
export ASPNETCORE_URLS=http://127.0.0.1:8080
export ConnectionStrings__DefaultConnection="Host=127.0.0.1;Port=5432;Database=chakracore;Username=postgres;Password=<strong-db-password>;"
export Database__AutoMigrate=false
export JwtSettings__Secret="<at-least-32-chars-random-secret>"
export Identity__SeedAdmin__Enabled=true
export Identity__SeedAdmin__Username=admin
export Identity__SeedAdmin__Password="<strong-admin-password>"
export Cors__AllowedOrigins__0="https://your-domain.example"
export ReverseProxy__KnownProxies__0="127.0.0.1"

cd /opt/chakracore/api
dotnet Chakra.ApiHost.dll --migrate-only
```

Then run `dotnet Chakra.ApiHost.dll` under `systemd` (or your process supervisor) with `Identity__SeedAdmin__Enabled=false`.

### 3.3 Configure Nginx

Use the included `/var/www/chakracore-web/nginx.conf` as a starting point, updating:
- `root /var/www/chakracore-web;`
- `proxy_pass http://127.0.0.1:8080;` for `/api/` and `/health/`
- Add TLS (`listen 443 ssl;`) and `server_name your-domain.example;` for production traffic.

---

## 4. Production Notes & Checklist

- **Never use placeholder secrets**: Outside `Development`, placeholder values for `JwtSettings__Secret` and `Identity__SeedAdmin__Password` are rejected at startup.
- **Persistent uploads**: Mount `/app/uploads` (already configured in `docker-compose.prod.yml`) if you use local file storage (`IStorageService`).
- **Adding new backend modules**: Remember to add any new module `.csproj` path to the `COPY` restore stage in [`chakra-api/Dockerfile`](../chakra-api/Dockerfile) so Docker layer caching continues to build cleanly.
- **HTTPS**: Terminate TLS in front of the `web` container (e.g., host Nginx, Caddy, Traefik, or a cloud load balancer) and update `PUBLIC_ORIGIN` to `https://...`.
- **Upgrades**: Never run `docker compose down -v` during upgrades — `-v` deletes the `pgdata` and `api_uploads` volumes. Always add new numbered SQL migrations instead of editing already-executed scripts.
- **Changing secrets after first boot**:
  - `POSTGRES_PASSWORD`: Only applied when `pgdata` is initialized for the first time. To rotate later, run `docker compose -f docker-compose.prod.yml exec postgres psql -U postgres -c "ALTER USER postgres WITH PASSWORD '<new-password>';"` first, then update `.env` and run `up -d`.
  - `SEED_ADMIN_PASSWORD`: Ignored once an active super-admin exists. Change the admin password from the web console (and optionally set `SEED_ADMIN_ENABLED=false` after initial setup).
  - `JWT_SECRET`: Takes effect immediately on `api` recreate and invalidates existing access tokens (users must sign in again).
- **Database inspection**: `postgres` is intentionally not published to host port `5432`. Inspect it with `docker compose -f docker-compose.prod.yml exec postgres psql -U postgres -d chakracore` (or temporarily bind `127.0.0.1:5432:5432` for local debugging).
