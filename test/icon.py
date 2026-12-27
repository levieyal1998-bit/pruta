import math
from playwright.sync_api import sync_playwright
P=["#1fbf7a","#ff8f2b","#8b4dff","#ffcb3d","#ff74ad","#35c9dc","#e5383b","#6f86ff"]; n=24; L=[5,9,3,14,7,22,4,8,26,6,11,4,17,8,3,12,24,6,9,4,19,7,13,28]
r=''.join(f'<line x1="{256+math.sin(a)*118}" y1="{256-math.cos(a)*118}" x2="{256+math.sin(a)*(124+l*2)}" y2="{256-math.cos(a)*(124+l*2)}" stroke="{P[i%8]}" stroke-width="21" stroke-linecap="round"/>' for i,l in enumerate(L) for a in [(i+.5)*2*math.pi/n])
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#ffffff"/><circle cx="256" cy="256" r="92" fill="#2f4bff"/>{r}</svg>'
with sync_playwright() as p:
    b=p.chromium.launch()
    for s in (180,192,512):
        g=b.new_page(viewport={'width':s,'height':s}); g.set_content(f'<body style="margin:0">{svg}'); g.screenshot(path=f'static/icon-{s}.png')
