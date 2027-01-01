"""Genera la web para GitHub Pages en docs/ a partir de index.html, logic.js y web/."""
import hashlib, re, shutil, pathlib
raiz = pathlib.Path(__file__).parent; sal = raiz/'docs'
previos = (sal/'resultados.json').read_text() if (sal/'resultados.json').exists() else None
shutil.copytree(raiz/'web', sal, dirs_exist_ok=True)
(sal/'firestore.rules').unlink()
if previos: (sal/'resultados.json').write_text(previos)
shutil.copy(raiz/'logic.js', sal)
h = (raiz/'index.html').read_text()
h = re.sub(r'<meta name="claude:search".*?>\n', '<meta name="robots" content="noindex">\n<meta name="referrer" content="no-referrer">\n', h)
# La versión en la dirección evita que el navegador use una copia antigua.
version = lambda s: hashlib.sha256((sal/s).read_bytes()).hexdigest()[:8]
nube = ''.join(f'<script src="{s}?v={version(s)}"></script>\n' for s in ['vendor/firebase-app-compat.js','vendor/firebase-auth-compat.js','vendor/firebase-firestore-compat.js','config.js','nube.js'])
marca = '<script src="logic.js"></script>\n'; assert marca in h
(sal/'index.html').write_text(h.replace(marca, marca.replace('logic.js', 'logic.js?v='+version('logic.js'))+nube))
(sal/'.nojekyll').write_text('')
