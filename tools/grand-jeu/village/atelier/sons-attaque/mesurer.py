"""Mesure les sons livrés, tels qu'un lecteur les décode. python3 mesurer.py dossier [--tout]"""
import sys, json
from outils import *
D = sys.argv[1]; f = json.load(open(D + "/fiches.json")); pb = []; T = {}
def decode(n, ch): 
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{D}/{n}.mp3", "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout; return np.frombuffer(r, "<f4").astype(float).reshape(-1, ch)
def empreinte(x):
    b = [sosfilt(butter(2, (a, a * 1.7), "band", fs=SR, output="sos"), x) for a in (90, 153, 260, 442, 751, 1277, 2171, 3690)]; v = np.array([[np.sqrt((c[i:i + 1600] ** 2).mean()) for c in b] for i in range(0, max(1601, min(len(x), 24000)) - 1600, 1600)]); return np.log10(v + 1e-4)
for n, k in f.items():
    st = k["famille"] == "ambiance"; x = decode(n, 2 if st else 1)
    if st:
        a, b = int(k["debut"] * SR), int(k["fin"] * SR); L = b - a; e = np.abs(x[a - 3000:a + 3000] - x[b - 3000:b + 3000]).max(); bou = np.r_[x[a:b], x[a:b]]; m = [20 * np.log10(np.sqrt((bou[i:i + 16000] ** 2).mean())) for i in range(0, 2 * L - 16000, 16000)]; q = L // 16000; saut = [abs(m[i + 1] - m[i]) for i in range(len(m) - 1)]
        print(f"{n} : {L / SR:.2f} s, crête {np.abs(x).max():.2f}, volume {np.mean(m):.1f} dB ({min(m):.1f} à {max(m):.1f}), écart des deux bords {e:.4f}, saut à la reprise {max(saut[q - 1:q + 1]):.1f} dB, plus grand saut ailleurs {max(saut[:q - 2]):.1f} dB"); continue
    x = x[:, 0]; en = enveloppe(x, 4); s = np.where(np.abs(x) > .02)[0]; deb = s[0] / SR * 1000; att = (np.where(en > en.max() * .5)[0][0] - s[0]) / SR * 1000; X = np.abs(np.fft.rfft(x)) ** 2; fr = np.fft.rfftfreq(len(x), 1 / SR); tel = X[fr > 250].sum() / X.sum(); cen = (X * fr).sum() / X.sum(); vol = force(x); pk = np.abs(x).max()
    T.setdefault((k["famille"], k["proposition"]), []).append((n, empreinte(x)))
    if deb > 12: pb.append(f"{n} silence au début {deb:.0f} ms")
    if pk > .95: pb.append(f"{n} crête {pk:.2f}")
    if vol < -20: pb.append(f"{n} faible {vol:.1f} dB")
    if "--tout" in sys.argv: print(f"{n:16s} {len(x) / SR:.2f} s  début {deb:3.0f} ms  attaque {att:4.0f} ms  crête {pk:.2f}  volume {vol:5.1f}  au-dessus de 250 Hz {tel * 100:3.0f} %  centre {cen:5.0f} Hz")
for q, v in T.items():
    d = []
    for i in range(len(v)):
        for j in range(i): m = min(len(v[i][1]), len(v[j][1])); d.append((np.abs(v[i][1][:m] - v[j][1][:m]).mean() * 20, v[j][0], v[i][0]))
    print("écart entre variantes", q, "le plus petit : %.1f dB (%s, %s)" % min(d))
print("À revoir :", pb or "rien")
