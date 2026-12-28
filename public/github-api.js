// === Bestiario en GitHub Pages ===
// Sustituye al servidor Express: lee y escribe criaturas.json y
// universos.json directamente en el repositorio de GitHub.
// El token se pide una vez por dispositivo y se guarda solo en
// el navegador (localStorage). Nunca va escrito en el código.

const BESTIARIO_REPO = "marquezjavi/Bestiary";
const BESTIARIO_BRANCH = "main";

function bestiarioToken() {
  let token = localStorage.getItem("bestiario_github_token");
  if (!token) {
    token = prompt(
      "Para guardar cambios necesito tu token de GitHub.\n" +
      "Se guardará solo en este navegador, no en la web."
    );
    if (token) localStorage.setItem("bestiario_github_token", token.trim());
  }
  return token ? token.trim() : null;
}
window.bestiarioToken = bestiarioToken;
window.BESTIARIO_REPO = BESTIARIO_REPO;
window.BESTIARIO_BRANCH = BESTIARIO_BRANCH;

function b64EncodeUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
function b64DecodeUtf8(b64) {
  const bin = atob(b64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function leerJsonRepo(archivo) {
  // Leemos con la API de GitHub y no con raw.githubusercontent.com:
  // el CDN de "raw" cachea el JSON unos minutos y la web enseñaba
  // la lista antigua justo después de guardar una criatura.
  const api = `https://api.github.com/repos/${BESTIARIO_REPO}/contents/${archivo}?ref=${BESTIARIO_BRANCH}&t=${Date.now()}`;
  const headers = { Accept: "application/vnd.github.raw+json" };
  const token = localStorage.getItem("bestiario_github_token");
  if (token) headers.Authorization = `Bearer ${token.trim()}`;
  try {
    const res = await fetchOriginal(api, { headers, cache: "no-store" });
    if (res.ok) return res.json();
  } catch (e) { /* si la API falla, probamos la vía antigua */ }
  const url = `https://raw.githubusercontent.com/${BESTIARIO_REPO}/${BESTIARIO_BRANCH}/${archivo}?t=${Date.now()}`;
  const res = await fetchOriginal(url, { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo leer " + archivo);
  return res.json();
}

// Al volver atrás, algunos navegadores restauran la página tal cual
// estaba (sin volver a pedir las criaturas). En las páginas de
// consulta forzamos una recarga para ver siempre los datos nuevos.
window.addEventListener("pageshow", (e) => {
  if (e.persisted && /\/(listado|list_uni|web|index)?\.html$|\/$/.test(location.pathname)) {
    location.reload();
  }
});

// Lee el archivo con su SHA, aplica el cambio y lo guarda con un commit.
async function modificarJsonRepo(archivo, mensaje, mutador) {
  const token = bestiarioToken();
  if (!token) throw new Error("Sin token de GitHub no se puede guardar");
  const api = `https://api.github.com/repos/${BESTIARIO_REPO}/contents/${archivo}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json"
  };
  const getRes = await fetchOriginal(`${api}?ref=${BESTIARIO_BRANCH}`, { headers });
  if (!getRes.ok) throw new Error("GitHub no dejó leer " + archivo + " (" + getRes.status + ")");
  const meta = await getRes.json();
  const datos = JSON.parse(b64DecodeUtf8(meta.content));
  const resultado = mutador(datos);
  const putRes = await fetchOriginal(api, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: mensaje,
      content: b64EncodeUtf8(JSON.stringify(datos, null, 2)),
      sha: meta.sha,
      branch: BESTIARIO_BRANCH
    })
  });
  if (!putRes.ok) {
    if (putRes.status === 401 || putRes.status === 403) {
      localStorage.removeItem("bestiario_github_token");
    }
    throw new Error("GitHub no dejó guardar " + archivo + " (" + putRes.status + ")");
  }
  return resultado;
}

function respuestaJson(datos, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
function respuestaTexto(texto, status = 200) {
  return new Response(texto, { status });
}
function maxId(lista) {
  return lista.reduce((max, x) => (x.id && x.id > max ? x.id : max), 0);
}

const fetchOriginal = window.fetch.bind(window);

window.fetch = async function (input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
  const method = (init.method || "GET").toUpperCase();
  let ruta;
  try {
    ruta = new URL(url, location.href).pathname;
  } catch {
    return fetchOriginal(input, init);
  }
  // En GitHub Pages la ruta lleva el prefijo /Bestiary/; nos quedamos
  // con la parte final que coincide con las rutas del antiguo servidor.
  const es = (patron) => patron.test(ruta);

  try {
    if (method === "GET" && es(/\/api\/criaturas$/)) {
      return respuestaJson(await leerJsonRepo("criaturas.json"));
    }
    if (method === "GET" && es(/\/api\/universos$/)) {
      return respuestaJson(await leerJsonRepo("universos.json"));
    }
    if (method === "GET" && es(/\/max-id$/)) {
      const criaturas = await leerJsonRepo("criaturas.json");
      return respuestaJson({ maxId: maxId(criaturas) });
    }
    if (method === "GET" && es(/\/max-id-universos$/)) {
      const universos = await leerJsonRepo("universos.json");
      return respuestaJson({ maxId: maxId(universos) });
    }
    if (method === "POST" && es(/\/agregar-criatura$/)) {
      const nueva = JSON.parse(init.body);
      await modificarJsonRepo("criaturas.json", "Añadir criatura: " + (nueva.titulo || ""), (criaturas) => {
        if (!nueva.id || criaturas.some(c => c.id === nueva.id)) {
          nueva.id = maxId(criaturas) + 1;
        }
        criaturas.push(nueva);
      });
      return respuestaTexto("Criatura agregada con éxito");
    }
    if (method === "PUT" && es(/\/actualizar-criatura\/(\d+)$/)) {
      const id = parseInt(ruta.match(/\/actualizar-criatura\/(\d+)$/)[1]);
      const cambios = JSON.parse(init.body);
      let encontrada = false;
      await modificarJsonRepo("criaturas.json", "Actualizar criatura " + id, (criaturas) => {
        const i = criaturas.findIndex(c => c.id === id);
        if (i === -1) return;
        encontrada = true;
        criaturas[i] = {
          ...criaturas[i],
          ...cambios,
          contenido: Array.isArray(cambios.contenido) ? cambios.contenido : criaturas[i].contenido,
          id
        };
      });
      return encontrada
        ? respuestaTexto("Criatura actualizada con éxito")
        : respuestaTexto("Criatura no encontrada", 404);
    }
    if (method === "DELETE" && es(/\/eliminar-criatura\/(\d+)$/)) {
      const id = parseInt(ruta.match(/\/eliminar-criatura\/(\d+)$/)[1]);
      let encontrada = false;
      await modificarJsonRepo("criaturas.json", "Eliminar criatura " + id, (criaturas) => {
        const i = criaturas.findIndex(c => c.id === id);
        if (i === -1) return;
        encontrada = true;
        criaturas.splice(i, 1);
      });
      return encontrada
        ? respuestaJson({ mensaje: `Criatura con ID ${id} eliminada.` })
        : respuestaJson({ error: "Criatura no encontrada" }, 404);
    }
    if (method === "POST" && es(/\/agregar-universo$/)) {
      const nuevo = JSON.parse(init.body);
      await modificarJsonRepo("universos.json", "Añadir universo: " + (nuevo.nombre || ""), (universos) => {
        if (!nuevo.id || universos.some(u => u.id === nuevo.id)) {
          nuevo.id = maxId(universos) + 1;
        }
        universos.push(nuevo);
      });
      return respuestaTexto("Universo agregado con éxito");
    }
  } catch (err) {
    console.error(err);
    return respuestaTexto(String(err.message || err), 500);
  }

  return fetchOriginal(input, init);
};
