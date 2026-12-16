#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 2 || "$2" != *.company.json ]]; then
  echo '用法：export-company.sh 源公司目录 新文件.company.json（不支持 tgz）' >&2
  exit 2
fi
exec "${NODE:-node}" "$(dirname "$0")/../portable.js" pack "$1" "$2"
