#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Chưa cài Node.js: https://nodejs.org"; read; exit; }
[ -d node_modules ] || npm install
node server.js
