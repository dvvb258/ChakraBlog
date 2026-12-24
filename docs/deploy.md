# Deployment Guide (GitHub Actions Artifacts & GHCR Images)

This guide covers deploying **ChakraCore** using the artifacts produced by [`.github/workflows/release.yml`](../.github/workflows/release.yml).

---

## 1. Triggering a Release Build

The `Release & Package` workflow runs automatically when you push a version tag, or manually from the **Actions** tab (`workflow_dispatch`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

It produces:

- **Docker images (GHCR)**:
  - `ghcr.io/<owner>/chakracore-api:<version>` (and `:latest` on tag pushes)
  - `ghcr.io/<owner>/chakracore-web:<version>` (and `:latest` on tag pushes)
- **Release archives** (attached to the GitHub Release and workflow artifacts):
  - `chakracore-api-<version>.tar.gz` (framework-dependent .NET 10 publish output)
  - `chakracore-web-<version>.tar.gz` (built static `dist/` bundle + sample `nginx.conf`)
  - `docker-compose.prod.yml`

> If your repository is private, run `docker login ghcr.io` on the target server with a Personal Access Token (`read:packages`). For public repositories, set package visibility to **Public** under GitHub Packages settings.

---

## 2. Option A — Deploy with Docker Compose (Recommended)

### 2.1 Prepare Environment File

Download `docker-compose.prod.yml` (or copy it from the repository) and create `.env.prod` next to it:

```dotenv
# Optional: override image tag (defaults to latest)
API_IMAGE=ghcr.io/dvvb258/chakracore-api:v1.0.0
WEB_IMAGE=ghcr.io/dvvb258/chakracore-web:v1.0.0

# Public port and browser origin (used for CORS)
WEB_PORT=8080
PUBLIC_ORIGIN=http://your-domain-or-ip:8080

# PostgreSQL
POSTGRES_DB=chakracore
POSTGRES_USER=postgres
POSTGRES_PASSWORD=replace-with-strong-db-password

# JWT signing key (MUST be at least 32 characters; placeholder values are rejected at startup)
JWT_SECRET=replace-with-a-random-secret-at-least-32-chars-long

# Initial super-admin seed (only runs when no active super-admin exists in system.users)
SEED_ADMIN_ENABLED=true
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=replace-with-strong-admin-password
```

Generate a secure `JWT_SECRET`:

```bash
openssl rand -base64 48
```

### 2.2 Start the Stack

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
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
2. Update `API_IMAGE` and `WEB_IMAGE` in `.env.prod` (e.g. `v1.1.0`).
3. Pull and recreate (`migrate` re-runs automatically and applies only pending SQL scripts):
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod pull
   docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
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
sudo tar -xzf chakracore-api-v1.0.0.tar.gz -C /opt/chakracore/api
sudo tar -xzf chakracore-web-v1.0.0.tar.gz -C /var/www/chakracore-web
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
