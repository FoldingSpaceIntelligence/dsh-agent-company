#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 2 || "$1" != *.company.json ]]; then
  echo '用法：import-company.sh 文件.company.json 公司根下的新公司目录（不可使用根本身）' >&2
  exit 2
fi
exec "${NODE:-node}" "$(dirname "$0")/../portable.js" restore "$1" "$2"
