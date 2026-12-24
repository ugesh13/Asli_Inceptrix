"""Download NSE's public equity list (EQUITY_L.csv) and load it.

Checked on 24 Dec 2026: the address answers and the columns are the ones load_data expects.
NSE may block scripted clients; if so, download the file in a browser and use scripts/load_data.py.
Keep each dated copy: it is the evidence of what a result was based on.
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
    with urllib.request.urlopen(req, timeout=30) as r:  # nosec B310
        data = r.read(50 * 1024 * 1024 + 1)
    if len(data) > 50 * 1024 * 1024 or not data.lstrip().upper().startswith(b"SYMBOL"):
        sys.exit("Unexpected response; not loading. Download the file manually.")
    out.write_bytes(data)
    print(f"saved {out.as_posix()} ({len(data) // 1024} KB). Next:\n"
          f"  python -m scripts.load_data nse {out.as_posix()} --as-of {today}\n"
          "  python -m scripts.export_worker      # only for the Cloudflare site")


if __name__ == "__main__":
    main()
