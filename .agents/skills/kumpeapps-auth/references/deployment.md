# KumpeCloud Auth deployment

## Overview

KumpeCloud Auth deploys via **kumpeapps-deploy-bot** using Docker Compose configs in `.kumpeapps-deploy-bot/`. Caddy reverse-proxies public domains to the VM Nebula IP.

**This repository deploys Node A only** (`prod-vm-kumpecloud-auth`). Optional HA env vars let Node A replicate with a **peer Postgres** managed outside this repo (another VM/stack that uses the same scripts under `.kumpeapps-deploy-bot/postgres/` and `scripts/`).

## Environments

| Env | Domains | Image tag | Trigger |
|-----|---------|-----------|---------|
| Production (Node A) | `auth.kumpe.app`, `auth-console.kumpe.app` | `stable` | GitHub release (non-prerelease) |
| Staging | `auth.stage.kumpe.app`, `auth-console.stage.kumpe.app` | `edge` | Push to `main` |
| Dev | `*.dev.kumpe.app` (per repo) | varies | Manual via deploy-bot |

## Docker image

```bash
docker pull ghcr.io/kumpecloud/kumpecloud-auth:stable   # production
docker pull ghcr.io/kumpecloud/kumpecloud-auth:edge      # staging / main
docker pull ghcr.io/kumpecloud/kumpecloud-auth:latest
```

Override with `KUMPECLOUD_AUTH_TAG` env var.

## Production stack (Node A)

File: `.kumpeapps-deploy-bot/prod/docker-compose.yml`

Services:

- **postgres** — PostgreSQL 17 (`ha-entrypoint` enables replication when peer env is set)
- **failover-watch** — promotes local DB if peer primary is unreachable
- **kumpecloud-auth** — Core + bundled Console/Experience

Key environment variables:

| Variable | Source | Purpose |
|----------|--------|---------|
| `POSTGRES_PASSWORD` | `PROD_AUTH_POSTGRES_PASSWORD` | DB password |
| `AUTH_ENDPOINT` | `PROD_AUTH_ENDPOINT` | Public OIDC URL |
| `ADMIN_ENDPOINT` | `PROD_AUTH_ADMIN_ENDPOINT` | Admin console URL |
| `SECRET_VAULT_KEK` | `PROD_SECRET_VAULT_KEK` | Secret vault encryption |
| `PEER_POSTGRES_IP` | `PROD_AUTH_PEER_POSTGRES_IP` | Peer node Nebula IP (optional HA) |
| `POSTGRES_HOST_IPS` | `PROD_AUTH_POSTGRES_HOST_IPS` | Node A + peer Nebula IPs, comma-separated (optional HA) |
| `POSTGRES_REPLICATION_PASSWORD` | `PROD_AUTH_POSTGRES_REPLICATION_PASSWORD` | Streaming replication (optional HA) |

Without the HA secrets, Node A is a normal single-node deploy.

## Optional HA (peer outside this repo)

```text
This repo (Node A)              Peer stack (elsewhere)
Logto + Postgres   ◄──WAL──►   Logto + Postgres
```

- **One Postgres writer** at a time (streaming physical replication).
- Auth entrypoint probes hosts and sets `DB_URL` to a **single** writable host.
- Shared scripts: `.kumpeapps-deploy-bot/postgres/` and `.kumpeapps-deploy-bot/scripts/` — copy these when standing up the peer.
- Edge round-robin Caddy example: `.kumpeapps-deploy-bot/caddy/edge-ha.caddyfile.example` (literal Nebula IPs).
- **pg_hba**: replication limited to peer `/32`s + optional `POSTGRES_HBA_ALLOWED_CIDRS` (never `0.0.0.0/0`).

### HA secrets for this repo (Node A only)

| Secret | Example |
|--------|---------|
| `PROD_AUTH_POSTGRES_REPLICATION_PASSWORD` | long random (shared with peer) |
| `PROD_AUTH_PEER_POSTGRES_IP` | peer Nebula IP, e.g. `10.10.0.12` |
| `PROD_AUTH_POSTGRES_HOST_IPS` | `10.10.0.11,10.10.0.12` (this node + peer) |

Peer node secrets/config live on the peer host — example compose + `.env` at `.kumpeapps-deploy-bot/examples/node-b/` (not deploy-bot managed).

## Caddy

Per-VM: `.kumpeapps-deploy-bot/prod/caddyfile` → `{{nebula.ip}}`. For multi-node frontends, set edge Caddy from `caddy/edge-ha.caddyfile.example`.

## Deploy-bot config

- `.kumpeapps-deploy-bot/prod/prod.yml` — Node A only

Post-deploy hook starts Nebula VPN client after app services.

## Required GitHub secrets

Synced via `.github/workflows/sync-secrets.yml`:

| Secret | Used for |
|--------|----------|
| `PROD_AUTH_POSTGRES_PASSWORD` | Production DB |
| `PROD_AUTH_ENDPOINT` | Production OIDC URL |
| `PROD_AUTH_ADMIN_ENDPOINT` | Production admin URL |
| `PROD_SECRET_VAULT_KEK` | Production secret vault |
| `PROD_NEBULA_CLIENT_TOKEN` | Production VPN |
| `PROD_AUTH_POSTGRES_REPLICATION_PASSWORD` | Optional HA |
| `PROD_AUTH_PEER_POSTGRES_IP` | Optional HA peer |
| `PROD_AUTH_POSTGRES_HOST_IPS` | Optional HA host list |
| `STAGE_AUTH_POSTGRES_PASSWORD` | Staging DB |
| `STAGE_SECRET_VAULT_KEK` | Staging secret vault |
| `STAGE_NEBULA_CLIENT_TOKEN` | Staging VPN |

## Releases

`.github/workflows/release.yml` builds and publishes Docker images to `ghcr.io/kumpecloud/kumpecloud-auth` on version tags.

Tag pattern: semver (e.g. `v1.2.3`). Production deploy-bot watches GitHub releases.

## aMember connectivity in deployed environments

Auth containers reach aMember MySQL via Nebula VPN or internal network — not `localhost` unless co-located.

Configure aMember sync in production console (Settings → aMember sync) with:

- MySQL host reachable from auth container (aMember server internal IP or VPN address)
- aMember REST API URL + key for outbound

Test MySQL connection from console before enabling inbound sync.

## Local Docker (quick start)

Repo root `docker compose up` — upstream-compatible quick start on ports 3001/3002. For development, prefer `pnpm start:dev` per `logto-dev-environment` skill.

## Health check

```bash
curl -sf https://auth.kumpe.app/api/status
# or locally:
curl -sf http://localhost:3001/api/status
```

Docker healthcheck uses internal `http://127.0.0.1:3001/api/status`. Auth entrypoint waits for a **writable** Postgres before starting.

## Optional Redis

For multi-instance OIDC config cache coherence with a peer Logto, set the same `REDIS_URL` on both (Logto central cache). Not required for single-node.

## Importing deploy patterns to other apps

Other KumpeApps repos use the same `.kumpeapps-deploy-bot/{env}/` layout:

1. `docker-compose.yml` — services
2. `{env}.yml` — deploy-bot config (domains, secrets, rules)
3. `caddyfile` — reverse proxy to `{{nebula.ip}}:PORT`

See `.kumpeapps-deploy-bot/prod/prod-example.yml.template` for a generic template.

Consumer apps that only **use** auth (not deploy it) need OIDC env vars — see [app-integration.md](app-integration.md).
