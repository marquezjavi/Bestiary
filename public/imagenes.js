// === Subida de imágenes a GitHub ===
// Las imágenes se guardan en la carpeta uploads/ del repositorio,
// usando el mismo token de GitHub que para las criaturas.
// Antes de subir se validan tipo y tamaño y, si la imagen es muy
// grande, se redimensiona en el navegador (máx. 1600 px, WebP)
// para que el repo no engorde con fotos de móvil de varios MB.

const TAMANO_MAXIMO_SUBIDA = 15 * 1024 * 1024; // 15 MB antes de comprimir
const LADO_MAXIMO_IMAGEN = 1600;

async function prepararImagen(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('El archivo elegido no es una imagen.');
  }
  if (file.size > TAMANO_MAXIMO_SUBIDA) {
    throw new Error('La imagen pesa más de 15 MB; elige una más pequeña.');
  }
  // GIF animados y SVG se suben tal cual para no estropearlos.
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const escala = Math.min(1, LADO_MAXIMO_IMAGEN / Math.max(bitmap.width, bitmap.height));
    if (escala === 1 && file.size < 800 * 1024) { bitmap.close(); return file; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise(res => canvas.toBlob(res, 'image/webp', 0.85));
    if (!blob) return file;
    const nombre = file.name.replace(/\.[^.]+$/, '') + '.webp';
    return new File([blob], nombre, { type: 'image/webp' });
  } catch (e) {
    return file; // si el navegador no puede procesarla, se sube tal cual
  }
}

async function subirImagenAGitHub(fileOriginal) {
  const token = window.bestiarioToken();
  if (!token) throw new Error('Sin token de GitHub no se puede subir');
  const file = await prepararImagen(fileOriginal);
  const nombreLimpio = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const nombreArchivo = Date.now() + '_' + nombreLimpio;
  const ruta = 'uploads/' + nombreArchivo;

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let bin = '';
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + trozo));
  }
  const contenidoB64 = btoa(bin);

  const res = await fetch(
    `https://api.github.com/repos/${window.BESTIARIO_REPO}/contents/${ruta}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: 'Subir imagen ' + nombreArchivo,
        content: contenidoB64,
        branch: window.BESTIARIO_BRANCH
      })
    }
  );
  if (!res.ok) {
    throw window.errorGitHub
      ? await window.errorGitHub(res, 'GitHub no dejó subir la imagen')
      : new Error('GitHub no dejó subir la imagen (' + res.status + ')');
  }
  return `https://raw.githubusercontent.com/${window.BESTIARIO_REPO}/${window.BESTIARIO_BRANCH}/${ruta}`;
}

// Nombre antiguo, por compatibilidad.
const subirArchivoADropbox = subirImagenAGitHub;

// === Botón de subida ===
function activarBotonSubida(input) {
  if (!input) return;
  if (input.nextElementSibling?.classList?.contains('btn-subir')) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Subir';
  btn.classList.add('btn-subir');
  input.insertAdjacentElement('afterend', btn);

  btn.addEventListener('click', () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';

    fileInput.onchange = async () => {
      const file = fileInput.files[0];
      if (!file) return;
      btn.textContent = 'Subiendo...';
      btn.disabled = true;
      try {
        const url = await subirImagenAGitHub(file);
        input.value = url;
        btn.textContent = 'Subida ✓';
        setTimeout(() => { btn.textContent = 'Subir'; }, 2500);
      } catch (err) {
        console.error(err);
        alert('Error al subir la imagen: ' + (err.message || err));
        btn.textContent = 'Subir';
      } finally {
        btn.disabled = false;
      }
    };
    fileInput.click();
  });
}

function inicializarSubida(inputsIds) {
  inputsIds.forEach(id => {
    const input = document.getElementById(id);
    if (input) activarBotonSubida(input);
  });
}

window.activarBotonSubida = activarBotonSubida;
window.inicializarSubida = inicializarSubida;
window.subirImagenAGitHub = subirImagenAGitHub;
