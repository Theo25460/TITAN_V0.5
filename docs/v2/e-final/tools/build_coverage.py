#!/usr/bin/env python3
"""TITAN — E final: manifest of the tracked files and what was really read, fixed or run (standard library only).

    python3 docs/v2/e-final/tools/build_coverage.py <commit>

Writes, for the tree of <commit>:
  docs/v2/e-final/SHARED_REVIEW.csv     every tracked file: exact Git blob, lines, kind, platform, mission in charge, identical copies
                                        (same blob), state, lines really read, verdict, proof. Cumulative: E2 to E4 add their rows.
  docs/v2/e-final/e1/FILE_REVIEW.csv    the files mission E1 is in charge of (everything outside mobile/ that is code, configuration or test)
  docs/v2/e-final/e1/COVERAGE.json      the counts, per state and per lot

States: NON LU, LU, TESTÉ, CORRIGÉ, EXCLU JUSTIFIÉ, BLOQUÉ.
  LU       read in full by the lead or by a reader whose notes are kept (docs/v2/e-final/e1/review-notes/)
  TESTÉ    a test file run green in the suites of the final commit (the file ran; it does not say the code it drives was read)
  CORRIGÉ  changed by E1; `lines_read` says how much of it was read
A file nobody read stays NON LU: nothing here turns a missing read into a pass.

Inputs: docs/v2/e-final/e1/REVIEW_INPUT.csv (what was read or fixed, by whom, with which proof), docs/v2/e-final/e1/REVIEW_LOTS.csv
(the reading lots), package.json (the test files the suites run).
"""
import csv
import io
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[2]
E1 = ROOT / "e1"

BINARY = {"jpg", "jpeg", "png", "webp", "gif", "ico", "ttf", "woff", "woff2", "mp3", "mp4", "pdf", "zip", "keystore", "jks"}
DOC = {"md", "txt", "csv", "tsv"}
LOCK = {"pnpm-lock.yaml", "package-lock.json", "yarn.lock", "Gemfile.lock", "Podfile.lock"}
STATES = ["NON LU", "LU", "TESTÉ", "CORRIGÉ", "EXCLU JUSTIFIÉ", "BLOQUÉ"]
COLS = ["path", "blob", "lines", "kind", "platform", "mission", "lot", "identical_to", "state", "lines_read", "lines_read_count",
        "reader", "invariants", "risks", "verdict", "tests", "sha", "exclusion"]


def git(*args, data=None):
    return subprocess.run(["git", "-C", str(REPO), *args], input=data, capture_output=True, check=True).stdout


def kind_of(path):
    name = path.rsplit("/", 1)[-1]
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if name in LOCK:
        return "verrou", "fichier de verrouillage produit par le gestionnaire de paquets"
    if ext in BINARY:
        return "binaire", "fichier binaire (image, police, média) : contrôlé par tools/check-public-assets.mjs, pas par lecture"
    if ext == "svg":
        return "image", "image vectorielle : contrôlée à l'affichage, pas par lecture"
    if path.startswith("docs/") or ext in DOC or name in ("LICENSE", ".gitignore"):
        return "document", "documentation, relevé ou rapport : n'est ni exécuté ni servi comme code"
    if path.startswith("tests/") or "/__tests__/" in path or re.search(r"\.(test|e2e)\.[a-z]+$", name):
        return "test", ""
    if ext in ("json", "toml", "yml", "yaml", "xml") or name.startswith("."):
        return "configuration", ""
    return "code", ""


def platform_of(path):
    if path.startswith("mobile/"):
        return "android/ios"
    if path.startswith(("supabase/", "sql/", "functions/", "netlify/")) or path == "netlify.toml":
        return "serveur"
    if path.startswith("js/core/") or path.startswith("types/"):
        return "partagé"
    if path.startswith(("tools/", "tests/", ".github/")):
        return "outillage"
    return "web"


def count_ranges(text, lines):
    total = 0
    for a, b in re.findall(r"\b(\d+)-(\d+)\b", text):
        a, b = int(a), int(b)
        if not (1 <= a <= b <= lines):
            raise SystemExit(f"range {a}-{b} outside the file ({lines} lines)")
        total += b - a + 1
    return min(total, lines)


def main():
    commit = git("rev-parse", sys.argv[1] if len(sys.argv) > 1 else "HEAD").decode().strip()
    own = {"docs/v2/e-final/SHARED_REVIEW.csv", "docs/v2/e-final/e1/FILE_REVIEW.csv", "docs/v2/e-final/e1/COVERAGE.json"}
    entries = []
    for rec in git("ls-tree", "-r", "-z", commit).split(b"\0"):
        if not rec:
            continue
        meta, path = rec.split(b"\t", 1)
        mode, typ, blob = meta.decode().split()
        if typ == "blob":
            entries.append((path.decode(), blob))
    # Line counts in one pass.
    out = git("cat-file", "--batch", data="".join(b + "\n" for _, b in entries).encode())
    lines, pos = {}, 0
    for path, blob in entries:
        end = out.index(b"\n", pos)
        size = int(out[pos:end].split()[2])
        body = out[end + 1:end + 1 + size]
        pos = end + 1 + size + 1
        lines[path] = 0 if b"\0" in body[:8000] else body.count(b"\n") + (1 if body and not body.endswith(b"\n") else 0)
    copies = defaultdict(list)
    for path, blob in entries:
        copies[blob].append(path)

    pkg = json.loads(git("show", f"{commit}:package.json"))
    ran = set(re.findall(r"tests/[\w./-]+\.(?:test|e2e)\.mjs", pkg["scripts"]["test"] + " " + pkg["scripts"]["test:e2e"]))
    lots = {r["path"]: r["lot"] for r in csv.DictReader(open(E1 / "REVIEW_LOTS.csv", encoding="utf-8"))}
    review = {r["path"]: r for r in csv.DictReader(open(E1 / "REVIEW_INPUT.csv", encoding="utf-8"))}
    known = {p for p, _ in entries}
    missing = sorted(set(review) - known)
    if missing:
        raise SystemExit(f"REVIEW_INPUT.csv names files that are not in {commit[:7]}: {missing}")
    suite = next((r["tests"] for r in review.values() if r["path"] == "package.json"), "")

    rows = []
    for path, blob in entries:
        kind, exclusion = kind_of(path)
        mission = "E2/E3" if path.startswith("mobile/") else "E1"
        row = dict(path=path, blob="" if path in own else blob, lines=lines[path], kind=kind, platform=platform_of(path), mission=mission,
                   lot=lots.get(path, ""), identical_to=" ".join(p for p in copies[blob] if p != path)[:300], state="NON LU",
                   lines_read="", lines_read_count=0, reader="", invariants="", risks="", verdict="", tests="", sha="", exclusion="")
        if exclusion:
            row.update(state="EXCLU JUSTIFIÉ", exclusion=exclusion)
        r = review.get(path)
        if r:
            if r["state"] not in STATES:
                raise SystemExit(f"{path}: state {r['state']!r}")
            try:
                n = count_ranges(r["lines_read"], lines[path])
            except SystemExit as e:
                raise SystemExit(f"{path}: {e}")
            row.update(state=r["state"], lines_read=r["lines_read"], lines_read_count=n, reader=r["reader"], invariants=r["invariants"],
                       risks=r["risks"], verdict=r["verdict"], tests=r["tests"], sha=r["sha"], exclusion="")
        elif path in ran and not exclusion:
            row.update(state="TESTÉ", reader="suites automatiques", tests=suite, verdict="fichier de test exécuté ; non relu ligne à ligne")
        rows.append(row)

    def dump(selection):
        buf = io.StringIO()
        w = csv.DictWriter(buf, fieldnames=COLS, lineterminator="\n")
        w.writeheader()
        w.writerows(selection)
        return buf.getvalue()

    eligible = [r for r in rows if r["mission"] == "E1" and r["kind"] in ("code", "configuration", "test")]
    (ROOT / "SHARED_REVIEW.csv").write_text(dump(rows), encoding="utf-8")
    (E1 / "FILE_REVIEW.csv").write_text(dump(eligible), encoding="utf-8")

    def tally(selection):
        c = Counter(r["state"] for r in selection)
        return {"files": len(selection), "lines": sum(r["lines"] for r in selection),
                "lines_read": sum(r["lines_read_count"] for r in selection), **{s: c.get(s, 0) for s in STATES}}

    source = [r for r in eligible if r["kind"] != "test"]
    by_lot = defaultdict(list)
    for r in eligible:
        if r["lot"]:
            by_lot[r["lot"]].append(r)
    coverage = {
        "commit": commit,
        "tracked_files": len(rows),
        "outside_e1": {"mobile (E2/E3)": sum(1 for r in rows if r["mission"] != "E1"),
                       "excluded_with_reason": dict(Counter(r["kind"] for r in rows if r["mission"] == "E1" and r["state"] == "EXCLU JUSTIFIÉ"))},
        "e1_eligible": tally(eligible),
        "e1_eligible_source_only": tally(source),
        "e1_eligible_tests_only": tally([r for r in eligible if r["kind"] == "test"]),
        "by_platform": {p: tally([r for r in source if r["platform"] == p]) for p in sorted({r["platform"] for r in source})},
        "reading_lots": {lot: tally(sel) for lot, sel in sorted(by_lot.items())},
        "identical_copies": sum(1 for paths in copies.values() if len(paths) > 1),
        "target": "100 % des fichiers éligibles lus ; non atteinte",
    }
    (E1 / "COVERAGE.json").write_text(json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: coverage[k] for k in ("commit", "tracked_files", "e1_eligible", "e1_eligible_source_only")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
