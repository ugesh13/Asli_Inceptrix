# Data sources

| List | Official source | Status in this zip |
|---|---|---|
| SEBI registered intermediaries (investment advisers, research analysts, brokers) | sebi.gov.in → Intermediaries / Market infrastructure → recognised intermediaries | **Sample only.** The site was blocked from the build sandbox |
| NSE listed equities | NSE archive `EQUITY_L.csv` (`scripts/fetch_nse.py`) | **Sample only.** URL and columns are the commonly used layout; **unverified today** |

## Loading NSE
```bash
python -m scripts.fetch_nse            # saves data/official/nse_EQUITY_L_<date>.csv, or download it in a browser
python -m scripts.load_data nse data/official/nse_EQUITY_L_2026-12-18.csv --as-of 2026-12-18
```
Expected header: `SYMBOL, NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP VALUE, MARKET LOT, ISIN NUMBER, FACE VALUE`
(leading spaces are handled). Check the printed `loaded`/`skipped` counts. Note: EQUITY_L covers the
main equity list; SME and other segments are separate files and are not covered, so a missing symbol
in a complete EQUITY_L is still a *warning sign*, not proof.

## Loading SEBI
SEBI publishes the register as paginated web pages per category, not one CSV. Build a CSV with these
columns (case-insensitive): `reg_no, name, category, status, valid_until, email, phone, website`, from
the official pages only, for the categories v1 needs (Investment Advisers, Research Analysts; brokers
optional). Then:
```bash
python -m scripts.load_data sebi data/official/sebi_register_2026-12-18.csv --as-of 2026-12-18
```
Only drop `--sample` if the file is complete for the categories you claim to check; otherwise the
rules will wrongly treat "not found" as a warning. Respect the site's terms and rate limits when
collecting. Keep each dated file (evidence of what the check was based on).

## Rules about data honesty
- Never present sample rows as real; the API marks them and production refuses them.
- Every result shows the dataset's `as_of` date. Data older than 14 days cannot produce "Records match".
