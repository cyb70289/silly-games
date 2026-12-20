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
<title>整理桌子！</title>
<style>
HTML
  # Keep the comic font subset and its license in the offline game.
  echo '/*'
  cat src/zcool-kuaile-OFL.txt
  echo '*/'
  printf '@font-face{font-family:"ZCOOL KuaiLe";src:url(data:font/woff2;base64,'
  base64 < src/zcool-kuaile.woff2 | tr -d '\n'
  echo ') format("woff2");font-display:swap;}'
  cat src/style.css
  cat <<'HTML'
</style>
</head>
<body>
<div id="bg-deco"></div>
<div id="game" class="intro" aria-label="整理桌子小游戏">
<svg id="stage" viewBox="0 0 1200 750" aria-hidden="true"></svg>
HTML
  cat src/ui.html
  cat <<'HTML'
</div>
<script>
HTML
  cat src/audio.js
  cat src/art.js
  cat src/game.js
  cat <<'HTML'
</script>
</body>
</html>
HTML
} > "$OUT"
echo "built $OUT ($(wc -c < "$OUT") bytes)"
