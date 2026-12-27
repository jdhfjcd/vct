"""VCT予想サイト用データ取得: 各チームの直近2年以内のシリーズN試合を vlr.gg から取得して1つのJSONにまとめる。
使い方: python3 scrape_vct.py [出力先JSON] [シリーズ数]
"""
import requests, json, time, re, sys, os, datetime, threading
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup

OUT = sys.argv[1] if len(sys.argv) > 1 else "vct_data.json"
N_SERIES = int(sys.argv[2]) if len(sys.argv) > 2 else 30
YEARS = 2
CACHE = "match_cache"          # 試合ごとの解析結果（再実行時は再取得しない）
os.makedirs(CACHE, exist_ok=True)
H = {'User-Agent': 'Mozilla/5.0'}
TODAY = datetime.date.today()
SINCE = TODAY.replace(year=TODAY.year - YEARS)

# VCT 2027 のパートナー32チーム + 引き続き活動中のチーム
TEAM_DB = {
    # Pacific
    "Paper Rex": ("624", "paper-rex"), "Gen.G": ("17", "gen-g"), "T1": ("14", "t1"),
    "ZETA DIVISION": ("5448", "zeta-division"), "Rex Regum Qeon": ("878", "rex-regum-qeon"),
    "Crazy Raccoon": ("277", "crazy-raccoon"), "FULL SENSE": ("4050", "full-sense"),
    "GAM Esports": ("23700", "gam-esports"),
    "KIWOOM DRX": ("8185", "kiwoom-drx"), "DetonatioN FocusMe": ("278", "detonation-focusme"),
    # EMEA
    "Fnatic": ("2593", "fnatic"), "Team Heretics": ("1001", "team-heretics"),
    "Team Liquid": ("474", "team-liquid"), "FUT Esports": ("1184", "fut-esports"),
    "Karmine Corp": ("8877", "karmine-corp"), "Team Vitality": ("2059", "team-vitality"),
    "BBL Esports": ("397", "bbl-esports"), "Gentle Mates": ("12694", "gentle-mates"),
    "GIANTX": ("14419", "giantx"),
    # Americas
    "Sentinels": ("2", "sentinels"), "Leviatán": ("2359", "leviat-n"),
    "LOUD": ("6961", "loud"), "G2 Esports": ("11058", "g2-esports"),
    "NRG": ("1034", "nrg"), "KRÜ Esports": ("2355", "kr-esports"),
    "100 Thieves": ("120", "100-thieves"), "MIBR": ("7386", "mibr"),
    "Cloud9": ("188", "cloud9"),
    # China
    "EDward Gaming": ("1120", "edward-gaming"), "Trace Esports": ("12685", "trace-esports"),
    "Bilibili Gaming": ("12010", "bilibili-gaming"), "Tyloo": ("731", "tyloo"),
    "All Gamers": ("1119", "all-gamers"), "JD Gaming": ("13576", "jd-gaming"),
    "Weibo Gaming": ("1224", "weibo-gaming"), "Xi Lai Gaming": ("13581", "xi-lai-gaming"),
    "FunPlus Phoenix": ("11328", "funplus-phoenix"),
    "Dragon Ranger Gaming": ("11981", "dragon-ranger-gaming"),
    "Nova Esports": ("12064", "nova-esports"),
}
ID2TEAM = {v[0]: k for k, v in TEAM_DB.items()}

_lock = threading.Lock()
_last = [0.0]
def get(url, tries=3):
    for i in range(tries):
        with _lock:  # 全体で 0.45 秒に1回まで
            wait = _last[0] + 0.45 - time.time()
            if wait > 0: time.sleep(wait)
            _last[0] = time.time()
        try:
            r = requests.get(url, headers=H, timeout=40)
            if r.status_code == 200:
                return BeautifulSoup(r.text, 'html.parser')
            if r.status_code == 404:
                return None
        except Exception:
            pass
        time.sleep(3 * (i + 1))
    return None

def num(s, f=float):
    s = (s or '').strip().replace('%', '').replace('+', '')
    try: return f(s)
    except ValueError: return None

def first_int(el):
    if el is None: return 0
    m = re.search(r'\d+', el.get_text(" ", strip=True))
    return int(m.group()) if m else 0

# ---------- チーム情報 ----------
def roster(tid, slug):
    s = get(f"https://www.vlr.gg/team/{tid}/{slug}")
    out = []
    if not s: return out
    for it in s.select('.team-roster-item'):
        a = it.find('a', href=re.compile(r'^/player/'))
        if not a: continue
        txt = it.get_text(" | ", strip=True).lower()
        if any(w in txt for w in ['coach', 'manager', 'analyst', 'staff', 'performance']):
            continue
        m = re.match(r'/player/(\d+)/', a['href'])
        name = (it.select_one('.team-roster-item-name-alias') or a).get_text(" ", strip=True).split('|')[0].strip()
        out.append({"pid": m.group(1), "name": name})
    return out

def match_list(tid, slug, n, kind="team"):
    res = []
    for page in range(1, 6):
        s = get(f"https://www.vlr.gg/{kind}/matches/{tid}/{slug}/?page={page}")
        if not s: break
        cards = s.select('a.wf-card.m-item')
        if not cards: break
        for c in cards:
            txt = c.get_text(" | ", strip=True)
            d = re.search(r'(\d{4})/(\d{2})/(\d{2})', txt)
            if not d: continue
            date = datetime.date(*map(int, d.groups()))
            if date < SINCE: return res
            sc = c.select_one('.m-item-result')
            if not sc or not re.search(r'\d+\s*:\s*\d+', sc.get_text(" ", strip=True)): continue
            mid = re.match(r'/(\d+)/', c['href'])
            if mid: res.append({"id": mid.group(1), "href": c['href'], "date": date.isoformat()})
            if len(res) >= n: return res
    return res

# ---------- 試合解析 ----------
def parse_match(mid, href):
    path = os.path.join(CACHE, f"{mid}.json")
    if os.path.exists(path):
        return json.load(open(path))
    ov = get("https://www.vlr.gg" + href)
    if not ov: return None
    pf = get("https://www.vlr.gg" + href.rstrip('/') + "/?game=all&tab=performance")
    head = ov.select('.match-header-link')
    tids = []
    for a in head[:2]:
        m = re.search(r'/team/(\d+)/', a.get('href', ''))
        tids.append(m.group(1) if m else None)
    tnames = [x.get_text(" ", strip=True) for x in ov.select('.match-header-link-name .wf-title-med')][:2]
    dt = ov.select_one('.match-header-date [data-utc-ts]')
    date = dt['data-utc-ts'][:10] if dt and dt.get('data-utc-ts') else None
    ev = ov.select_one('.match-header-event div > div')
    event = ev.get_text(" ", strip=True) if ev else ""
    pf_games = {g.get('data-game-id'): g for g in (pf.select('.vm-stats-game') if pf else [])}
    maps = []
    for g in ov.select('.vm-stats-game'):
        gid = g.get('data-game-id')
        if not gid or gid == 'all': continue
        hd = g.select_one('.vm-stats-game-header')
        if not hd: continue
        mp = hd.select_one('.map')
        mname = mp.get_text(" ", strip=True).split()[0] if mp else "?"
        tms = hd.select('.team')
        if len(tms) < 2: continue
        side = []
        for t in tms[:2]:
            sc = t.select_one('.score')
            side.append({"s": num(sc.get_text(strip=True), int) if sc else None,
                         "t": sum(num(x.get_text(strip=True), int) or 0 for x in t.select('.mod-t')),
                         "ct": sum(num(x.get_text(strip=True), int) or 0 for x in t.select('.mod-ct')),
                         "ot": sum(num(x.get_text(strip=True), int) or 0 for x in t.select('.mod-ot'))})
        if side[0]["s"] is None or side[1]["s"] is None or side[0]["s"] + side[1]["s"] == 0: continue
        # 選手（overview）: ovw-table が2つ（左=チーム1, 右=チーム2）
        players = []
        tables = g.select('.ovw-table')
        for ti, tb in enumerate(tables[:2]):
            for row in tb.select('.ovw-row'):
                a = row.select_one('.ovw-player a[href^="/player/"]')
                if not a: continue
                pid = re.match(r'/player/(\d+)/', a['href']).group(1)
                nm = row.select_one('.ovw-player-name').get_text(strip=True)
                ag = row.select_one('.mod-agents img')
                def col(c, cls='mod-both'):
                    cell = row.select_one(f'[data-col="{c}"] .{cls}')
                    return num(cell.get_text(strip=True)) if cell else None
                players.append({"pid": pid, "n": nm, "tm": ti, "ag": (ag.get('title') if ag else ""),
                                "r": col('rating2'), "acs": col('acs'), "k": col('kills'), "d": col('deaths'),
                                "a": col('assists'), "kast": col('kast'), "adr": col('adr'),
                                "fk": col('fb'), "fd": col('fd')})
        if len(tables) < 2 and players:
            # 予備: 1つの表の場合は前半5人をチーム1とみなす
            for i, p in enumerate(players): p["tm"] = 0 if i < 5 else 1
        # パフォーマンス: 対面キル・FK と クラッチ
        name2pid = {p["n"].lower(): p["pid"] for p in players}
        h2h, fk2h, cl = [], [], {}
        pg = pf_games.get(gid)
        if pg:
            for tb in pg.find_all('table'):
                cls = tb.get('class') or []
                if 'mod-matrix' in cls and ('mod-normal' in cls or 'mod-fkfd' in cls):
                    rows = tb.find_all('tr')
                    def nm_of(td):
                        d = td.select_one('.team > div')
                        if not d: return None
                        tag = d.select_one('.team-tag')
                        t = d.get_text(" ", strip=True)
                        if tag: t = t.replace(tag.get_text(" ", strip=True), '').strip()
                        return name2pid.get(t.lower())
                    cols = [nm_of(td) for td in rows[0].find_all('td')[1:]]
                    for r in rows[1:]:
                        tds = r.find_all('td')
                        rp = nm_of(tds[0])
                        for ci, td in enumerate(tds[1:]):
                            sq = td.select('.stats-sq')
                            if rp and ci < len(cols) and cols[ci] and len(sq) >= 2:
                                rec = [rp, cols[ci], first_int(sq[0]), first_int(sq[1])]
                                (h2h if 'mod-normal' in cls else fk2h).append(rec)
                elif 'mod-adv-stats' in cls:
                    for r in tb.find_all('tr')[1:]:
                        tds = r.find_all('td')
                        if len(tds) < 11: continue
                        nmtxt = tds[0].get_text(" ", strip=True)
                        pid = None
                        for n, p in name2pid.items():
                            if nmtxt.lower().startswith(n): pid = p; break
                        if pid: cl[pid] = [first_int(tds[i].select_one('.stats-sq') or tds[i]) for i in range(6, 11)]
        maps.append({"map": mname, "gid": gid, "side": side, "pl": players, "h2h": h2h, "fk": fk2h, "cl": cl})
    rec = {"id": mid, "date": date, "event": event, "tids": tids, "tnames": tnames, "maps": maps}
    json.dump(rec, open(path, 'w'), ensure_ascii=False)
    return rec

if __name__ == "__main__":
    t0 = time.time()
    teams, lists = {}, {}
    for name, (tid, slug) in TEAM_DB.items():
        lists[name] = match_list(tid, slug, N_SERIES)
        teams[name] = {"tid": tid, "roster": roster(tid, slug)}
        print(f"list {name}: {len(lists[name])} series, roster {len(teams[name]['roster'])}", flush=True)
    todo = {}
    for name, ls in lists.items():
        for m in ls: todo[m["id"]] = m["href"]
    print("unique matches:", len(todo), flush=True)
    done = [0]
    def work(item):
        mid, href = item
        try: r = parse_match(mid, href)
        except Exception as e: print("ERR", mid, e, flush=True); r = None
        done[0] += 1
        if done[0] % 25 == 0: print(f"{done[0]}/{len(todo)}  {time.time()-t0:.0f}s", flush=True)
        return mid, r
    with ThreadPoolExecutor(3) as ex:
        results = dict(ex.map(work, todo.items()))
    # 移籍組など、データが少ない現ロスター選手は個人の試合履歴から補う
    cnt = {}
    for r in results.values():
        for m in (r or {}).get("maps", []):
            for pl in m["pl"]: cnt[pl["pid"]] = cnt.get(pl["pid"], 0) + 1
    extra = {}
    for name in TEAM_DB:
        for pl in teams[name]["roster"]:
            if cnt.get(pl["pid"], 0) < 15:
                ls = match_list(pl["pid"], "x", 15, kind="player")
                for m in ls:
                    if m["id"] not in results: extra[m["id"]] = m["href"]
                print(f"player {pl['name']} ({name}): +{len(ls)} series", flush=True)
    print("extra matches:", len(extra), flush=True)
    todo = extra; done[0] = 0
    with ThreadPoolExecutor(3) as ex:
        results.update(dict(ex.map(work, extra.items())))
    out = {"updated": TODAY.isoformat(), "since": SINCE.isoformat(), "n_series": N_SERIES,
           "teams": {n: {**teams[n], "series": [m["id"] for m in lists[n] if results.get(m["id"])]} for n in TEAM_DB},
           "matches": {k: v for k, v in results.items() if v}}
    json.dump(out, open(OUT, 'w'), ensure_ascii=False)
    print("saved", OUT, f"{time.time()-t0:.0f}s", flush=True)
