# Bestiario online gratis con GitHub Pages

## Qué cambia
- Ya no hace falta el servidor Node para la versión online: la web lee y
  escribe `criaturas.json` y `universos.json` directamente en GitHub
  (`public/github-api.js`).
- Las imágenes nuevas se suben a la carpeta `uploads/` del repositorio.
  Dropbox ya no se usa y su token ya no está en el código.
- El antiguo servidor Express (`server.js`, `package.json`,
  `package-lock.json`) se retiró en la Fase 2: ya no hace falta.
  Para probar en local basta un servidor estático, por ejemplo
  `cd public && python3 -m http.server 8000`.

## Pasos
1. Copia el contenido de este zip dentro de tu carpeta clonada
   `Bestiary`, sustituyendo los archivos que ya existan. Debe quedar:
   - `public/github-api.js` (nuevo)
   - `public/imagenes.js` (sustituido, sin token de Dropbox)
   - los `.html` de `public/` sustituidos
   - `.github/workflows/pages.yml` (nuevo)
   - `.gitignore` (nuevo)
2. Borra la carpeta `node_modules` del repositorio si se subió algo
   dentro (con el `.gitignore` nuevo ya no volverá a subirse).
3. En GitHub Desktop: Commit to main + Push origin.
4. En GitHub, entra en tu repo > Settings > Pages y en
   "Build and deployment > Source" elige **GitHub Actions**.
5. Espera a que termine la acción "Publicar bestiario en GitHub Pages"
   (pestaña Actions). Tu web quedará en:
   https://marquezjavi.github.io/Bestiary/

## Token para guardar cambios (solo tú)
La web se puede ver sin token, pero para añadir/editar/borrar criaturas
o subir imágenes te pedirá un token de GitHub la primera vez en cada
dispositivo (móvil y PC). Se guarda solo en ese navegador.

Crear el token:
1. GitHub > tu foto > Settings > Developer settings >
   Personal access tokens > Fine-grained tokens > Generate new token.
2. Repository access: "Only select repositories" > marquezjavi/Bestiary.
3. Permissions > Repository permissions > Contents: **Read and write**.
4. Genera el token y cópialo. Pégalo en la web cuando te lo pida.
   No lo escribas en ningún archivo del repositorio.

## Notas
- Cada guardado crea un commit en el repo; es normal ver muchos commits
  tipo "Añadir criatura: ...".
- Si guardas desde el móvil y el PC casi a la vez, GitHub puede rechazar
  el segundo guardado; recarga la página y repítelo.
- Las imágenes locales de `public/img/` están optimizadas en WebP
  (pergamino y textura del cuaderno). El antiguo fondo de 20 MB
  (`fondobook.jpg`), que ya no se usaba, se retiró en la Fase 1.
- Al visitar `listado.html?del=ID` la web pide confirmación con el
  nombre de la criatura antes de eliminar nada.
- Desde las Fases 2 y 3: CSS común en `public/estilos.css`,
  formulario compartido entre añadir y editar, búsqueda sin
  acentos, adaptación a móvil y enlaces reales en los índices.
