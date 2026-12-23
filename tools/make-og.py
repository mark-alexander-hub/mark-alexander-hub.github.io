"""Builds the share picture (img/og.jpg, 1200x630) and the small icons
(favicon.ico, apple-touch-icon.png) from the live page and favicon.svg.

Run from the portfolio folder while the preview server runs:
    node tools/serve.mjs          (in another terminal, port 8731)
    python tools/make-og.py

The share picture reuses the hero text and the stickers from index.html,
so it stays in step with the page when the page changes.
"""
import json
import os
import re
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, 'tools')
BASE = 'http://127.0.0.1:8731/'


def between(text, start, end):
    i = text.index(start)
    j = text.index(end, i)
    return text[i:j]


page = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
hero_text = between(page, '<p class="hello hand">', '<p class="lede">')
hero_text = hero_text.replace(' id="name"', '')
card = between(page, '<ul class="stickers"', '</ul>') + '</ul>'

og = f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>Share picture (made by tools/make-og.py)</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="../css/site.css">
<style>
  html, body {{ width: 1200px; height: 630px; overflow: hidden; }}
  body.hero {{ padding: 0; }}
  .og {{ display: grid; grid-template-columns: 640px 1fr; gap: 20px; align-items: center; width: 1200px; height: 630px; padding: 0 40px 0 70px; }}
  .og .hello {{ font-size: 31px; margin-bottom: 10px; }}
  .og .name {{ font-size: 118px; }}
  .og .tagline {{ font-size: 38px; margin-top: 26px; }}
  .og .who {{ margin: 34px 0 0; font: 700 22px/1.3 var(--f-cond); letter-spacing: .12em; text-transform: uppercase; color: #d6ebe6; }}
  .og .stickers {{ gap: 14px 20px; }}
</style>
</head>
<body class="hero">
<div class="og">
  <div>
      {hero_text.strip()}
      <p class="who">Software engineer · Bangalore</p>
  </div>
  {card}
</div>
</body>
</html>
"""
open(os.path.join(TOOLS, 'og.html'), 'w', encoding='utf-8', newline='\n').write(og)

icon = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>icon</title><link rel="icon" href="data:,">
<style>html, body { margin: 0; height: 100%; background: transparent; } body.cream { background: #fbf7ee; }
img { display: block; width: 100vw; height: 100vh; }</style></head>
<body><img src="../favicon.svg" alt="">
<script>if (location.search.indexOf('cream') !== -1) document.body.className = 'cream';</script>
</body></html>
"""
open(os.path.join(TOOLS, 'icon.html'), 'w', encoding='utf-8', newline='\n').write(icon)

jobs = [
    {'url': BASE + 'tools/og.html', 'out': os.path.join(TOOLS, 'sources', 'og.png'), 'width': 1200, 'height': 630, 'wait': 1500},
    {'url': BASE + 'tools/icon.html', 'out': os.path.join(TOOLS, 'sources', 'icon-256.png'), 'width': 256, 'height': 256, 'wait': 600, 'transparent': True},
    {'url': BASE + 'tools/icon.html?cream', 'out': os.path.join(TOOLS, 'sources', 'icon-180.png'), 'width': 180, 'height': 180, 'wait': 600},
]
os.makedirs(os.path.join(TOOLS, 'sources'), exist_ok=True)
jobs_file = os.path.join(TOOLS, 'sources', 'og-jobs.json')
json.dump(jobs, open(jobs_file, 'w', encoding='utf-8'), indent=1)
run = subprocess.run(['node', os.path.join(TOOLS, 'shots.mjs'), jobs_file], capture_output=True, text=True)
print(run.stdout.strip())
if run.returncode != 0 or 'problems' in run.stdout:
    print(run.stderr)
    sys.exit('screenshots failed')

Image.open(jobs[0]['out']).convert('RGB').save(os.path.join(ROOT, 'img', 'og.jpg'), quality=86, optimize=True, progressive=True)
big = Image.open(jobs[1]['out']).convert('RGBA')
big.save(os.path.join(ROOT, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
Image.open(jobs[2]['out']).convert('RGB').save(os.path.join(ROOT, 'apple-touch-icon.png'), optimize=True)
for name in ('img/og.jpg', 'favicon.ico', 'apple-touch-icon.png'):
    print(name, os.path.getsize(os.path.join(ROOT, name)), 'bytes')
