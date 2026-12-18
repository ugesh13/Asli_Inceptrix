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
Open http://127.0.0.1:8000/docs. On first start in development the SAMPLE lists are loaded automatically.

**Real data:** see DATA_SOURCES.md, then set `ASLI_*_CSV_PATH`, `ASLI_*_IS_SAMPLE=false`, `ASLI_*_AS_OF`.

**Screenshots:** set `ASLI_VISION_ENABLED=true` and `ANTHROPIC_API_KEY` (or run `ant auth login` on your machine).

**Admin key:** generate with the one-liner in `.env.example`; put only the HASH in `.env`; send the key as `X-Admin-Key`.

**Production checklist (when you deploy):** `ASLI_ENV=production`, real `ASLI_LOG_IP_SALT`, exact
`ASLI_CORS_ALLOW_ORIGINS`, HTTPS at the proxy (HSTS is sent in production), `--no-server-header`,
`--workers 1` (in-memory rate limiter), real datasets loaded, `/health` green before routing traffic,
keep the previous release and DB backup for rollback.
