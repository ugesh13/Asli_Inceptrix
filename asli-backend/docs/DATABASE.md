# Database

SQLite file (`ASLI_DATABASE_PATH`), WAL mode, foreign keys on. Schema: `SCHEMA` in `app/db.py`.

| Table | Purpose | Key indexes |
|---|---|---|
| `datasets` | One row per loaded list: source, is_sample, as_of, loaded_at, origin, record_count, active | unique partial index: one active per source |
| `sebi_intermediaries` | reg_no, name, name_norm, category, status, valid_until, email, phone, website | unique (dataset_id, reg_no); (dataset_id, name_norm) |
| `nse_securities` | symbol, company_name, name_norm, series, isin, listing_date | (dataset_id, symbol); (dataset_id, name_norm) |
| `stored_checks` | Opt-in only: id (UUID4), deletion_token_hash (SHA-256), created/expires, verdict, minimised result JSON | expires_at |

Relationships: `sebi_intermediaries.dataset_id` and `nse_securities.dataset_id` → `datasets.id` (ON DELETE CASCADE).

**Access patterns:** exact lookup by reg_no / symbol within the active dataset (indexed); name lookup by
normalised name; expiry purge by `expires_at`. No user table: there are no accounts.

**Loads** are atomic: a new dataset is inserted and activated in one transaction; a file with zero valid
rows is rejected and the current data stays. The last 3 datasets per source are kept for rollback
(reactivate an older one with `UPDATE datasets SET active=...` inside a transaction).

**Backups:** copy the `.db` file with `sqlite3 data/asli.db ".backup data/backup-$(date +%F).db"`; test a
restore by pointing `ASLI_DATABASE_PATH` at the copy and calling `/health`. Lists can always be reloaded
from the dated source files, so the only irreplaceable data is consented checks (which expire anyway).

**Migrations:** additive changes only via `CREATE ... IF NOT EXISTS` in `SCHEMA`. Anything destructive
needs a written migration step here first. Postgres would be the move for multiple instances.
