# Setup (local)

Requires Python 3.12+ (built and tested on 3.13).

```bash
cd asli-backend
python3 -m venv .venv
source .venv/bin/activate            # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env                 # Windows: copy .env.example .env
uvicorn app.main:app --reload --no-server-header
```

Open <http://127.0.0.1:8000/docs>. On first start in development the SAMPLE lists are loaded automatically. If the
website has been built (`npm run build` in `Asli_frontend_v0.2/asli-frontend`), it is at <http://127.0.0.1:8000>.

**Real data:** `scripts.load_data` puts a list into the database, and that's enough (DATA_SOURCES.md). The settings
`ASLI_*_CSV_PATH`, `ASLI_*_IS_SAMPLE` and `ASLI_*_AS_OF` are only for the first start and the admin reload.

**Screenshots:** set `ASLI_VISION_ENABLED=true`, then `ant auth login` on your own computer (install:
<https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart>), or set `ANTHROPIC_API_KEY`, which is also the way
for a server.

**Admin key:** generate with the one-liner in `.env.example`; put only the HASH in `.env`; send the key as `X-Admin-Key`.

**Production checklist, if you run this server in public yourself** (the public site runs on Cloudflare and needs none of
this; see the main README): `ASLI_ENV=production`, real `ASLI_LOG_IP_SALT`, exact
`ASLI_CORS_ALLOW_ORIGINS`, HTTPS at the proxy (HSTS is sent in production), `--no-server-header`,
`--workers 1` (in-memory rate limiter), real datasets loaded, `/health` green before routing traffic,
keep the previous release and DB backup for rollback.
