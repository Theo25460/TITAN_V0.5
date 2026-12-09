"""E5 — manifeste (repris d'E4.1, E4.2 RO-E42-05 : LF) des fichiers suivis et index machine-lisible des diffs critiques (exécuté hors dépôt, Python standard)."""
import csv, json, subprocess, sys, hashlib, os
repo, out = sys.argv[1], sys.argv[2]
def git(*a): return subprocess.run(["git", "-C", repo, *a], check=True, capture_output=True).stdout
head = git("rev-parse", "HEAD").decode().strip()
tree = git("rev-parse", "HEAD^{tree}").decode().strip()
rows = []
for rec in git("ls-tree", "-r", "-z", "--full-tree", "HEAD").split(b"\0"):
    if not rec: continue
    meta, path = rec.split(b"\t", 1)
    mode, typ, blob = meta.decode().split()
    p = path.decode()
    data = git("cat-file", "blob", blob) if typ == "blob" else b""
    binary = b"\0" in data[:8000]
    lines = 0 if binary else data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)
    rows.append({"path": p, "mode": mode, "blob": blob, "bytes": len(data), "lines": lines, "binary": int(binary)})
with open(os.path.join(out, "MANIFEST_FILES.csv"), "w", newline="") as f:
    # E4.2 (RO-E42-05): LF like the blob Git stores (.gitattributes), so the sha256 kept in FINAL_RELEASE_MANIFEST.json can be checked.
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\n"); w.writeheader(); w.writerows(rows)
CRIT = ("supabase/", "sql/", "functions/", "netlify/", "mobile/src/data/", "mobile/src/billing", "mobile/src/ads", "mobile/src/screens/auth",
        "mobile/plugins/", "mobile/modules/", "mobile/config/", "mobile/app.config.ts", "js/core/", "mobile/src/core/", "tools/db/", ".github/workflows/", "mobile/ios", "mobile/src/lib/storage")
def changed(a, b):
    return [l.split("\t") for l in git("diff", "--name-status", "--no-renames", a, b).decode().splitlines()]
segments = {"E4.1 final (PR 169) → E5": ("0b2c468", "HEAD"), "Fable E4.2 (bd48661d → 27e39fe)": ("bd48661d", "27e39feb"), "E5 seul (fusion Fable fee6ca5 → HEAD)": ("fee6ca5", "HEAD")}
index = {"sha": head, "tree": tree, "segments": {}}
for name, (a, b) in segments.items():
    files = changed(a, b)
    crit = [{"status": s, "path": p} for s, p in files if p.startswith(CRIT) and not p.startswith("docs/")]
    index["segments"][name] = {"from": git("rev-parse", a).decode().strip(), "to": git("rev-parse", b).decode().strip(),
                               "files_changed": len(files), "critical_files": crit}
json.dump(index, open(os.path.join(out, "CRITICAL_DIFFS_INDEX.json"), "w"), ensure_ascii=False, indent=1)
print(head, tree, len(rows), {k: (v["files_changed"], len(v["critical_files"])) for k, v in index["segments"].items()})
