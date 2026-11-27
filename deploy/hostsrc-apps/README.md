# Running paste on hostsrc Apps

Two services in one Apps environment: **bytebin** (storage, private) and
**paste** (the site, public). hostsrc Apps routes a domain to one service by
hostname only and has no Compose import yet, so the paste container's own
nginx sends `/data/*` to bytebin over the environment's private network.

```
visitor ──https──> Traefik ──> paste (nginx :8080) ──/data/*──> bytebin:8080 ──> S3
```

## 1. Service `bytebin` (deploy this first)

| Setting | Value |
|---|---|
| Name | `bytebin` (its private DNS name; if you pick another, set `BYTEBIN_UPSTREAM` on paste) |
| Source | Git: `https://github.com/alexevladgabriel/bytebin`, branch `feat/per-paste-expiry` |
| Build | Dockerfile (`Dockerfile` at the repo root) |
| Exposure | Private, no domain. Port `8080` |
| Volume | mount path `/opt/bytebin/db` (bytebin's index of what expires when; keep it) |
| Disk | 1024 MB is plenty: pastes live in S3, not here |

Variables (runtime; mark the credentials sealed if your team has sealed variables):

```
BYTEBIN_STORAGE_S3=true
BYTEBIN_STORAGE_S3_EXPIRY_THRESHOLD=-1
BYTEBIN_STORAGE_S3_BUCKET=hostsrc-pastes
AWS_REGION=auto
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_S3_ENDPOINT_URL=https://<account>.r2.cloudflarestorage.com
BYTEBIN_CONTENT_EXPIRY=43200
BYTEBIN_CONTENT_EXPIRY_KEYS=<openssl rand -hex 24>
BYTEBIN_CONTENT_MAXSIZE=10
BYTEBIN_MISC_KEYLENGTH=10
```

What each one does: [`../hostsrc/.env.example`](../hostsrc/.env.example).

## 2. Service `paste`

| Setting | Value |
|---|---|
| Source | Git: `https://github.com/alexevladgabriel/pastes.dev`, branch `feat/hostsrc-apps` |
| Build | Dockerfile, path `deploy/hostsrc-apps/Dockerfile`, root dir = repo root |
| Exposure | Web, port `8080`, healthcheck path `/` |
| Domain | the generated `*.up.hostsrc.app` name, or a custom one (e.g. `paste.hostsrc.com`, direct or Cloudflare) |
| Variables | none needed. `BYTEBIN_UPSTREAM` (default `bytebin:8080`) only if the bytebin service has another name |

The hostsrc branding, theme and expiry menu are baked in at build time from
[`.env.hostsrc`](../../.env.hostsrc) (Apps doesn't pass build arguments).
Once the domain is known, set `VITE_BRAND_URL` there and redeploy for link previews.

## What the container handles for you

- **Start order:** nginx resolves `bytebin` per request, so paste starts (and
  serves the site) even while bytebin is still building; uploads return 502
  until bytebin is up.
- **Real visitor IPs:** bytebin rate-limits per IP. nginx forwards
  `CF-Connecting-IP` (Cloudflare-protected domains) or Traefik's `X-Real-IP`,
  so visitors don't share one limit.
- **Unprivileged:** nginx runs as uid 101 on port 8080, so it works on Docker
  and Podman nodes.

## Checked locally (Docker, not on an Apps node)

Image builds; nginx starts before bytebin exists; `/`, deep links and
`/data/*` work; bytebin sees the visitor IP from both headers.
