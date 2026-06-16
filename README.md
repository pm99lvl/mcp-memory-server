# mcp-memory-server

A tiny self-hosted HTTP memory server: a shared Markdown memory store you can read and write from multiple machines. Point all your clients at one instance and they share the same memory.

Each memory is a single `.md` file. The server exposes a small REST API guarded by an API key, plus an optional hourly Git sync for backup and conflict-free history.

> This repository contains **only the server code** — no memory data.

## Features

- Single-file Express server, ~120 lines, three dependencies.
- REST API: list / read / write / delete memories.
- API-key auth via the `X-API-Key` header (`/health` is open).
- SHA-256 content hashes for cheap change detection.
- Optional `sync-memories.sh` for hourly Git backup via cron.
- Path-traversal-safe memory names.

## Quick start

```bash
git clone https://github.com/pm99lvl/mcp-memory-server.git
cd mcp-memory-server
npm install
cp .env.example .env
# edit .env: set MCP_API_KEY (openssl rand -hex 32) and MEMORY_DIR
npm start
```

Verify:

```bash
curl http://localhost:3333/health
curl -H "X-API-Key: YOUR_KEY" http://localhost:3333/api/memories
```

## Configuration (.env)

| Variable      | Default        | Description                                  |
|---------------|----------------|----------------------------------------------|
| `MEMORY_DIR`  | `./memory`     | Directory holding `.md` memory files         |
| `MCP_API_KEY` | `change-me...` | Required in `X-API-Key` header on `/api/*`   |
| `PORT`        | `3333`         | Listen port                                  |
| `NODE_ENV`    | —              | Standard Node environment flag               |

## API

All `/api/*` routes require the `X-API-Key` header.

| Method | Path                | Body              | Description                |
|--------|---------------------|-------------------|----------------------------|
| GET    | `/api/memories`     | —                 | List all memories          |
| GET    | `/api/memory/:name` | —                 | Read one memory            |
| POST   | `/api/memory/:name` | `{ "content" }`   | Create or update a memory  |
| DELETE | `/api/memory/:name` | —                 | Delete a memory            |
| GET    | `/health`           | —                 | Health check (no auth)     |

Example:

```bash
# Write
curl -X POST http://localhost:3333/api/memory/notes \
  -H "X-API-Key: YOUR_KEY" -H "Content-Type: application/json" \
  -d '{"content":"# My notes\n\nhello"}'

# Read
curl -H "X-API-Key: YOUR_KEY" http://localhost:3333/api/memory/notes
```

## Running in production

With [PM2](https://pm2.keymetrics.io/):

```bash
pm2 start server.js --name mcp-memory
pm2 save
pm2 startup   # follow printed instructions for boot persistence
```

Open the port in your firewall (example with UFW):

```bash
sudo ufw allow 3333/tcp
```

Put it behind a reverse proxy (nginx/Caddy) for TLS if exposing it publicly.

## Optional: hourly Git sync

Make `MEMORY_DIR` a git repo with a remote, then schedule the sync script:

```bash
cd "$MEMORY_DIR" && git init && git remote add origin <your-private-repo>
crontab -e
# add:
0 * * * * MEMORY_DIR=/path/to/memory LOG_FILE=/path/to/sync.log /path/to/sync-memories.sh
```

Keep your memory repo **private** — this public repo is the server only.

## Security notes

- Always set a strong `MCP_API_KEY`. The default is a placeholder.
- Prefer HTTPS (reverse proxy) when reachable over the internet.
- The API key is sent as a plain header — TLS is what protects it in transit.

## License

MIT
