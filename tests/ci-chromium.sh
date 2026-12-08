#!/usr/bin/env bash
# CI only: prefer an installed Chromium-family browser after a real launch.
set -euo pipefail
for binary in google-chrome-stable google-chrome chromium chromium-browser; do
  path="$(command -v "$binary" || true)"
  if [[ -n "$path" ]] && "$path" --version && HUB_CHROMIUM_EXECUTABLE="$path" node --input-type=module -e 'import {chromium} from "playwright"; const b=await chromium.launch({executablePath:process.env.HUB_CHROMIUM_EXECUTABLE,headless:true,args:["--disable-background-networking"]}); try { const p=await b.newPage(); await p.goto("about:blank"); } finally { await b.close(); }'; then
    printf 'HUB_CHROMIUM_EXECUTABLE=%s\n' "$path" >> "$GITHUB_ENV"
    exit 0
  fi
done
# Fail closed: never skip browser tests if the fallback cannot install.
npx --no-install playwright install --with-deps chromium
