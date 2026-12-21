"""各試合のBAN/PICK記録とチーム略称を取得して veto_cache.json に保存する。"""
import json, re, time, threading, os
from concurrent.futures import ThreadPoolExecutor
import requests
from bs4 import BeautifulSoup
src = json.load(open("vct_data.json"))
OUT = "veto_cache.json"
done = json.load(open(OUT)) if os.path.exists(OUT) else {}
lock = threading.Lock(); last = [0.0]
def get(url):
    for i in range(3):
        with lock:
            w = last[0] + 0.45 - time.time()
            if w > 0: time.sleep(w)
            last[0] = time.time()
        try:
            r = requests.get(url, headers={'User-Agent': 'Mozilla/5.0'}, timeout=40)
            if r.status_code == 200: return r.text
        except Exception: pass
        time.sleep(3)
    return None
def work(mid):
    if mid in done: return
    h = get(f"https://www.vlr.gg/{mid}/")
    if not h: return
    s = BeautifulSoup(h, 'html.parser')
    note = " ".join(el.get_text(' ', strip=True) for el in s.select('.match-header-note'))
    tags = []
    g = next((x for x in s.select('.vm-stats-game') if x.get('data-game-id') not in (None, 'all')), None)
    if g:
        for tb in g.select('.ovw-table')[:2]:
            t = tb.select_one('.ovw-player-tag')
            tags.append(t.get_text(strip=True) if t else "")
    done[mid] = {"note": note, "tags": tags}
mids = [k for k, v in src["matches"].items() if v]
print("matches", len(mids), flush=True)
with ThreadPoolExecutor(3) as ex:
    for i, _ in enumerate(ex.map(work, mids)):
        if i % 100 == 0: print(i, flush=True); json.dump(done, open(OUT, "w"))
json.dump(done, open(OUT, "w")); print("done", len(done), flush=True)
