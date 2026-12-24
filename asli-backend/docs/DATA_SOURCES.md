# Data sources

| List | Official source | Status |
| --- | --- | --- |
| NSE listed shares | NSE's file `EQUITY_L.csv` | **Real list available.** A fresh copy of this project starts with a made-up sample of 5 rows; two commands load NSE's file. The copy used for the public site is dated 18 Dec 2026 (2,658 shares) |
| SEBI registered intermediaries (investment advisers, research analysts, brokers) | [SEBI, recognised intermediaries](https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes) | **Sample only: 6 made-up rows.** SEBI shows the register as web pages, one category at a time, and offers no single file |

## The NSE list, at least every 14 days

A list counts as fresh for 14 days after its date. After that every share becomes "Can't confirm", on purpose. So
repeat this before then:

```bash
python -m scripts.fetch_nse       # saves data/official/nse_EQUITY_L_<date>.csv
python -m scripts.load_data nse data/official/nse_EQUITY_L_<date>.csv --as-of <date>
```

That is enough for this backend. The public site has its own copy:

```bash
python -m scripts.export_worker   # writes ../asli-cf-worker/data.json
```

Then deploy (see the main README). `export_worker` prints the date and size of each list, and says when one is too old.

- The address and the columns were checked on 24 Dec 2026: `SYMBOL, NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP
  VALUE, MARKET LOT, ISIN NUMBER, FACE VALUE`. Leading spaces are handled. If the download is refused, save the file
  in a browser instead.
- Check the printed `loaded` and `skipped` counts.
- This is NSE's main list. Small-company (SME) shares, funds (ETFs) and BSE shares are in other files. So a symbol
  that is missing is a *warning sign*, not proof, and the result says so. Funds and BSE shares are never a warning.

## The SEBI register

To use a real copy, build a CSV with these columns (any case): `reg_no, name, category, status, valid_until, email,
phone, website`, from the official pages only. Then:

```bash
python -m scripts.load_data sebi data/official/sebi_register_<date>.csv --as-of <date>
```

Leave out `--sample` only if the file is **complete** for the categories you claim to check (Investment Advisers and
Research Analysts at least). With gaps, the rules would warn about people who are registered. Follow the site's terms
when you collect it, don't load it with many requests at once, and keep each dated file: it is the evidence for what a
check was based on.

## Honesty rules

- Sample rows are never shown as real. The API marks them, they can't produce "Records match", and with
  `ASLI_ENV=production` this backend refuses them.
- Every result shows the date of the list it used.
- The website says that the register is a sample: on the home page and in every result.
