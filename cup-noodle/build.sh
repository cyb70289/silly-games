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
<title>吸溜！一碗泡面的史诗（大概）</title>
<style>
HTML
  cat src/style.css
  cat <<'HTML'
</style>
</head>
<body>
<div id="bg-deco"></div>
<div id="game" class="intro" aria-label="吸溜！泡面小游戏">
HTML
  cat src/night.svg
  cat src/scene.svg
  cat src/ui.html
  cat <<'HTML'
</div>
<script>
HTML
  cat src/audio.js
  cat src/game.js
  cat <<'HTML'
</script>
</body>
</html>
HTML
} > "$OUT"
echo "built $OUT ($(wc -c < "$OUT") bytes)"
