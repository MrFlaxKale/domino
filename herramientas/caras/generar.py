"""Dibuja las caras de los jugadores (faces/*.webp) a partir de un modelo en 3D, con el mismo método que los brazos.
cara.glsl: la forma, la piel, el pelo y la luz. cara.js: los personajes (G). El color de fondo lo pone el juego.
Uso, desde esta carpeta:  python generar.py [nombre…]     (necesita playwright y Chrome; tarda unos 20 segundos)
Sin nombres dibuja los cinco que salen en el juego. Hay cuatro más de repuesto: abuela, sombrero, gorra y flequillo."""
import base64, pathlib, sys
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).parent; SALIDA = AQUI.parent.parent / 'faces'; SALIDA.mkdir(exist_ok=True)
JS = '''async([n,s])=>{const i=new Image();i.src=cara(n,420);await i.decode();const c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');x.imageSmoothingQuality='high';
x.drawImage(i,42,15,336,336,0,0,s,s);return c.toDataURL('image/webp',.9)}'''   # recorta para que la cara llene el círculo
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--disable-gpu-watchdog', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(55000); g.set_content('<body></body>')
    g.add_script_tag(content=(AQUI / 'cara.js').read_text(encoding='utf-8')); g.evaluate('f=>init(f)', (AQUI / 'cara.glsl').read_text(encoding='utf-8'))
    for n in sys.argv[1:] or ['abuelo', 'ana', 'pepe', 'carmen', 'luis']:
        d = base64.b64decode(g.evaluate(JS, [n, 192]).split(',')[1]); (SALIDA / (n + '.webp')).write_bytes(d); print(n, round(len(d) / 1024, 1), 'KB')
    b.close()
