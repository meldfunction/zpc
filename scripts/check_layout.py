#!/usr/bin/env python3
"""Fails the build if a layout rule from docs/design-rules.md is broken in the source CSS or generators.
   python3 scripts/check_layout.py   (run from the repo root)"""
import glob,re,sys
bad=[]
files=glob.glob('css/*.css')+glob.glob('scripts/build_*.mjs')+glob.glob('scripts/build_*.py')
for f in files:
    if f=='css/site.css': continue   # the old quiz app (learn.html) only; it has its own widgets
    s=open(f,errors='ignore').read()
    for m in re.finditer(r'repeat\(\s*auto-(fill|fit)',s): bad.append(f'{f}: auto-{m.group(1)} grid leaves a short last row. Use count-based columns (docs/design-rules.md rule 2).')
    for m in re.finditer(r'\.hero\{[^}]*grid-template-columns:\s*1fr auto',s): bad.append(f'{f}: .hero with "1fr auto" squeezes the headline when there is no second item. Guard it with :has(>.ring) (rule 1).')
for b in bad: print('LAYOUT RULE BROKEN:',b)
print('layout check:', 'FAILED' if bad else 'ok'); sys.exit(1 if bad else 0)
