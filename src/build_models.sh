#!/bin/bash
# 使い方: build_models.sh 出力フォルダ (4工程を並列実行)
d="$(cd "$(dirname "$0")" && pwd)"; f=0; ps=()
for w in cat mini props paint; do OMP_NUM_THREADS=2 python "$(cygpath -m "$d")/build_models.py" "$1" $w & ps+=($!); done
for p in "${ps[@]}"; do wait $p || f=1; done; exit $f
