#!/usr/bin/env python3
"""Package index.html into submission/crazygames/ring-toss-crazygames.zip (index.html at zip root)."""
import os, zipfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
out = os.path.join(ROOT, 'submission', 'crazygames', 'ring-toss-crazygames.zip')
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(os.path.join(ROOT, 'index.html'), 'index.html')
print(f'packed {out} ({os.path.getsize(out)} bytes)')
