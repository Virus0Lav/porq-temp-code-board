#!/usr/bin/env bash
set -euo pipefail
cmd="${1:-state}"
case "$cmd" in
  health) curl -sS -m 20 https://game.porq.site/temp-code/api/health ;;
  deploy-table) curl -sS -m 20 https://game.porq.site/temp-code/deploy-table.json ;;
  sitemap) curl -sS -m 20 https://game.porq.site/sitemap.txt ;;
  state) curl -sS -m 20 https://game.porq.site/temp-code/api/health; echo; curl -sS -m 20 https://game.porq.site/temp-code/deploy-table.json ;;
  chain) curl -sS -m 20 https://game.porq.site/temp-code/api/health; echo; curl -sS -m 20 https://game.porq.site/sitemap.txt ;;
  exec)
    sub="${2:-}"
    case "$sub" in
      id) id ;;
      whoami) whoami ;;
      pwd) pwd ;;
      date) date -u +%FT%TZ ;;
      uname) uname -a ;;
      hostname) hostname ;;
      *) echo "blocked exec: $sub" >&2; exit 2 ;;
    esac
    ;;
  *) echo "blocked command: $cmd" >&2; exit 2 ;;
esac
