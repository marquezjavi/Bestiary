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

// Cargar tipos de universos (solo una vez)
async function cargarMapaTiposUniversos() {
  if (Object.keys(mapaTiposUniversos).length > 0) return; // ya está cargado

  const res = await fetch('/api/universos');
  const universos = await res.json();
  universos.forEach(u => {
    mapaTiposUniversos[u.nombre] = u.tipo;
  });
}

// Carga las criaturas desde el servidor
async function cargarCriaturas() {
  try {
    const res = await fetch('/api/criaturas');
    criaturas = await res.json();

    const urlParams = new URLSearchParams(window.location.search);
    const universoId = urlParams.get('universo');
    const tipoUniverso = urlParams.get('tipo');

    if (universoId) {
      const resUniversos = await fetch('/api/universos');
      const universos = await resUniversos.json();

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
      const resUniversos = await fetch('/api/universos');
      const universos = await resUniversos.json();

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

    // 👇 aquí cargamos los tipos de universos antes de agrupar
    await cargarMapaTiposUniversos();
    ordenarYMostrar();
  } catch (err) {
    listaUniversosDiv.textContent = 'Error cargando criaturas.';
    console.error(err);
  }
}

// 🔍 Eliminar por parámetro ?del=ID
const urlParams = new URLSearchParams(window.location.search);
const idAEliminar = urlParams.get('del');
if (idAEliminar) eliminarPorUrl(idAEliminar);

function eliminarPorUrl(id) {
  fetch(`/eliminar-criatura/${id}`, { method: 'DELETE' })
    .then(res => {
      if (!res.ok) throw new Error('No se pudo eliminar');
      return res.json();
    })
    .then(() => window.location.href = 'listado.html')
    .catch(err => {
      alert('Error al eliminar criatura desde URL');
      console.error(err);
      window.location.href = 'listado.html';
    });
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

// Renderiza usando gruposActuales + universosOrdenados
function mostrarUniversos() {
  const filtroTexto = filtroInput.value.toLowerCase().trim();
  const palabrasFiltro = filtroTexto === '' ? [] : filtroTexto.split(/\s+/);

  listaUniversosDiv.innerHTML = '';

  const todasFiltradas = criaturas.filter(c => {
    const campos = [
      c.titulo?.toLowerCase() || '',
      c.universo?.toLowerCase() || '',
      c.especie?.toLowerCase() || '',
      c.habitat?.toLowerCase() || ''
    ];
    return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
  });

  const contadorDiv = document.getElementById('contador-global');
  if (todasFiltradas.length === 1) {
    contadorDiv.textContent = `Mostrando ${todasFiltradas.length} criatura de ${criaturas.length}`;
  } else {
    contadorDiv.textContent = `Mostrando ${todasFiltradas.length} criaturas de ${criaturas.length}`;
  }

  const clavesConCriaturas = universosOrdenados.filter(clave => {
    const lista = gruposActuales[clave] || [];
    return lista.some(c => {
      const campos = [
        c.titulo?.toLowerCase() || '',
        c.universo?.toLowerCase() || '',
        c.especie?.toLowerCase() || '',
        c.habitat?.toLowerCase() || ''
      ];
      return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
    });
  });

  const clavesAMostrar = clavesConCriaturas.slice(0, universosMostrados);

  clavesAMostrar.forEach(clave => {
    const lista = (gruposActuales[clave] || []).filter(c => {
      const campos = [
        c.titulo?.toLowerCase() || '',
        c.universo?.toLowerCase() || '',
        c.especie?.toLowerCase() || '',
        c.habitat?.toLowerCase() || ''
      ];
      return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
    }).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' }));

    if (lista.length === 0) return;

    const divUniverso = document.createElement('div');
    divUniverso.classList.add('universo-group');

    const h2 = document.createElement('div');
    h2.classList.add('universo-title');
    h2.textContent = `${clave} (${lista.length} criaturas)`;
    divUniverso.appendChild(h2);

    const ul = document.createElement('ul');
    ul.classList.add('criaturas-list');

    lista.forEach(c => {
      const li = document.createElement('li');
      li.textContent = c.titulo;
      li.addEventListener('click', () => {
        window.location.href = `web.html?id=${encodeURIComponent(c.id)}`;
      });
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

// Inicializa
cargarCriaturas();
