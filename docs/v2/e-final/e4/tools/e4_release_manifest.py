import json, subprocess, sys, hashlib, os
repo, code_sha, out = sys.argv[1], sys.argv[2], sys.argv[3]
g = lambda *a: subprocess.run(["git", "-C", repo, *a], check=True, capture_output=True, text=True).stdout.strip()
def sha256(p):
    h = hashlib.sha256(open(p, "rb").read()).hexdigest(); return h
m = {
 "generated": "2026-12-09", "mission": "E4.1 (Claude Opus 5.5, session cloud)", "verdict": "NO GO production ; E4.1 TERMINÉ (09/12/2026) ; E4.2 non poursuivi séparément, corrections de Fable en E5",
 "candidate": {"branch": "integration/e4-candidate", "code_sha": g("rev-parse", code_sha), "code_tree": g("rev-parse", code_sha + "^{tree}"),
               "delivery": "GitHub Theo25460/TITAN_V0.5, branche integration/e4-candidate (PR #169, brouillon) ; commits postérieurs au code_sha : docs/ uniquement",
               "published": False, "merged_into_main": False, "main_sha_observed": g("rev-parse", "origin/main")},
 "lineage": {"D1": g("rev-parse", "adf01129"), "E1_code": g("rev-parse", "f28ba842"), "E1": g("rev-parse", "63cb8e4b"),
             "E2_fixes": g("rev-parse", "536d4091"), "E2_engine_sync": g("rev-parse", "694453e9"), "E2_tested_tree": "f5f9438b20a40b53e7cd42178fdc0f2eb2a6d891",
             "E2_private_candidate_not_in_repo": "2e01d77 (arbre identique à 694453e9 selon E2)", "C3": g("rev-parse", "4094de09"),
             "E3": g("rev-parse", "76345cca"), "E3_bundle_sha256": "887f44d92674a460000e7050184f394f7e3c58345ad2e2a6d76c358cc8f69f09",
             "E4_commits": g("log", "--format=%h %s", "76345cca.." + code_sha, "--first-parent").splitlines()},
 "builds": {"web_dist": "construit localement par pnpm build / test:e2e (non publié)",
            "android_aab": "NON CONSTRUIT sur ce SHA (pas de SDK Android) ; dernier AAB vérifié : E2 2e01d77, 68 095 523 octets, versionCode 1000",
            "ios": "NON CONSTRUIT (pas de macOS) ; pré-contrôle de configuration seulement"},
 "environments": {"production_supabase": "non modifié par E4.1", "netlify": "non modifié", "sql_bench": "PostgreSQL 16.15 jetable, schéma de production capturé le 05/10 + migrations",
                  "browser": "Chromium 158 (PW_CHROMIUM) et Chromium Playwright préinstallé"},
 "flags": {"note": "aucun drapeau ouvert ni modifié par E4.1 ; migrations proposées E3 non appliquées ; migrations E4 20261209140000 et 20261209180000 validées pour le candidat le 09/12 (18 h 08), dans supabase/proposed, non appliquées en production",
           "server_switches_default_off": ["APPLE_BILLING_ENABLED", "ADMOB_SSV_ENABLED"], "existing_production": "PLAY_BILLING_ENABLED=true (décision du 19/11, inchangée)"},
 "versions": {"node": g("-c", "core.pager=cat", "--version") and subprocess.run(["node", "--version"], capture_output=True, text=True).stdout.strip(),
              "android_app": "1.0.0 (1000) selon AAB E2"},
 "artifacts": {f: {"bytes": os.path.getsize(os.path.join(out, f)), "sha256": sha256(os.path.join(out, f))} for f in ["MANIFEST_FILES.csv", "CRITICAL_DIFFS_INDEX.json"]},
}
json.dump(m, open(os.path.join(out, "FINAL_RELEASE_MANIFEST.json"), "w"), ensure_ascii=False, indent=1)
print(m["candidate"])
