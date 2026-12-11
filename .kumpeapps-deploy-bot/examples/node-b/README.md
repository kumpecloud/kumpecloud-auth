# Node B example (peer)

This folder is an **example** for a second HA node. Deploy-bot in this repository only manages **Node A** (`../prod/`).

## Layout you need on the peer host

```text
kumpecloud-auth/   # or a slim copy with these paths intact
  .kumpeapps-deploy-bot/
    postgres/          # ha-common, ha-entrypoint, failover-watch, primary-init
    scripts/           # auth-entrypoint
    examples/node-b/   # this folder
      docker-compose.yml
      .env             # from .env.example
```

## Quick start

```bash
cd .kumpeapps-deploy-bot/examples/node-b
cp .env.example .env
# Edit .env: same passwords/KEK as A; PEER_POSTGRES_IP = Node A Nebula IP
docker compose up -d
```

On first boot with an empty volume, Postgres runs `pg_basebackup` from Node A.

## Node A side

Set GitHub / deploy-bot secrets (this repo):

- `PROD_AUTH_POSTGRES_REPLICATION_PASSWORD` — same as Node B
- `PROD_AUTH_PEER_POSTGRES_IP` — Node B Nebula IP
- `PROD_AUTH_POSTGRES_HOST_IPS` — `node_a_ip,node_b_ip`

## Edge Caddy

Use `../../caddy/edge-ha.caddyfile.example` with both Nebula IPs for round-robin.
