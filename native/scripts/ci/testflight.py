#!/usr/bin/env python3
"""After a build is uploaded: wait for App Store Connect to finish processing it, then do the three steps every
build for friends needs (docs/DECISIONS.md, 2026-12-12): What to Test from CHANGELOG.md, add it to the "Friends"
group, submit it for beta app review. The "Abs" group gets every build by itself.

  ASC_KEY_PATH=/path/AuthKey_HV4UQFXG9B.p8 python3 native/scripts/ci/testflight.py --version 0.8.4 --build 9

Standard library and the openssl command only, so it runs on a plain Linux runner (cheap minutes) while Apple
processes the build. --dry-run prints the What to Test text and stops.
"""
import argparse, base64, json, os, re, subprocess, sys, time, urllib.error, urllib.request

APP_ID = "6846482966"
FRIENDS = "00f9d7c9-589c-481b-9aad-898479ddb921"
KEY_ID, ISSUER = "HV4UQFXG9B", "38d878b7-29d1-4866-9940-4441223e9f96"
API = "https://api.appstoreconnect.apple.com/v1"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")


def b64(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def der_to_raw(der):
    # ECDSA signature from openssl is DER SEQUENCE{INTEGER r, INTEGER s}; JWT wants r||s, 32 bytes each.
    assert der[0] == 0x30
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)
    out = b""
    for _ in range(2):
        assert der[i] == 0x02
        n = der[i + 1]; v = der[i + 2:i + 2 + n]; i += 2 + n
        out += v.lstrip(b"\0").rjust(32, b"\0")
    return out


def token(key_path):
    now = int(time.time())
    head = b64(json.dumps({"alg": "ES256", "kid": KEY_ID, "typ": "JWT"}).encode())
    body = b64(json.dumps({"iss": ISSUER, "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"}).encode())
    sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", key_path], input=f"{head}.{body}".encode(),
                         capture_output=True, check=True).stdout
    return f"{head}.{body}.{b64(der_to_raw(sig))}"


class ASC:
    def __init__(self, key_path): self.key_path = key_path

    def call(self, method, path, data=None):
        req = urllib.request.Request(API + path, method=method, data=json.dumps(data).encode() if data else None,
                                     headers={"Authorization": "Bearer " + token(self.key_path), "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                s = r.read(); return r.status, (json.loads(s) if s else {})
        except urllib.error.HTTPError as e:
            s = e.read(); return e.code, (json.loads(s) if s else {})


def what_to_test(version, build):
    text = open(os.path.join(ROOT, "CHANGELOG.md")).read()
    m = re.search(rf"^## {re.escape(version)} \(build {build}\)\s*$(.*?)(?=^## |\Z)", text, re.M | re.S)
    if not m: sys.exit(f"CHANGELOG.md has no '## {version} (build {build})' section")
    body = m.group(1).strip()
    body = re.sub(r"^What to Test:\s*", "", body).strip()
    if not body: sys.exit("the CHANGELOG section is empty")
    return body[:4000]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--version", required=True); a.add_argument("--build", required=True)
    a.add_argument("--wait-minutes", type=int, default=45); a.add_argument("--dry-run", action="store_true")
    a.add_argument("--status", action="store_true", help="only read the build's state; change nothing")
    a.add_argument("--internal", action="store_true", help="What to Test only: leave it with the internal Abs group (no Friends, no beta review)")
    o = a.parse_args()
    notes = what_to_test(o.version, o.build)
    print("What to Test:\n" + notes + "\n")
    if o.dry_run: return
    asc = ASC(os.environ["ASC_KEY_PATH"])
    if o.status: return status(asc, o.version, o.build)

    # 1. Wait until Apple has processed the upload.
    end, build_id = time.time() + o.wait_minutes * 60, None
    while time.time() < end:
        st, r = asc.call("GET", f"/builds?filter[app]={APP_ID}&filter[version]={o.build}"
                                f"&filter[preReleaseVersion.version]={o.version}&fields[builds]=processingState")
        if st != 200: sys.exit(f"build lookup failed: {st} {r}")
        if r["data"]:
            build_id, state = r["data"][0]["id"], r["data"][0]["attributes"]["processingState"]
            print(f"build {o.version} ({o.build}): {state}", flush=True)
            if state == "VALID": break
            if state in ("FAILED", "INVALID"): sys.exit("App Store Connect could not process the build")
        else:
            print("build not in App Store Connect yet", flush=True)
        time.sleep(60)
    else:
        sys.exit(f"build not processed after {o.wait_minutes} minutes")

    # 2. What to Test (en-US). Apple may already have made an empty localization; then change it.
    st, r = asc.call("GET", f"/builds/{build_id}/betaBuildLocalizations")
    loc = next((x for x in r.get("data", []) if x["attributes"]["locale"] == "en-US"), None)
    if loc:
        st, r = asc.call("PATCH", f"/betaBuildLocalizations/{loc['id']}",
                         {"data": {"type": "betaBuildLocalizations", "id": loc["id"], "attributes": {"whatsNew": notes}}})
    else:
        st, r = asc.call("POST", "/betaBuildLocalizations", {"data": {"type": "betaBuildLocalizations",
                         "attributes": {"locale": "en-US", "whatsNew": notes},
                         "relationships": {"build": {"data": {"type": "builds", "id": build_id}}}}})
    if st not in (200, 201): sys.exit(f"What to Test failed: {st} {r}")
    print("What to Test set")
    if o.internal:
        print("internal only: not added to Friends, no beta review")
        return

    # 3. Add to the Friends group (public link testers).
    st, r = asc.call("POST", f"/betaGroups/{FRIENDS}/relationships/builds", {"data": [{"type": "builds", "id": build_id}]})
    if st not in (200, 204): sys.exit(f"adding to Friends failed: {st} {r}")
    print("added to Friends")

    # 4. Submit for beta app review (friends get it once Apple approves).
    # Right after processing, Apple can still say the build isn't ready (422 INVALID_QC_STATE),
    # so look at its TestFlight state and try again for a while before giving up.
    end = time.time() + o.wait_minutes * 60
    while True:
        st, r = asc.call("POST", "/betaAppReviewSubmissions",
                         {"data": {"type": "betaAppReviewSubmissions", "relationships": {"build": {"data": {"type": "builds", "id": build_id}}}}})
        if st == 409 and "already" in json.dumps(r).lower():
            _, s = asc.call("GET", f"/builds/{build_id}/betaAppReviewSubmission")
            if ((s or {}).get("data") or {}).get("attributes", {}).get("betaReviewState") == "REJECTED":
                sys.exit("Apple rejected the beta review for this build; see App Store Connect")
            print("beta review was already submitted"); break
        if st in (200, 201):
            print("submitted for beta review:", r["data"]["attributes"].get("betaReviewState")); break
        _, d = asc.call("GET", f"/builds/{build_id}/buildBetaDetail")
        a = (d.get("data") or {}).get("attributes", {})
        _, s = asc.call("GET", f"/builds/{build_id}/betaAppReviewSubmission")
        sub = ((s or {}).get("data") or {}).get("attributes", {}).get("betaReviewState")
        print(f"beta review not accepted yet: {st}; internal {a.get('internalBuildState')}, "
              f"external {a.get('externalBuildState')}, submission {sub}", flush=True)
        if sub == "REJECTED" or a.get("externalBuildState") == "BETA_REJECTED":
            sys.exit("Apple rejected the beta review for this build; see App Store Connect")
        if sub or a.get("externalBuildState") in ("WAITING_FOR_BETA_REVIEW", "IN_BETA_REVIEW",
                                                     "BETA_APPROVED", "IN_BETA_TESTING", "READY_FOR_BETA_TESTING"):
            print("beta review was already submitted"); break
        if a.get("externalBuildState") == "MISSING_EXPORT_COMPLIANCE":
            sys.exit("the build is missing export compliance in App Store Connect")
        if time.time() > end:
            sys.exit(f"beta review submission failed: {st} {r}")
        time.sleep(60)


def status(asc, version, build):
    """Read-only: processing state, What to Test, Friends group and beta review state of one build."""
    st, r = asc.call("GET", f"/builds?filter[app]={APP_ID}&filter[version]={build}"
                            f"&filter[preReleaseVersion.version]={version}&fields[builds]=processingState")
    if st != 200: sys.exit(f"build lookup failed: {st} {r}")
    if not r["data"]: sys.exit(f"build {version} ({build}) is not in App Store Connect")
    build_id = r["data"][0]["id"]
    print(f"build {version} ({build}): {r['data'][0]['attributes']['processingState']}")
    st, r = asc.call("GET", f"/builds/{build_id}/betaBuildLocalizations")
    loc = next((x for x in r.get("data", []) if x["attributes"]["locale"] == "en-US"), None)
    print("What to Test:", ("set" if loc and loc["attributes"].get("whatsNew") else "missing") if st == 200 else f"unknown ({st})")
    st, r = asc.call("GET", f"/betaGroups/{FRIENDS}/relationships/builds?limit=200")
    print("in Friends:", any(b["id"] == build_id for b in r.get("data", [])) if st == 200 else f"unknown ({st})")
    st, r = asc.call("GET", f"/builds/{build_id}/betaAppReviewSubmission")
    state = (r.get("data") or {}).get("attributes", {}).get("betaReviewState") if st == 200 else None
    print("beta review:", state or (f"not submitted ({st})" if st in (200, 404) else f"unknown ({st})"))


if __name__ == "__main__":
    main()
