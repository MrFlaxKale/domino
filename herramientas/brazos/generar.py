"""Dibuja los brazos del juego (arms/*.webp) a partir de un modelo de mano en 3D.
shader.glsl: la forma, la piel, la ropa y la luz. lib.js: los personajes (CH), dónde se sientan (SITIOS) y las posturas (POSE).
El dibujo de su sitio de siempre se llama como el personaje; el de otro sitio lleva su número: ana.webp, ana-0.webp.
Uso, desde esta carpeta:  python generar.py [nombre…]     (necesita playwright y Chrome; unos 4 segundos por brazo)
Sin nombres los dibuja todos. También actualiza en app.js los puntos de agarre (grip) y de toque del puño (knock) de cada mano."""
import base64, json, pathlib, re, sys
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).parent; JUEGO = AQUI.parent.parent
LISTA = "()=>{const o=[];for(const n in CH)SITIOS[n].forEach((s,i)=>o.push([i?n+'-'+s:n,n,[0,-90,180,90][s]]));return o}"
DIBUJA = "([f,n,a])=>{CH._={...CH[n],seat:a};return {img:lamina('_').toDataURL('image/webp',.86),grip:agarres('_').slice(5),knock:toque('_')}}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--disable-gpu-watchdog', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(100000); g.set_content('<body></body>')
    g.add_script_tag(content=(AQUI / 'lib.js').read_text(encoding='utf-8') + '\nObject.assign(window,{CH,SITIOS,init});')
    g.evaluate('fs=>init(fs)', (AQUI / 'shader.glsl').read_text(encoding='utf-8'))
    grips = {}
    for f, n, a in g.evaluate(LISTA):
        if sys.argv[1:] and f not in sys.argv[1:]: continue
        r = g.evaluate(DIBUJA, [f, n, a]); d = base64.b64decode(r['img'].split(',')[1]); (JUEGO / 'arms' / (f + '.webp')).write_bytes(d)
        grips[n] = json.dumps(r['grip']) + ', knock: ' + json.dumps(r['knock'])
        print(f, round(len(d) / 1024), 'KB', flush=True)
    b.close()
antes = app = (JUEGO / 'app.js').read_text(encoding='utf-8')
for n, v in grips.items():
    app, c = re.subn(r'(  ' + n + r': \{[^\n]*grip: )\[(?:\[.*?\])?\](?:, knock: \[[^\]]*\])?', lambda m: m.group(1) + v, app); assert c == 1, n
if app != antes: (JUEGO / 'app.js').write_text(app, encoding='utf-8', newline='\n'); print('app.js: agarres al día')
