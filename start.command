#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Chưa cài Node.js: https://nodejs.org"; read; exit; }
node server.js
