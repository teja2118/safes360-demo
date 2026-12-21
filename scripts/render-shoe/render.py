"""Renders the concept model to transparent WebP stills. Usage: python scripts/render-shoe/render.py [names...]"""
import base64, io, pathlib, subprocess, sys
from PIL import Image
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[2]
js = subprocess.run(["node", str(root / "node_modules/esbuild/bin/esbuild"), str(root / "scripts/render-shoe/entry.ts"), "--bundle", "--format=iife"], capture_output=True, check=True, cwd=root).stdout.decode("utf8")
names = sys.argv[1:] or ["pair", "hero", "side", "rear", "front", "top", "sole", "gps", "pulse", "charging"]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page()
    page.on("pageerror", lambda e: print("page error", e))
    page.set_content("<body></body>")
    page.add_script_tag(content=js)
    for n in names:
        url = page.evaluate("([n,w,h]) => shot(n,w,h)", [n, 2400, 1800])
        img = Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).resize((1200, 900), Image.LANCZOS)
        img.save(root / f"apps/web/public/shoe/{n}.webp", quality=88)
        print(n, img.getbbox())
    b.close()
