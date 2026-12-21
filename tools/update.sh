#!/usr/bin/env bash
# vlr.gg から最新データを取り直して ../data.json を作り直す（tools/ で実行）
set -euo pipefail
cd "$(dirname "$0")"
python3 scrape_vct.py vct_data.json 30      # 各チームの直近30シリーズ（新しい試合だけ取得）
python3 roster_refresh.py > /dev/null       # 現ロスター（控え・非アクティブ区別）
python3 scrape_logs.py vct_data.json        # ラウンドログ（新しいマップだけ取得）
python3 scrape_veto.py                      # BAN/PICK 記録（新しい試合だけ取得）
python3 build_data.py vct_data.json ../data.json
