"""logs_cache のラウンドログから、サイトで使うラウンド単位の特徴量と選手ごとの追加指標を作る。
キル記録は [秒, 倒された側のチーム(0/1), キラーpid, 犠牲者pid]。チーム0 = 試合ページの左のチーム。"""
import json, os
TRADE_SEC = 5

def buy_type(rn, b):
    if rn in (1, 13): return 3            # ピストル
    rif, spent, heavy = b
    if rif >= 4: return 2                  # フルバイ
    if rif <= 1 and spent <= 2500: return 0  # エコ
    return 1                               # ハーフ／フォース

def add_rounds(maps, pm):
    rows_by_map = {}
    for r in pm: rows_by_map.setdefault(r[0], []).append(r)
    team_of = {}  # (mi, pid) -> 0/1
    for r in pm: team_of[(r[0], r[1])] = r[2]
    rounds = []
    raw = {}
    for mi, m in enumerate(maps):
        path = f"logs_cache/{m[13]}.json"
        if not os.path.exists(path): continue
        try: raw[mi] = json.load(open(path))
        except Exception: continue
    # --- 人数状況ごとのリーグ平均勝率（攻撃/防衛別） ---
    cnt = {}  # (side, us, them) -> [win, n]
    def walk(rd):
        """各キル後の生存人数を返す: [(victimTeam, aliveA, aliveB, killer, victim)]"""
        a = b = 5; out = []
        for ts, vt, k, v in sorted(rd[3], key=lambda x: (x[0] is None, x[0] or 0)):
            if vt == 0: a -= 1
            else: b -= 1
            out.append((vt, max(a, 0), max(b, 0), k, v, ts))
        return out
    for mi, rs in raw.items():
        for rd in rs:
            rn, atk, win = rd[0], rd[1], rd[2]
            seen = [{(5, 5)}, {(5, 5)}]
            for vt, a, b, *_ in walk(rd):
                seen[0].add((a, b)); seen[1].add((b, a))
            for t in (0, 1):
                side = 0 if atk == t else 1
                for us, them in seen[t]:
                    c = cnt.setdefault((side, us, them), [0, 0]); c[0] += (win == t); c[1] += 1
    def sp(side, us, them):
        if us <= 0: return 0.0
        if them <= 0: return 1.0
        c = cnt.get((side, us, them), [0, 0])
        return (c[0] + 5 * 0.5) / (c[1] + 5)
    state = [[[round(sp(side, us, them), 4) for them in range(6)] for us in range(6)] for side in (0, 1)]
    # --- ラウンド行と選手ごとの追加指標 ---
    pextra = {}  # (mi, pid) -> [fkN, fkW, fdN, fdW, deaths, traded, wpa]
    for mi, rs in raw.items():
        for rd in rs:
            rn, atk, win, kills, plant, defuse, buy = rd
            seq = walk(rd)
            # トレード: 味方が倒されてから5秒以内に、そのキラーを味方が倒したら「トレードされた」
            dth = [0, 0]; trd = [0, 0]
            for i, (vt, a, b, k, v, ts) in enumerate(seq):
                if k == v: continue
                dth[vt] += 1
                for vt2, a2, b2, k2, v2, ts2 in seq[i + 1:]:
                    if ts is None or ts2 is None or ts2 - ts > TRADE_SEC: break
                    if v2 == k: trd[vt] += 1; break
            # WPA: キルごとの勝率の変化をキラーに加算（犠牲者からは減算）
            a = b = 5
            for vt, a2, b2, k, v, ts in seq:
                kt = 1 - vt
                if k == v: a, b = a2, b2; continue
                for t, pid, sgn in ((kt, k, 1), (vt, v, -1)):
                    side = 0 if atk == t else 1
                    us0, th0 = (a, b) if t == 0 else (b, a)
                    us1, th1 = (a2, b2) if t == 0 else (b2, a2)
                    d = sp(side, us1, th1) - sp(side, us0, th0)
                    e = pextra.setdefault((mi, pid), [0, 0, 0, 0, 0, 0, 0.0]); e[6] += d * sgn if sgn > 0 else d
                a, b = a2, b2
            fk = next(((vt, k, v) for vt, _, _, k, v, _ in seq if k != v), None)
            if fk:
                vt, k, v = fk
                e = pextra.setdefault((mi, k), [0, 0, 0, 0, 0, 0, 0.0]); e[0] += 1; e[1] += (win == 1 - vt)
                e = pextra.setdefault((mi, v), [0, 0, 0, 0, 0, 0, 0.0]); e[2] += 1; e[3] += (win == vt)
            for vt, _, _, k, v, ts in seq:
                if k == v: continue
                e = pextra.setdefault((mi, v), [0, 0, 0, 0, 0, 0, 0.0]); e[4] += 1
            # 倒された選手ごとのトレード
            for i, (vt, a2, b2, k, v, ts) in enumerate(seq):
                if k == v: continue
                for vt2, _, _, k2, v2, ts2 in seq[i + 1:]:
                    if ts is None or ts2 is None or ts2 - ts > TRADE_SEC: break
                    if v2 == k: pextra[(mi, v)][5] += 1; break
            vseq = ''.join(str(x[0]) for x in seq)
            b0 = buy_type(rn, buy[0]) if len(buy) == 2 else -1
            b1 = buy_type(rn, buy[1]) if len(buy) == 2 else -1
            rounds.append([mi, rn, atk, win, vseq, (plant[1] or "?") if plant else "", 1 if defuse else 0, b0, b1, trd[0], dth[0], trd[1], dth[1]])
    for r in pm:
        e = pextra.get((r[0], r[1]), [0, 0, 0, 0, 0, 0, 0.0])
        r.extend(e[:6] + [round(e[6], 3)])
    return rounds, state, pextra
