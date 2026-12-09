import csv
before={r['id']:r for r in csv.DictReader(open('/tmp/reg-before.csv'))}
after=list(csv.DictReader(open('/tmp/reg-after.csv')))
dec_f=['id','owner_mission','state','decision','action','evidence','fix_sha','command_result','blocking_reason','links']
row_f=list(csv.DictReader(open('registry-sources/E3-rows.csv')).fieldnames)
def owner(r): return 'E4' if r['state']=='EN COURS' else ('PROPRIETAIRE' if r['state']=='BLOCAGE EXTERNE RÉEL' else (r['owner_mission'] or 'E4'))
def action(r):
    if r['state']=='BLOCAGE EXTERNE RÉEL' and not r['action'].strip():
        br=r['blocking_reason']
        return ("Exécuter la fiche correspondante de docs/v2/e-final/e4/OWNER_CHECKLIST.md sur le build de recette du SHA candidat et noter le résultat." if 'ppareil' in br
                else "Décider par écrit (porter ou accepter et annoncer la limite) ; voir OWNER_CHECKLIST.md § 5." if 'Décision' in br
                else "Suivre docs/v2/e-final/e4/EMAIL_AUTH_FINAL.md et OWNER_CHECKLIST.md.")
    return r['action']
decs=[];new=[]
for r in after:
    b=before.get(r['id'])
    if b is not None and not any(r[k]!=b[k] for k in ('state','evidence','fix_sha','blocking_reason','action')): continue
    if b is None: new.append({k:r.get(k,'') for k in row_f} | {'state_in_source':r['state'],'evidence_in_source':r['evidence']})
    decs.append({'id':r['id'],'owner_mission':owner(r),'state':r['state'],
      'decision':'E4.1 (09/12/2026) : '+('décision prise après lecture de l’obligation et du code du candidat.' if b is not None else 'constat repris ou ouvert par E4.1.'),
      'action':action(r),'evidence':r['evidence'],'fix_sha':r['fix_sha'],'command_result':r['command_result'],'blocking_reason':r['blocking_reason'],'links':r['linked_ids']})
w=csv.DictWriter(open('registry-sources/E4-decisions.csv','w',newline=''),fieldnames=dec_f); w.writeheader(); w.writerows(decs)
w=csv.DictWriter(open('registry-sources/E4-rows.csv','w',newline=''),fieldnames=row_f); w.writeheader(); w.writerows(new)
print(len(decs),len(new))
