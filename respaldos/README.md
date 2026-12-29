# Respaldo del menú anterior

`menu-anterior` guarda el menú tal como era antes de la entrega 27: la página, su lógica y sus hojas de estilo, con tres capturas. No se compila ni se publica.

Para volver a él, copia `index.html` en `apps/web` y el resto en `apps/web/src`, o recupera los mismos ficheros del commit 7faa6ef:

```bash
git checkout 7faa6ef -- apps/web/index.html apps/web/src/home.ts apps/web/src/screen.ts apps/web/src/rig.ts apps/web/src/segments.ts apps/web/src/home.css apps/web/src/screen.css apps/web/src/touch.css apps/web/src/style.css apps/web/src/hud.css
```

Los botones que añadió después la entrega 27, como el aviso de jugadores en línea, no están en él y `index.ts` los espera.
