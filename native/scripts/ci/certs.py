#!/usr/bin/env python3
"""Lists the Apple account's signing certificates (type, id, expiry, whether Xcode made it with the API key).
Read-only. The log is public, so it leaves out names, serial numbers and certificate contents.

  ASC_KEY_PATH=/path/AuthKey_HV4UQFXG9B.p8 python3 native/scripts/ci/certs.py
"""
import os, sys
from testflight import ASC


def main():
    st, r = ASC(os.environ["ASC_KEY_PATH"]).call(
        "GET", "/certificates?limit=200&fields[certificates]=certificateType,displayName,expirationDate")
    if st != 200: sys.exit(f"certificate list failed: {st}")
    rows = sorted((c["attributes"]["certificateType"], c["attributes"]["expirationDate"][:10], c["id"],
                   "made with the API key" if "api" in (c["attributes"].get("displayName") or "").lower() else "made on a Mac or the website")
                  for c in r["data"])
    print(f"{len(rows)} certificates")
    for t, exp, cid, how in rows: print(f"  {t:<24} expires {exp}  {cid}  {how}")


if __name__ == "__main__":
    main()
