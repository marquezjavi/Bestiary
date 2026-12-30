// === Subida de imágenes a GitHub ===
// Las imágenes se guardan en la carpeta uploads/ del repositorio,
// usando el mismo token de GitHub que para las criaturas.
// Ya no se usa Dropbox ni ningún token escrito en el código.
async function subirArchivoADropbox(file) {
  const token = window.bestiarioToken();
  if (!token) throw new Error("Sin token de GitHub no se puede subir");
  const nombreLimpio = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const nombreArchivo = Date.now() + "_" + nombreLimpio;
  const ruta = "uploads/" + nombreArchivo;

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let bin = "";
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + trozo));
  }
  const contenidoB64 = btoa(bin);

  const res = await fetch(
    `https://api.github.com/repos/${window.BESTIARIO_REPO}/contents/${ruta}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: "Subir imagen " + nombreArchivo,
        content: contenidoB64,
        branch: window.BESTIARIO_BRANCH
      })
    }
  );
  if (!res.ok) {
    throw window.errorGitHub
      ? await window.errorGitHub(res, "GitHub no dejó subir la imagen")
      : new Error("GitHub no dejó subir la imagen (" + res.status + ")");
  }
  return `https://raw.githubusercontent.com/${window.BESTIARIO_REPO}/${window.BESTIARIO_BRANCH}/${ruta}`;
}


// === Botón de subida ===
function activarBotonSubida(input) {
  if (!input) return;

  // evitar botones duplicados
  if (input.nextElementSibling?.classList?.contains("btn-subir")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "Subir";
  btn.classList.add("btn-subir");
  btn.style.marginLeft = "10px";

  input.insertAdjacentElement("afterend", btn);

  btn.addEventListener("click", async () => {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";

    fileInput.onchange = async () => {
      const file = fileInput.files[0];
      if (!file) return;

      btn.textContent = "Subiendo...";
      btn.disabled = true;

      try {
        const url = await subirArchivoADropbox(file);
        input.value = url;
        alert("Imagen subida con éxito 🚀");
      } catch (err) {
        console.error(err);
        alert("Error al subir la imagen: " + (err.message || err));
      } finally {
        btn.textContent = "Subir";
        btn.disabled = false;
      }
    };

    fileInput.click();
  });
}

// === Activar subida en varios inputs ===
// Pasas un array de inputs (ej: ["imagen", "imagen2"])
function inicializarSubida(inputsIds) {
  inputsIds.forEach(id => {
    const input = document.getElementById(id);
    if (input) activarBotonSubida(input);
  });
}

// Exportar funciones globalmente
window.activarBotonSubida = activarBotonSubida;
window.inicializarSubida = inicializarSubida;
