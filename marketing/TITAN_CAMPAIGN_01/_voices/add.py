import json, sys, os, subprocess
# usage: add.py key voice_name url 'word:start:end|word:start:end...' prompt
m = json.load(open('manifest.json')) if os.path.exists('manifest.json') else {}
key, voice, url, words, prompt = sys.argv[1:6]
w = [dict(text=a, start=float(b), end=float(c)) for a, b, c in (x.rsplit(':', 2) for x in words.split('|')) if not a.startswith('[') and not a.endswith(']')]
dst = f'raw/{key}.mp3'
r = subprocess.run(['curl', '-s', '-m', '60', '-o', dst, '-w', '%{http_code}', url], capture_output=True, text=True)
dur = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout.strip()
m[key] = dict(voice=voice, prompt=prompt, file=dst, duration=float(dur or 0), words=w)
json.dump(m, open('manifest.json', 'w'), ensure_ascii=False, indent=1)
print(key, r.stdout, dur)
