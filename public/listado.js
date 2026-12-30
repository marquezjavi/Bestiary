const filtroInput = document.getElementById('filtro');
const listaUniversosDiv = document.getElementById('lista-universos');
const btnCargarMas = document.getElementById('cargar-mas');
const btnAlternarVista = document.getElementById('alternar-vista');
const btnReinicio = document.getElementById('reinicio');
let criaturas = [];
let gruposActuales = {};          // <— mapa clave -> array de criaturas (universo o letra)
let universosOrdenados = [];      // <— claves ordenadas (universos o letras)
let universosMostrados = 2;       // número de bloques visibles
let modoVista = 'universo';       // 'universo' | 'alfabeto' | 'especie'

let mapaTiposUniversos = {};      // cache: nombreUniverso -> tipo

function textoContadorCriaturas(cantidad) {
  return cantidad + (cantidad === 1 ? ' criatura' : ' criaturas');
}

// Carga las criaturas desde el servidor.
// Criaturas y universos se piden una sola vez cada uno, en paralelo:
// la misma respuesta de universos sirve para resolver ?universo= /
// ?tipo= y para el mapa de tipos (antes se pedía dos veces).
const estadoDiv = document.getElementById('estado');
function mostrarEstado(html, esError) {
  if (!estadoDiv) return;
  estadoDiv.innerHTML = html || '';
  estadoDiv.className = 'estado' + (esError ? ' estado-error' : '');
  estadoDiv.hidden = !html;
  const btn = estadoDiv.querySelector('button');
  if (btn) btn.addEventListener('click', () => location.reload());
}

async function cargarCriaturas() {
  mostrarEstado('Cargando criaturas…');
  try {
    const [listaCriaturas, universos] = await Promise.all([
      BestiarioDatos.leerCriaturas(),
      BestiarioDatos.leerUniversos()
    ]);
    criaturas = listaCriaturas;
    universos.forEach(u => {
      mapaTiposUniversos[u.nombre] = u.tipo;
    });

    const urlParams = new URLSearchParams(window.location.search);
    const universoId = urlParams.get('universo');
    const tipoUniverso = urlParams.get('tipo');

    if (universoId) {
      const universoObj = universos.find(u => String(u.id) === String(universoId));
      if (universoObj) {
        criaturas = criaturas.filter(c => c.universo === universoObj.nombre);

        const titulo = document.getElementById('titulo-pagina');
        if (titulo) titulo.textContent = `Criaturas del universo: ${universoObj.nombre}`;
      } else {
        console.warn("No se encontró universo con id:", universoId);
      }
    } 
    else if (tipoUniverso) {
      const universosFiltrados = universos.filter(
        u => u.tipo.toLowerCase() === tipoUniverso.toLowerCase()
      );

      if (universosFiltrados.length > 0) {
        const nombresUniversos = universosFiltrados.map(u => u.nombre);

        criaturas = criaturas.filter(c => nombresUniversos.includes(c.universo));

        const titulo = document.getElementById('titulo-pagina');
        if (titulo) titulo.textContent = `Criaturas de universos tipo: ${tipoUniverso}`;
      } else {
        console.warn("No se encontró ningún universo con tipo:", tipoUniverso);
      }
    } 
    else {
      btnReinicio.style.display = 'none';
    }

    criaturas.forEach(c => {
      c._busqueda = [c.titulo, c.universo, c.especie, c.habitat].map(normalizarTexto);
    });
    mostrarEstado('');
    ordenarYMostrar();
  } catch (err) {
    mostrarEstado('Error cargando criaturas. Revisa tu conexión.' +
      '<button type="button">Reintentar</button>', true);
    console.error(err);
  }
}

// 🔍 Eliminar por parámetro ?del=ID — SOLO con confirmación explícita.
// Antes, visitar la URL con el token guardado borraba directamente.
// Ahora se busca la criatura, se pide confirmación con su nombre y,
// si se cancela, no se toca nada.
async function eliminarPorUrl(id) {
  try {
    const lista = await BestiarioDatos.leerCriaturas();
    const criatura = lista.find(c => String(c.id) === String(id));
    if (!criatura) {
      alert('No existe ninguna criatura con ID ' + id + '. No se ha eliminado nada.');
      window.location.href = 'listado.html';
      return;
    }
    const confirmado = confirm(
      '¿Seguro que quieres eliminar «' + criatura.titulo + '» (ID ' + criatura.id + ')?\n' +
      'Esta acción no se puede deshacer desde la web.'
    );
    if (!confirmado) {
      window.location.href = 'listado.html';
      return;
    }
    await BestiarioDatos.eliminarCriatura(id);
    alert('«' + criatura.titulo + '» eliminada.');
    window.location.href = 'listado.html';
  } catch (err) {
    alert('Error al eliminar: ' + (err.message || err));
    console.error(err);
    window.location.href = 'listado.html';
  }
}

// 🔹 Agrupar por universo (unitarios juntos)
function agruparPorUniverso() {
  const grupos = {};
  criaturas.forEach(c => {
    const universo = c.universo || 'Sin universo';
    const tipo = mapaTiposUniversos[universo];

    // Si es unitario, todos al bloque "Unitario"
    const clave = (tipo === "Unitario") ? "Universos Unitarios" : universo;

    if (!grupos[clave]) grupos[clave] = [];
    grupos[clave].push(c);
  });
  return grupos;
}

// Agrupar por primera letra del título
function agruparPorLetra() {
  const grupos = {};
  criaturas.forEach(c => {
    const titulo = c.titulo || '';
    const letra = titulo ? titulo.charAt(0).toUpperCase() : '#';
    const clave = /[A-ZÁÉÍÓÚÑ]/i.test(letra) ? letra.normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toUpperCase() : '#';
    if (!grupos[clave]) grupos[clave] = [];
    grupos[clave].push(c);
  });
  return grupos;
}

// --- NUEVO: agrupar por especie ---
function agruparPorEspecie() {
  const grupos = {};
  criaturas.forEach(c => {
    const especies = (c.especie || "Sin especie")
      .split(",")                        // dividir por coma
      .map(e => e.trim())                 // limpiar espacios
      .filter(e => e.length > 0);         // quitar vacíos

    especies.forEach(especie => {
      if (!grupos[especie]) grupos[especie] = [];
      grupos[especie].push(c);
    });
  });
  return grupos;
}

// Decide cómo agrupar y ordena claves
function ordenarYMostrar() {
  if (modoVista === 'universo') {
    gruposActuales = agruparPorUniverso();
  } else if (modoVista === 'alfabeto') {
    gruposActuales = agruparPorLetra();
  } else if (modoVista === 'especie') {
    gruposActuales = agruparPorEspecie();
  }

  universosOrdenados = Object.keys(gruposActuales).sort((a, b) => {
    // En modo alfabeto, manda '#' al final
    if (modoVista === 'alfabeto') {
      if (a === '#') return 1;
      if (b === '#') return -1;
    }
    return a.localeCompare(b, 'es', { sensitivity: 'base' });
  });

  mostrarUniversos();
}

function coincideFiltro(c, palabrasFiltro) {
  const campos = c._busqueda || [c.titulo, c.universo, c.especie, c.habitat].map(normalizarTexto);
  return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
}

function mostrarUniversos() {
  const filtroTexto = normalizarTexto(filtroInput.value);
  const palabrasFiltro = filtroTexto === '' ? [] : filtroTexto.split(/\s+/);
  listaUniversosDiv.innerHTML = '';
  const todasFiltradas = criaturas.filter(c => coincideFiltro(c, palabrasFiltro));
  const contadorDiv = document.getElementById('contador-global');
  contadorDiv.textContent =
    `Mostrando ${textoContadorCriaturas(todasFiltradas.length)} de ${criaturas.length}`;
  if (todasFiltradas.length === 0) {
    mostrarEstado('Ninguna criatura coincide con ese filtro.');
    btnCargarMas.style.display = 'none';
    return;
  }
  mostrarEstado('');
  const clavesConCriaturas = universosOrdenados.filter(clave =>
    (gruposActuales[clave] || []).some(c => coincideFiltro(c, palabrasFiltro)));
  const clavesAMostrar = clavesConCriaturas.slice(0, universosMostrados);
  clavesAMostrar.forEach(clave => {
    const lista = (gruposActuales[clave] || [])
      .filter(c => coincideFiltro(c, palabrasFiltro))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' }));
    if (lista.length === 0) return;
    const divUniverso = document.createElement('div');
    divUniverso.classList.add('universo-group');
    const h2 = document.createElement('h2');
    h2.classList.add('universo-title');
    h2.textContent = `${clave} (${textoContadorCriaturas(lista.length)})`;
    divUniverso.appendChild(h2);
    const ul = document.createElement('ul');
    ul.classList.add('criaturas-list');
    lista.forEach(c => {
      const li = document.createElement('li');
      const enlace = document.createElement('a');
      enlace.href = `web.html?id=${encodeURIComponent(c.id)}`;
      enlace.textContent = c.titulo;
      li.appendChild(enlace);
      ul.appendChild(li);
    });
    divUniverso.appendChild(ul);
    listaUniversosDiv.appendChild(divUniverso);
  });
  btnCargarMas.style.display = (universosMostrados >= clavesConCriaturas.length) ? 'none' : 'inline-block';
}

// ——— Eventos ———
filtroInput.addEventListener('input', () => {
  universosMostrados = universosOrdenados.length;
  mostrarUniversos();
});

btnCargarMas.addEventListener('click', () => {
  
    if (modoVista === 'especie') {
     universosMostrados += 4;
    } else {
     universosMostrados += 2;
    }
  mostrarUniversos();
});

// Cambiar texto y ciclo del botón
if (btnAlternarVista) {
  btnAlternarVista.textContent = 'Vista: Universos';
  btnAlternarVista.addEventListener('click', () => {
    if (modoVista === 'universo') {
      modoVista = 'alfabeto';
      btnAlternarVista.textContent = 'Vista: Alfabeto';
    } else if (modoVista === 'alfabeto') {
      modoVista = 'especie';
      btnAlternarVista.textContent = 'Vista: Especies';
    } else {
      modoVista = 'universo';
      btnAlternarVista.textContent = 'Vista: Universos';
    }
    // reset de bloques según el modo
    if (modoVista === 'especie') {
      universosMostrados = 5;
    } else {
      universosMostrados = 2;
    }
    ordenarYMostrar();
  });
}

// Inicializa: si viene ?del=ID se gestiona el borrado (con
// confirmación) y no se carga el índice hasta resolverlo.
const idAEliminar = new URLSearchParams(window.location.search).get('del');
if (idAEliminar) {
  eliminarPorUrl(idAEliminar);
} else {
  cargarCriaturas();
}
