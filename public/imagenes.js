// === CONFIG DROPBOX ===
async function subirArchivoADropbox(file) {
  const nombreArchivo = Date.now() + "_" + file.name;
  const DROPBOX_ACCESS_TOKEN = "sl.u.AGaDf4CrFOJC8M3RTvvKwZ6Iz1FIO4xQnylCP45kReuVlQ0FKpcZ4MYbiu_0nPuyp5rTaVu9aASZkomfy9OIijv4IuqPETXHcJ5p02zTabmG0oEAzMmsaNPHOIE274DmvjmPYG8lJJoPd642QfZAWO_orbQ8IGSWzyz6HQEIl5gI4xQYLYCAqQG-Lp_PYvTbgO9RHSUW6O4fjBYIhbQ5a44LQDolD-3ltSayL9p5OxjU4KNZ1VAXaF6oxln0UFAP8A9wkJ4f9DniIWi9jOg7N6IIpiuwfOCBdtzQM0kffbiWUEYd39UZK-VG03h11-4J_maC38hk820haqNuhywEtGiCPD8KjnKJ0IdqYsX_a8ClKRGcWqHYWQShPctpRPPNLvMctRHLYFtPSASqj8tkk2zfMyXSZSUP5Fs6-V9IFoVZCT4Ok7yL2NMQcpRFO5dAQ4OIvjr6QlfQkifYszcZAH0GwEm5iHngHtCUmqQBbMedf1TBq0B7u85aDuT2zmJ-C_5m9f0lwiLsgKQBD5TkIDxlYEdO7LPKbdxUHwrg964nUG9EvNMRbxLsokZOR0_CIZYgHhA5YoXomsHTpV1xmsR4jJZMGdar2x6Ja_m6PI1oHtiB4oFoBdD4LnAMBMfPvs4Ouj62TFOEsgg7k1sE6DhXNAkQ84gHlfRNM-cqy_vPpj3TofeNEk7lAIjk64Zms_Inuohum5ODRpJXImtnbVY6mTTGMaamU4ojqt2o8kgOlJEqgBBXMjEX1wVeFiex9ydUDv-fEXgygsKLsmpQsMSi1AedaPFPcj-kuGWshM3dmVjP4AiPwzcTPKfixYKaNU8Px_HsEEbf3BLvT1ER_IQH7eJgDfyOcsruM3rw4sP53MKKQofm6PaJRT8gyIaPGy82W-ijJUldl0o4Y28N_IwASP37wQTP7rVXbe1mp3WjBwT3cybDYV6HNapmgk5j3TKdRiI3CicCnJwNiP_7xql89weH5RBCEEwj0PADKgACX0xQmpmJ9I6zjdaks_KC3dN2F48hrd6IkxA7HwGPzhmATpn1jEaNHDKq6ekyf8zMucRfjd6z1nSsvVAMRrn6rRzkrxj2MfmMF3yjvBnINBr7ya3Mxawa37YhCgsbU_SlKQO2bsDM2oVUlWOxVIyVbbu8cT-7jZ4IS3P0f2BNvjiuOIPqOpno47bRNrcEjcICxoGEWG41qIT56xbl07pUtomeCi6wLusVMy7FoPNY1_cMQpzTCam-3IUBOhIWRaeYJFq84PGwRfcr8NmmQAn50ZgDlytrwkwPn9EW3PyUq-4MoO_1BcBZ-YghybD8XX7DMLDYDe_8TalVOSy4a3Wb8A1wJWD7iUPMYGpoH6FJZrAmvcA6XLQAIO5rpOGuKTM8vM_979odApWV7a3i1-4l6yUA8Jfi8HylhEPEoQ5ectysIaRJbbFbys4W_Vuk_YWjOQ";
  const upload = await fetch("https://content.dropboxapi.com/2/files/upload", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${DROPBOX_ACCESS_TOKEN}`,
      "Dropbox-API-Arg": JSON.stringify({
        path: `/imagenes/${nombreArchivo}`,
        mode: "add",
        autorename: true,
        mute: false
      }),
      "Content-Type": "application/octet-stream"
    },
    body: await file.arrayBuffer()
  });
  if (!upload.ok) throw new Error("Error al subir a Dropbox");

  // Crear enlace compartido
  const res = await fetch("https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${DROPBOX_ACCESS_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      path: `/imagenes/${nombreArchivo}`,
      settings: { requested_visibility: "public" }
    })
  });

  const data = await res.json();
  if (data.url) {
    return data.url.replace("?dl=0", "?raw=1")
                   .replace("www.dropbox.com", "dl.dropboxusercontent.com");
  }
  throw new Error("No se pudo obtener URL pública");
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
        alert("Error al subir la imagen");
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
