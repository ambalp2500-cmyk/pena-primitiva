# Peña de la Primitiva
Cuentas de peñas de lotería: bote, pagos, deudas, boletos y premios. La interfaz está en catalán. Cada peña tiene su propio enlace secreto y no ve a las demás; el administrador las lleva todas.

- `index.html`, `logic.js`: la aplicación y sus cálculos.
- `web/`: conexión con Firebase (`nube.js`, `config.js`), reglas de acceso (`firestore.rules`) y resultados.
- `docs/`: la web que publica GitHub Pages. Se genera con `python3 construye.py`; `docs/resultados.json` lo actualiza la comprobación automática y no se pisa al generar.

Los datos de la peña están solo en Firestore, nunca en este repositorio.

## Pruebas
    npm install
    node --test test/logic.test.js
    node test/ui.js
    cd emu && npx firebase-tools@14 emulators:exec --project demo-pena "node ../test/nube.js"
