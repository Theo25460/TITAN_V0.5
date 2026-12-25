# Compare, mot à mot, le texte visible de pages entre deux versions : python3 mots-juridiques.py <version a> <version b> <page.html>…
import subprocess,re,sys,html,difflib
a,b=sys.argv[1:3]
def lire(r,p):
    t=subprocess.run(['git','show',f'{r}:{p}'],capture_output=True,text=True).stdout
    m=re.search(r'<main.*?</main>',t,re.S); t=m.group(0) if m else t
    t=html.unescape(re.sub(r'<[^>]+>',' ',t)).replace('\u00ad','').replace('\u00a0',' ').replace('\u202f',' ')
    return re.sub(r'\s+',' ',t).split(' ')
for p in sys.argv[3:]:
    x,y=lire(a,p),lire(b,p); s=difflib.SequenceMatcher(None,x,y,autojunk=False); n=0
    for o,i,j,k,l in s.get_opcodes():
        if o!='equal': n+=1; print(f"{p}: « {' '.join(x[max(0,i-4):j+3])} » → « {' '.join(y[max(0,k-4):l+3])} »"[:420])
    print(p,n,'écart(s)')
