#!/bin/bash
# Builds the single-file game (index.html) from the sources in src/.
# Usage: ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
OUT=index.html
{
  cat <<'HTML'
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>涂色小画家</title>
<style>
HTML
  cat src/style.css
  cat <<'HTML'
</style>
</head>
<body>
HTML
  cat src/ui.html
  cat <<'HTML'
<script>
HTML
  cat src/game.js
  cat <<'HTML'
</script>
</body>
</html>
HTML
} > "$OUT"
echo "built $OUT ($(wc -c < "$OUT") bytes)"
