"""各マップのラウンドログ（攻撃側・勝者・キル順・設置/解除・装備）を取得して logs_cache/{gid}.json に保存する。"""
import json, os, re, sys, time, threading
from concurrent.futures import ThreadPoolExecutor
import requests
from bs4 import BeautifulSoup

SRC = sys.argv[1] if len(sys.argv) > 1 else "vct_data.json"
CACHE = "logs_cache"; os.makedirs(CACHE, exist_ok=True)
H = {'User-Agent': 'Mozilla/5.0'}
RIFLES = {"Vandal", "Phantom", "Operator", "Guardian", "Bulldog", "Odin", "Ares", "Outlaw", "Marshal"}
_lock = threading.Lock(); _last = [0.0]

def get(url, tries=3):
    for i in range(tries):
        with _lock:
            w = _last[0] + 0.45 - time.time()
            if w > 0: time.sleep(w)
            _last[0] = time.time()
        try:
            r = requests.get(url, headers=H, timeout=40)
            if r.status_code == 200: return r.text
            if r.status_code == 404: return None
        except Exception: pass
        time.sleep(3 * (i + 1))
    return None

def secs(t):
    m = re.match(r'(\d+):(\d+)', t or "")
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None

def money(s):
    s = re.sub(r'[^\d]', '', s or "")
    return int(s) if s else 0

def parse(mid, gid, name2pid):
    path = os.path.join(CACHE, f"{gid}.json")
    if os.path.exists(path): return True
    html = get(f"https://www.vlr.gg/{mid}/?game={gid}&tab=logs")
    if html is None: return False
    s = BeautifulSoup(html, 'html.parser')
    g = next((x for x in s.select('.vm-stats-game') if x.get('data-game-id') == gid), None)
    rounds = []
    for r in (g.select('.lg-round') if g else []):
        mp = r.select_one('.lg-map')
        band = r.select_one('.lg-band')
        if not mp or not band: continue
        try: d = json.loads(mp['data-map'])
        except Exception: continue
        win = 0 if 'mod-win-1' in band['class'] else 1 if 'mod-win-2' in band['class'] else None
        if win is None: continue
        pl = d.get("players", {})
        def pid_of(eid, name=None):
            nm = name or (pl.get(str(eid)) or [None, None, None])[2]
            return name2pid.get((nm or "").lower(), nm)
        kills, plant, defuse = [], None, None
        for e in d.get("events", []):
            ts = secs(e.get("t"))
            if e.get("type") == "kill":
                kills.append([ts, e.get("team", 0) - 1, pid_of(e.get("by")), pid_of(e.get("vid"), e.get("victim"))])
            elif e.get("type") == "plant": plant = [ts, None]
            elif e.get("type") == "defuse": defuse = ts
        for row in r.select('.lg-row.mod-spike'):
            t = row.get_text(' | ', strip=True)
            m = re.search(r'planted \| ([ABC])', t)
            if m and plant: plant[1] = m.group(1)
        buy = []
        for side in r.select('.lg-mir-team')[:2]:
            rif = spent = heavy = 0
            for row in side.select('.lg-mir-row'):
                gun = row.select_one('.lg-kit-gun')
                if gun and gun.get('title') in RIFLES: rif += 1
                sp = row.select_one('.lg-kit-spent'); spent += money(sp.get_text() if sp else "")
                ar = row.select_one('.lg-kit-shield')
                if ar and 'Heavy' in (ar.get('title') or ''): heavy += 1
            buy.append([rif, spent, heavy])
        atk = d.get("atk", 1) - 1   # 左 = チーム1, 右 = チーム2（攻守に関係なく固定）
        rounds.append([int(r.get('data-round', 0)), atk, win, kills, plant, defuse, buy])
    json.dump(rounds, open(path, 'w'), ensure_ascii=False)
    return True

if __name__ == "__main__":
    src = json.load(open(SRC))
    jobs = []
    for mid, m in src["matches"].items():
        if not m: continue
        for mp in m["maps"]:
            name2pid = {p["n"].lower(): p["pid"] for p in mp["pl"]}
            jobs.append((mid, mp["gid"], name2pid))
    print("maps:", len(jobs), flush=True)
    t0 = time.time(); done = [0]
    def work(j):
        try: parse(*j)
        except Exception as e: print("ERR", j[1], e, flush=True)
        done[0] += 1
        if done[0] % 100 == 0: print(f"{done[0]}/{len(jobs)} {time.time()-t0:.0f}s", flush=True)
    with ThreadPoolExecutor(3) as ex: list(ex.map(work, jobs))
    print("done", f"{time.time()-t0:.0f}s", flush=True)
