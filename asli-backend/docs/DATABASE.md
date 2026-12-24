# Database

## This backend: SQLite

One file (`ASLI_DATABASE_PATH`), WAL mode, foreign keys on. Schema: `SCHEMA` in `app/db.py`.

| Table | Purpose | Keys and indexes |
| --- | --- | --- |
| `datasets` | One row per loaded list: source, is_sample, as_of, loaded_at, origin, record_count, active | One active list per source (unique partial index) |
| `sebi_intermediaries` | reg_no, name, name_norm, category, status, valid_until, email, phone, website | Unique (dataset_id, reg_no); (dataset_id, name_norm) |
| `nse_securities` | symbol, company_name, name_norm, series, isin, listing_date | Unique (dataset_id, symbol, series); (dataset_id, symbol); (dataset_id, name_norm) |
| `stored_checks` | Only with consent: id (UUID4), deletion_token_hash (SHA-256), created_at, expires_at, verdict, reduced result_json | expires_at |

`sebi_intermediaries.dataset_id` and `nse_securities.dataset_id` point to `datasets.id` (ON DELETE CASCADE).

**How it is read:** exact lookup by registration number or symbol in the active list (indexed), names by their
normalised form, expired checks by `expires_at`. There is no user table, because there are no accounts.

**Loading** is all or nothing: a new list is written and activated in one transaction. A file without a single valid
row is refused, and the current list stays. The last 3 lists per source are kept, so you can go back
(`UPDATE datasets SET active=...` inside a transaction).

**Backups:** `sqlite3 data/asli.db ".backup data/backup-$(date +%F).db"`. Test a restore by pointing
`ASLI_DATABASE_PATH` at the copy and calling `/health`. Lists can always be loaded again from the dated source files,
so only saved checks can't be replaced, and those expire anyway.

**Changing the schema:** only add, with `CREATE ... IF NOT EXISTS` in `SCHEMA`. Anything that removes or rewrites data
needs a written migration step here first. There has been none so far. Several instances would mean moving to Postgres.

## The public site: Cloudflare D1

Database `asli-saved-checks`, binding `DB`. Only saved checks live there; the lists are part of the upload
(`data.json`), so a check never waits for a database.

| Table | Columns |
| --- | --- |
| `stored_checks` | id (UUID4), token_hash (SHA-256), created_at, expires_at, result_json (reduced in the same way) |

The Worker creates the table the first time a check is saved or looked up. A daily job (03:17 UTC) deletes expired checks, and
an expired check can't be opened even before that job has run.
