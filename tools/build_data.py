"""scrape_vct.py の出力をサイト用のコンパクトな data.json に変換する。"""
import json, sys, os
src = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "vct_data.json"))
TID = {v["tid"]: k for k, v in src["teams"].items()}

maps, pm, h2h, matches, players = [], [], {}, {}, {}
CLW = [1, 2, 3, 4, 5]  # クラッチ 1v1..1v5 の重み（難しいほど高い）
for mid, m in src["matches"].items():
    if not m or not m.get("date") or len(m.get("tids", [])) < 2: continue
    ta, tb = m["tids"]
    sa = sb = 0
    for mp in m["maps"]:
        A, B = mp["side"]
        if A["s"] is None or B["s"] is None: continue
        sa += A["s"] > B["s"]; sb += B["s"] > A["s"]
        if len([p for p in mp["pl"] if p["r"] is not None]) < 8: continue
        mi = len(maps)
        maps.append([mid, m["date"], mp["map"], ta, tb, A["s"], B["s"], A["t"], A["ct"], A["ot"], B["t"], B["ct"], B["ot"], mp["gid"]])
        rounds = A["s"] + B["s"]
        for p in mp["pl"]:
            if p["r"] is None: continue
            players[p["pid"]] = p["n"]
            c = mp["cl"].get(p["pid"], [0] * 5)
            pm.append([mi, p["pid"], p["tm"], p["ag"], p["r"], p["acs"] or 0, p["k"] or 0, p["d"] or 0,
                       p["kast"] or 0, p["adr"] or 0, p["fk"] or 0, p["fd"] or 0,
                       sum(w * x for w, x in zip(CLW, c)), sum(c), rounds])
        for kind, idx in (("h2h", 0), ("fk", 2)):
            for a, b, ka, kb in mp[kind]:
                if a == b: continue
                key, flip = (a + "|" + b, False) if a < b else (b + "|" + a, True)
                v = h2h.setdefault(key, [0, 0, 0, 0])
                v[idx] += kb if flip else ka
                v[idx + 1] += ka if flip else kb
    if sa + sb:
        matches[mid] = [m["date"], ta, tb, sa, sb, m.get("event", ""),
                        (m.get("tnames") or ["", ""])[0], (m.get("tnames") or ["", ""])[1]]

import os
RO = json.load(open("rosters.json")) if os.path.exists("rosters.json") else {}
# ---------- ラウンドログ ----------
from logs_features import add_rounds
rounds, state, pextra = add_rounds(maps, pm)
# ---------- BAN/PICK 記録 ----------
VETO = json.load(open("veto_cache.json")) if os.path.exists("veto_cache.json") else {}
def parse_veto(mid):
    v = VETO.get(mid); m = src["matches"].get(mid)
    if not v or not v.get("note") or not m: return []
    tags = [t.lower() for t in v.get("tags", [])]
    names = [n.lower() for n in (m.get("tnames") or [])]
    out = []
    for part in v["note"].split(";"):
        part = part.strip()
        mm = __import__("re").match(r"(.+?) (ban|pick) (\S+)$", part)
        if mm:
            who = mm.group(1).strip().lower()
            idx = tags.index(who) if who in tags else next((i for i, n in enumerate(names) if n.startswith(who) or who.startswith(n)), -1)
            if idx >= 0: out.append([idx, mm.group(2), mm.group(3)])
        else:
            mm = __import__("re").match(r"(\S+) remains", part)
            if mm: out.append([-1, "decider", mm.group(1)])
    return out
for mid in matches: matches[mid].append(parse_veto(mid))
teams = {}
for name, t in src["teams"].items():
    ser = sorted([s for s in t["series"] if s in matches], key=lambda s: matches[s][0], reverse=True)
    ro = RO.get(name, {}).get("roster", [{**r, "st": "main"} for r in t["roster"]])
    teams[name] = {"tid": t["tid"], "roster": [r["pid"] for r in ro if r["st"] == "main"],
                   "subs": [r["pid"] for r in ro if r["st"] == "sub"],
                   "inactive": RO.get(name, {}).get("inactive", False), "series": ser}
    for r in ro: players.setdefault(r["pid"], r["name"])

out = {"updated": src["updated"], "since": src["since"], "n_series": src["n_series"],
       "teams": teams, "players": players, "matches": matches, "maps": maps, "pm": pm, "h2h": h2h, "rounds": rounds, "state": state}
OUT = sys.argv[2] if len(sys.argv) > 2 else "vct/data.json"
json.dump(out, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(maps), "maps,", len(pm), "player rows,", len(h2h), "pairs,", len(players), "players")
