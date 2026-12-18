#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
(sleep 1; open 'http://127.0.0.1:8791') &
exec node scripts/admin.mjs
