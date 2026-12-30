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

// Mensaje de error legible a partir de la respuesta de GitHub.
// Solo un 401 (token inválido o caducado) borra el token guardado:
// un 403 suele ser límite temporal de la API y no debe obligar a
// pegar el token otra vez.
async function errorGitHub(res, accion) {
  let detalle = "";
  try {
    const cuerpo = await res.clone().json();
    if (cuerpo && cuerpo.message) detalle = cuerpo.message;
  } catch (e) { /* respuesta sin JSON: nos quedamos con el código */ }

  if (res.status === 401) {
    localStorage.removeItem("bestiario_github_token");
    return new Error(
      accion + ": el token de GitHub no es válido o ha caducado (401). " +
      "Se ha borrado el guardado; al guardar de nuevo se te pedirá otro." +
      (detalle ? " GitHub dice: " + detalle : "")
    );
  }
  if (res.status === 403 || res.status === 429) {
    const restantes = res.headers.get("x-ratelimit-remaining");
    const esLimite = restantes === "0" || /rate limit/i.test(detalle);
    return new Error(
      accion + " (" + res.status + ")" +
      (esLimite
        ? ": límite temporal de peticiones de GitHub alcanzado. Espera unos minutos y reinténtalo; tu token sigue guardado."
        : ": GitHub ha rechazado la petición. Tu token sigue guardado.") +
      (detalle ? " GitHub dice: " + detalle : "")
    );
  }
  return new Error(
    accion + " (" + res.status + ")" + (detalle ? ". GitHub dice: " + detalle : "")
  );
}
window.errorGitHub = errorGitHub;

// === Caché corta de lecturas ===
// Navegar entre índice, universos y ficha ya no descarga el JSON
// completo cada vez: se reutiliza durante 30 segundos (memoria y
// sessionStorage). Al guardar cualquier cambio se invalida, así la
// siguiente lectura tras guardar es siempre fresca.
const CACHE_TTL_MS = 30000;
const cacheMemoria = new Map();    // archivo -> { t, datos }
const lecturasEnCurso = new Map(); // archivo -> Promise (deduplica)

function leerCache(archivo) {
  const enMemoria = cacheMemoria.get(archivo);
  if (enMemoria && Date.now() - enMemoria.t < CACHE_TTL_MS) {
    return structuredClone(enMemoria.datos);
  }
  try {
    const guardado = sessionStorage.getItem("bestiario_cache_" + archivo);
    if (guardado) {
      const { t, datos } = JSON.parse(guardado);
      if (Date.now() - t < CACHE_TTL_MS) {
        cacheMemoria.set(archivo, { t, datos });
        return structuredClone(datos);
      }
    }
  } catch (e) { /* sessionStorage no disponible: seguimos sin caché */ }
  return null;
}

function guardarCache(archivo, datos) {
  const entrada = { t: Date.now(), datos };
  cacheMemoria.set(archivo, entrada);
  try {
    sessionStorage.setItem("bestiario_cache_" + archivo, JSON.stringify(entrada));
  } catch (e) { /* si no cabe, queda solo la caché en memoria */ }
}

function invalidarCache(archivo) {
  cacheMemoria.delete(archivo);
  lecturasEnCurso.delete(archivo);
  try { sessionStorage.removeItem("bestiario_cache_" + archivo); } catch (e) {}
}

async function leerJsonRepoSinCache(archivo) {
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

async function leerJsonRepo(archivo) {
  const enCache = leerCache(archivo);
  if (enCache) return enCache;
  if (lecturasEnCurso.has(archivo)) {
    return structuredClone(await lecturasEnCurso.get(archivo));
  }
  const promesa = leerJsonRepoSinCache(archivo)
    .then(datos => {
      guardarCache(archivo, datos);
      return datos;
    })
    .finally(() => lecturasEnCurso.delete(archivo));
  lecturasEnCurso.set(archivo, promesa);
  return structuredClone(await promesa);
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
// El GET va con cache:"no-store" (y rompe-caché en la URL, como en la
// lectura): si el navegador sirviera la respuesta cacheada de antes del
// último guardado, el SHA sería viejo y GitHub rechazaría el PUT con
// 409 «does not match». Aun así, si llega un 409 (el archivo cambió
// entre la lectura y la escritura, p. ej. desde otro dispositivo), se
// reintenta una sola vez releyendo fresco y reaplicando el mutador
// sobre los datos nuevos. Los mutadores de abajo son seguros al
// reaplicarse: trabajan sobre la copia recién leída y recalculan los
// IDs, así que no duplican nada.
async function modificarJsonRepo(archivo, mensaje, mutador) {
  const token = bestiarioToken();
  if (!token) throw new Error("Sin token de GitHub no se puede guardar");
  const api = `https://api.github.com/repos/${BESTIARIO_REPO}/contents/${archivo}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json"
  };
  for (let intento = 0; intento < 2; intento++) {
    const getRes = await fetchOriginal(
      `${api}?ref=${BESTIARIO_BRANCH}&t=${Date.now()}`,
      { headers, cache: "no-store" }
    );
    if (!getRes.ok) throw await errorGitHub(getRes, "GitHub no dejó leer " + archivo);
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
    if (putRes.ok) {
      // Tras guardar, la siguiente lectura debe ser fresca sí o sí.
      invalidarCache(archivo);
      return resultado;
    }
    if (putRes.status === 409 && intento === 0) continue; // relectura fresca y un reintento
    throw await errorGitHub(putRes, "GitHub no dejó guardar " + archivo);
  }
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
    if (method === "POST" && es(/\/agregar-criatura$/)) {
      const nueva = JSON.parse(init.body);
      const id = await modificarJsonRepo("criaturas.json", "Añadir criatura: " + (nueva.titulo || ""), (criaturas) => {
        if (!nueva.id || criaturas.some(c => c.id === nueva.id)) {
          nueva.id = maxId(criaturas) + 1;
        }
        criaturas.push(nueva);
        return nueva.id;
      });
      return respuestaJson({ mensaje: "Criatura agregada con éxito", id });
    }
    if (method === "POST" && es(/\/agregar-criaturas$/)) {
      // Lote del modo JSON: una sola lectura, una sola escritura,
      // un solo commit. Los IDs se asignan sobre los datos recién
      // leídos, sin lectura previa de max-id.
      const lote = JSON.parse(init.body);
      if (!Array.isArray(lote) || lote.length === 0) {
        return respuestaTexto("El lote está vacío", 400);
      }
      const ids = await modificarJsonRepo(
        "criaturas.json",
        "Añadir " + lote.length + (lote.length === 1 ? " criatura" : " criaturas"),
        (criaturas) => {
          let siguiente = maxId(criaturas) + 1;
          const asignados = [];
          lote.forEach(nueva => {
            nueva.id = siguiente++;
            criaturas.push(nueva);
            asignados.push(nueva.id);
          });
          return asignados;
        }
      );
      return respuestaJson({
        mensaje: ids.length === 1
          ? "Criatura agregada con éxito"
          : "Criaturas agregadas con éxito",
        ids
      });
    }
    if (method === "PUT" && es(/\/actualizar-criatura\/(\d+)$/)) {
      const id = parseInt(ruta.match(/\/actualizar-criatura\/(\d+)$/)[1]);
      const cambios = JSON.parse(init.body);
      let encontrada = false;
      await modificarJsonRepo("criaturas.json", "Actualizar criatura " + id, (criaturas) => {
        encontrada = false; // el mutador puede reaplicarse tras un 409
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
        encontrada = false; // el mutador puede reaplicarse tras un 409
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
      const id = await modificarJsonRepo("universos.json", "Añadir universo: " + (nuevo.nombre || ""), (universos) => {
        if (!nuevo.id || universos.some(u => u.id === nuevo.id)) {
          nuevo.id = maxId(universos) + 1;
        }
        universos.push(nuevo);
        return nuevo.id;
      });
      return respuestaJson({ mensaje: "Universo agregado con éxito", id });
    }
  } catch (err) {
    console.error(err);
    return respuestaTexto(String(err.message || err), 500);
  }

  return fetchOriginal(input, init);
};

// === Capa de datos con nombre propio (Fase 2) ===
// El resto de páginas usa estas funciones en vez de llamar a las
// rutas falsas del antiguo servidor (/api/criaturas, etc.). Por
// debajo siguen siendo las mismas operaciones contra GitHub, con
// la misma caché de 30 s, el reintento ante 409 y el mismo manejo
// del token. La interceptación de fetch se conserva solo como
// compatibilidad; el código nuevo debe usar BestiarioDatos.
async function pedirDatos(ruta, init) {
  const res = await window.fetch(ruta, init);
  if (!res.ok) throw new Error(await res.text());
  const texto = await res.text();
  try { return JSON.parse(texto); } catch { return texto; }
}
window.BestiarioDatos = {
  leerCriaturas: () => pedirDatos("/api/criaturas"),
  leerUniversos: () => pedirDatos("/api/universos"),
  agregarCriatura: (criatura) => pedirDatos("/agregar-criatura", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(criatura)
  }),
  agregarCriaturas: (lote) => pedirDatos("/agregar-criaturas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lote)
  }),
  actualizarCriatura: (id, cambios) => pedirDatos(`/actualizar-criatura/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cambios)
  }),
  eliminarCriatura: (id) => pedirDatos(`/eliminar-criatura/${id}`, { method: "DELETE" }),
  agregarUniverso: (universo) => pedirDatos("/agregar-universo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(universo)
  })
};

// Texto comparable sin acentos ni mayúsculas, para buscar
// «pokemon» y encontrar «Pokémon» (Fase 2).
window.normalizarTexto = function (texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
};
