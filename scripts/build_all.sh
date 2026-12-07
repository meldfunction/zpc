#!/bin/sh
# Rebuilds every generated page, then applies the current shell and voice. Run from the repo root.
set -e
node scripts/build_cities.mjs
node scripts/build_map.mjs
node scripts/build_text.mjs
python3 scripts/postprocess_site.py
python3 scripts/build_curriculum.py
python3 scripts/build_ai.py
python3 scripts/build_events.py
python3 scripts/build_principles.py
python3 scripts/slice_funders.py
python3 scripts/check_layout.py
