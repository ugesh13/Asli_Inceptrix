# SAMPLE data: NOT real records

Every row here is made up so the prototype runs without network access. Names start with
"SAMPLE", e-mails and sites use the reserved `.example` domain, and the registration numbers
use a 99xxxxxxx range we chose to make collisions with real numbers unlikely (not impossible).

The API marks every result built on these files with `is_sample_data: true` and a
`data_notice`. In production (`ASLI_ENV=production`) sample data is refused: results become
"Can't confirm". Load the real lists with the scripts in `scripts/` (see docs/DATA_SOURCES.md).
