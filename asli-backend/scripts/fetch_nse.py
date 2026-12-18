"""Download NSE's public equity list (EQUITY_L.csv) and load it.

UNVERIFIED from our build machine: nseindia.com was not reachable from the sandbox this was
written in, so the URL and column layout come from NSE's public archive as commonly used.
Run it on your own machine, check the output, and keep a dated copy (NSE may block
scripted clients; if so, download the file in a browser and use scripts/load_data.py).
"""
import datetime
import sys
import urllib.request
from pathlib import Path

URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"


def main() -> None:
    today = datetime.date.today().isoformat()
    out = Path("data/official") / f"nse_EQUITY_L_{today}.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (asli-prototype data sync)"})
    with urllib.request.urlopen(req, timeout=30) as r:  # noqa: S310 - fixed https URL
        data = r.read(50 * 1024 * 1024 + 1)
    if len(data) > 50 * 1024 * 1024 or not data.lstrip().upper().startswith(b"SYMBOL"):
        sys.exit("Unexpected response; not loading. Download the file manually.")
    out.write_bytes(data)
    print(f"saved {out}; now run: python -m scripts.load_data nse {out} --as-of {today}")


if __name__ == "__main__":
    main()
