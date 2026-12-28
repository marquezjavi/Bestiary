const listaTiposDiv = document.getElementById("listaTipos");
const filtroInput = document.getElementById("filtroInput");
const cargarMasBtn = document.getElementById("cargar-mas");
const toggleVistaBtn = document.getElementById("alternar-vista");

let universos = [];
let tiposOrdenados = [];
let tiposFiltrados = [];
let indiceCarga = 0;
const GRUPOS_POR_CARGA = 5;

let vistaPorTipo = true; // 👈 por defecto agrupamos por tipo

// Cargar universos.json
async function cargarUniversos() {
  try {
    const res = await fetch("/api/universos");
    if (!res.ok) throw new Error("No se pudo cargar universos.json");
    universos = await res.json();

    // Obtener tipos únicos ordenados
    const tipos = [...new Set(universos.map(u => u.tipo))];
    tiposOrdenados = tipos.sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));

    aplicarFiltro();
  } catch (err) {
    console.error("Error cargando universos:", err);
  }
}

function aplicarFiltro() {
  const filtroTexto = filtroInput.value.toLowerCase().trim();
  const palabrasFiltro = filtroTexto === "" ? [] : filtroTexto.split(/\s+/);

  if (vistaPorTipo) {
    // agrupar por tipo
    tiposFiltrados = tiposOrdenados.filter(tipo => {
      return universos.some(u => {
        if (u.tipo !== tipo) return false;
        const campos = [
          u.nombre?.toLowerCase() || "",
          u.tipo?.toLowerCase() || "",
          ...(u.tematicas?.map(t => t.toLowerCase()) || [])
        ];
        return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
      });
    });
  } else {
    // agrupar por primera letra del nombre
    const letras = [...new Set(universos.map(u => u.nombre[0].toUpperCase()))];
    tiposFiltrados = letras.sort();
  }

  indiceCarga = 0;
  listaTiposDiv.innerHTML = "";
  mostrarMas();
}

function mostrarMas() {
  const fin = Math.min(indiceCarga + GRUPOS_POR_CARGA, tiposFiltrados.length);

  for (let i = indiceCarga; i < fin; i++) {
    const clave = tiposFiltrados[i];

    let lista;
    if (vistaPorTipo) {
      lista = universos.filter(u => u.tipo === clave).filter(filtrarUniverso);
    } else {
      lista = universos.filter(u => u.nombre[0].toUpperCase() === clave).filter(filtrarUniverso);
    }

    if (lista.length === 0) continue;

    const divGroup = document.createElement("div");
    divGroup.classList.add("tipo-group");

    const h2 = document.createElement("div");
    h2.classList.add("tipo-title");

    // Crear enlace al listado filtrado por tipo
    const link = document.createElement("a");
    link.href = `listado.html?tipo=${encodeURIComponent(clave)}`;
    link.textContent = vistaPorTipo
      ? `${clave} (${lista.length} universos)`
      : `${clave} (${lista.length})`;
    link.style.cursor = "pointer";
    link.style.textDecoration = "none"; // opcional, quitar subrayado
    link.style.color = "inherit";       // opcional, mantener estilo actual

    h2.appendChild(link);

    divGroup.appendChild(h2);

    const ul = document.createElement("ul");
    ul.classList.add("universos-list");

    lista.forEach(u => {
      const li = document.createElement("li");
      li.textContent = u.nombre;
      li.addEventListener("click", () => {
        window.location.href = `listado.html?universo=${encodeURIComponent(u.id)}`;
      });
      ul.appendChild(li);
    });

    divGroup.appendChild(ul);
    listaTiposDiv.appendChild(divGroup);
  }

  indiceCarga = fin;
  cargarMasBtn.style.display = indiceCarga < tiposFiltrados.length ? "block" : "none";
}

function filtrarUniverso(u) {
  const filtroTexto = filtroInput.value.toLowerCase().trim();
  if (!filtroTexto) return true;
  const palabrasFiltro = filtroTexto.split(/\s+/);
  const campos = [
    u.nombre?.toLowerCase() || "",
    u.tipo?.toLowerCase() || "",
    ...(u.tematicas?.map(t => t.toLowerCase()) || [])
  ];
  return palabrasFiltro.every(p => campos.some(campo => campo.includes(p)));
}

// Eventos
filtroInput.addEventListener("input", aplicarFiltro);
cargarMasBtn.addEventListener("click", mostrarMas);
toggleVistaBtn.addEventListener("click", () => {
  vistaPorTipo = !vistaPorTipo;
  toggleVistaBtn.textContent = vistaPorTipo ? "Vista alfabética" : "Vista por tipo";
  aplicarFiltro();
});

// Inicializar
window.addEventListener("DOMContentLoaded", cargarUniversos);
