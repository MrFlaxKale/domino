"""Dibuja los brazos del juego (arms/*.webp) a partir de un modelo de mano en 3D.
shader.glsl: la forma, la piel, la ropa y la luz. lib.js: los personajes (CH) y las posturas (POSE).
Uso, desde esta carpeta:  python generar.py     (necesita playwright y Chrome; tarda medio minuto)
También actualiza en app.js los puntos de agarre (grip) de cada mano."""
import base64, json, pathlib, re
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).parent; JUEGO = AQUI.parent.parent
JS = "fs=>{init(fs);const o={},g={};for(const n in CH){o[n]=lamina(n).toDataURL('image/webp',.86);g[n]=agarres(n).slice(5)}return {o,g}}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--disable-gpu-watchdog', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(100000); g.set_content('<body></body>')
    g.add_script_tag(content=(AQUI / 'lib.js').read_text(encoding='utf-8') + '\nObject.assign(window,{CH,init});')
    r = g.evaluate(JS, (AQUI / 'shader.glsl').read_text(encoding='utf-8')); b.close()
app = (JUEGO / 'app.js').read_text(encoding='utf-8')
for n, u in r['o'].items():
    (JUEGO / 'arms' / (n + '.webp')).write_bytes(base64.b64decode(u.split(',')[1]))
    app, c = re.subn(r'(  ' + n + r': \{[^\n]*grip: )\[\[.*?\]\]', lambda m: m.group(1) + json.dumps(r['g'][n]), app); assert c == 1, n
(JUEGO / 'app.js').write_text(app, encoding='utf-8', newline='\n')
print('hecho:', ', '.join(r['o']))
