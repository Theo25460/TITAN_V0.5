#!/usr/bin/env python3
"""TITAN — E final: cumulative register of open items (docs/v2/e-final/RESIDUAL_CLOSURE.csv).

Deterministic merge, standard library only:

    python3 docs/v2/e-final/tools/build_registry.py          write the register, its summary and the owner annex
    python3 docs/v2/e-final/tools/build_registry.py --check  fail if the files on disk differ from what the sources give

Inputs (docs/v2/e-final/registry-sources/):
  R1-v15-v17.csv, R2-v18-v19-a.csv, R3-b-m-c-d.csv, R4-repo-reports.csv
      what every earlier report leaves open, one verifiable obligation per row, as the source states it
      (tabs of the tracking document read on 08/12/2026, reports of the repository at 6f89f71)
  E1-rows.csv        rows opened by mission E1 itself (same for E2-rows.csv, E3-rows.csv, E4-rows.csv when they exist)
  E1-decisions.csv   what mission E1 decided for a row and the proof (one line per id; same for E2, E3, E4 — a later mission
                     that decides a row again has the last word)

A row no mission has reconciled keeps a default state that says so: it is never counted as closed.
"""
import csv
import io
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = ROOT / "registry-sources"
EXTRACTS = ["R1-v15-v17.csv", "R2-v18-v19-a.csv", "R3-b-m-c-d.csv", "R4-repo-reports.csv"]

STATES = ["CORRIGÉ ET RETESTÉ", "DÉJÀ RÉSOLU SUR LE CANDIDAT", "NON APPLICABLE", "BLOCAGE EXTERNE RÉEL", "EN COURS"]
CLOSED = set(STATES[:3])
OWNERS = ["E1", "E2", "E3", "E4", "PROPRIETAIRE"]
MISSIONS = ["E1", "E2", "E3", "E4"]
SEVERITIES = ["P0", "P1", "P2", "P3", "info"]

COLUMNS = [
    "id", "source_tab", "source_ref", "platform", "severity", "type", "obligation", "dependencies",
    "decision", "action", "owner_mission", "state", "evidence", "fix_sha", "command_result", "blocking_reason",
    "reconciled_by", "state_in_source", "evidence_in_source", "linked_ids", "same_wording_as", "notes",
]

DEFAULTS = {
    "E1": ("EN COURS", "Non rapproché du code par E1 (quota de session) : reste à la charge de la reprise E1.",
           "Reprendre selon docs/v2/e-final/e1/CHECKPOINT.md."),
    "E2": ("EN COURS", "Transmis à E2 (Android) : non rapproché par E1.", "À rapprocher du candidat pendant E2."),
    "E3": ("EN COURS", "Transmis à E3 (iOS) : non rapproché par E1.", "À rapprocher du candidat pendant E3."),
    "E4": ("EN COURS", "Transmis à E4 (validation croisée, essais humains) : non rapproché par E1.",
           "À rapprocher du candidat pendant E4."),
    "PROPRIETAIRE": ("BLOCAGE EXTERNE RÉEL",
                     "Action réservée au propriétaire d'après la source ; E1 ne l'a pas revérifiée.", ""),
}

ID_RE = re.compile(r"\b(?:REPO-)?[A-Z][A-Z0-9]{1,6}-(?:[A-Z0-9]+-)?\d{1,3}\b")
WORD_RE = re.compile(r"[a-zà-ÿ0-9_./-]{4,}")


def read(name):
    with open(SRC / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def tokens(text):
    return frozenset(WORD_RE.findall(text.lower()))


def build():
    rows = []
    for name in EXTRACTS:
        for r in read(name):
            r["_extract"] = name
            rows.append(r)
    for mission in MISSIONS:
        name = f"{mission}-rows.csv"
        if (SRC / name).exists():
            for r in read(name):
                r["_extract"] = name
                rows.append(r)

    ids = [r["id"] for r in rows]
    dup = [i for i, n in Counter(ids).items() if n > 1]
    if dup:
        raise SystemExit(f"duplicate ids: {dup}")
    known = set(ids)

    # One decision file per mission, read in mission order: a later mission that takes a row over has the last word on it.
    decisions = {}
    for mission in MISSIONS:
        name = f"{mission}-decisions.csv"
        if (SRC / name).exists():
            for d in read(name):
                decisions[d["id"]] = dict(d, _mission=mission)
    unknown = sorted(set(decisions) - known)
    if unknown:
        raise SystemExit(f"decisions for unknown ids: {unknown}")

    # Links a source states itself (an id quoted in the dependencies, the proof or the notes), kept both ways.
    links = defaultdict(set)
    for r in rows:
        text = " ".join(r.get(k, "") for k in ("dependencies", "evidence_in_source", "notes", "state_in_source"))
        for other in ID_RE.findall(text):
            if other in known and other != r["id"]:
                links[r["id"]].add(other)
                links[other].add(r["id"])
    for d in decisions.values():
        for other in ID_RE.findall(d.get("links", "")):
            if other in known and other != d["id"]:
                links[d["id"]].add(other)
                links[other].add(d["id"])

    # Same obligation said twice (a tab and the report it summarises): a hint for the reader, never a merge.
    toks = {r["id"]: tokens(r["obligation"]) for r in rows}
    alike = defaultdict(set)
    by_word = defaultdict(list)
    for i, t in toks.items():
        for w in t:
            by_word[w].append(i)
    seen = set()
    for i, t in toks.items():
        if len(t) < 6:
            continue
        cand = Counter()
        for w in t:
            for j in by_word[w]:
                if j != i:
                    cand[j] += 1
        for j, shared in cand.items():
            if (j, i) in seen:
                continue
            seen.add((i, j))
            union = len(t | toks[j])
            if union and shared / union >= 0.6:
                alike[i].add(j)
                alike[j].add(i)

    out = []
    for r in rows:
        owner = r["owner_mission"]
        if owner not in OWNERS:
            raise SystemExit(f"{r['id']}: owner {owner!r}")
        if r["severity"] not in SEVERITIES:
            raise SystemExit(f"{r['id']}: severity {r['severity']!r}")
        d = decisions.get(r["id"])
        if d:
            owner = d["owner_mission"] or owner
            state = d["state"]
            row = dict(decision=d["decision"], action=d["action"], evidence=d["evidence"], fix_sha=d["fix_sha"],
                       command_result=d["command_result"], blocking_reason=d["blocking_reason"], reconciled_by=d["_mission"])
        else:
            state, decision, action = DEFAULTS[owner]
            row = dict(decision=decision, action=action or r["obligation"], evidence="", fix_sha="", command_result="",
                       blocking_reason=r["dependencies"] if owner == "PROPRIETAIRE" else "", reconciled_by="")
        if state not in STATES:
            raise SystemExit(f"{r['id']}: state {state!r}")
        if state in CLOSED and not row["evidence"]:
            raise SystemExit(f"{r['id']}: a closed row needs its proof")
        if state == "BLOCAGE EXTERNE RÉEL" and not (row["action"] and (row["blocking_reason"] or row["decision"])):
            raise SystemExit(f"{r['id']}: an external block names the owner's action and why")
        out.append({
            "id": r["id"], "source_tab": r["source_tab"], "source_ref": r["source_ref"], "platform": r["platform"],
            "severity": r["severity"], "type": r["type"], "obligation": r["obligation"],
            "dependencies": r["dependencies"], **row, "owner_mission": owner, "state": state,
            "state_in_source": r["state_in_source"], "evidence_in_source": r["evidence_in_source"],
            "linked_ids": " ".join(sorted(links[r["id"]])), "same_wording_as": " ".join(sorted(alike[r["id"]])),
            "notes": r["notes"],
        })
    return out


def as_csv(rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    return buf.getvalue()


def summary(rows):
    by_state = Counter(r["state"] for r in rows)
    table = defaultdict(Counter)
    for r in rows:
        table[r["owner_mission"]][r["state"]] += 1
    open_sev = Counter(r["severity"] for r in rows if r["state"] not in CLOSED)
    return {
        "rows": len(rows),
        "reconciled_by_e1": sum(1 for r in rows if r["reconciled_by"] == "E1"),
        "reconciled_by": {m: sum(1 for r in rows if r["reconciled_by"] == m) for m in MISSIONS},
        "by_state": {s: by_state.get(s, 0) for s in STATES},
        "by_owner_and_state": {o: {s: table[o].get(s, 0) for s in STATES} for o in OWNERS},
        "open_by_severity": {s: open_sev.get(s, 0) for s in SEVERITIES},
        "closed_ids": sorted(r["id"] for r in rows if r["state"] in CLOSED),
    }


def cell(text):
    return text.replace("|", "/").replace("\n", " ").strip()


def owner_annex(rows):
    mine = [r for r in rows if r["owner_mission"] == "PROPRIETAIRE" and r["state"] not in CLOSED]
    rank = {s: i for i, s in enumerate(SEVERITIES)}
    lines = [
        "# Annexe — toutes les lignes du registre attribuées au propriétaire",
        "",
        "Fichier produit par `docs/v2/e-final/tools/build_registry.py` à partir de `RESIDUAL_CLOSURE.csv` : ne pas le",
        "modifier à la main. La liste courte et ordonnée est dans `OWNER_ACTIONS.md`. Sauf mention « E1 » dans la",
        "dernière colonne, la ligne reprend ce que dit le rapport d'origine : E1 ne l'a pas revérifiée.",
        "",
        f"{len(mine)} lignes ouvertes.",
    ]
    groups = defaultdict(list)
    for r in mine:
        groups[r["type"]].append(r)
    for kind in sorted(groups, key=lambda k: (-len(groups[k]), k)):
        lines += ["", f"## {kind} ({len(groups[kind])})", "", "| ID | Gravité | Plateforme | Ce qui doit être vrai | Prérequis | Vu par |",
                  "|---|---|---|---|---|---|"]
        for r in sorted(groups[kind], key=lambda r: (rank[r["severity"]], r["id"])):
            lines.append(f"| {r['id']} | {r['severity']} | {r['platform']} | {cell(r['obligation'])} | "
                         f"{cell(r['blocking_reason'] or r['dependencies'])} | {r['reconciled_by']} |")
    return "\n".join(lines) + "\n"


def main():
    rows = build()
    files = {
        ROOT / "RESIDUAL_CLOSURE.csv": as_csv(rows),
        ROOT / "RESIDUAL_SUMMARY.json": json.dumps(summary(rows), ensure_ascii=False, indent=2) + "\n",
        ROOT / "OWNER_ACTIONS_ANNEXE.md": owner_annex(rows),
    }
    if "--check" in sys.argv:
        stale = [str(p.relative_to(ROOT)) for p, text in files.items()
                 if not p.exists() or p.read_text(encoding="utf-8") != text]
        if stale:
            raise SystemExit(f"stale: {stale} (run build_registry.py)")
        print(f"register up to date: {len(rows)} rows")
        return
    for p, text in files.items():
        p.write_text(text, encoding="utf-8")
    s = summary(rows)
    print(json.dumps({k: s[k] for k in ("rows", "reconciled_by_e1", "by_state", "open_by_severity")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
