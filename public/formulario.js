// === Formulario de criatura compartido (Fase 2) ===
// Añadir y editar usan el mismo código: selector de universo con
// buscador (Choices.js en los dos), secciones extra, validación y
// mensajes en la propia página. Edit solo añade la precarga.

let universosFormulario = [];

// Rellena el selector de universos y activa el buscador.
// Si se pasa un valor que ya no existe en universos.json, se
// añade como opción «(ya no existe)» para no cambiarlo en silencio.
function rellenarUniversos(universos, valorActual) {
  universosFormulario = universos;
  const select = document.getElementById('universoSelect');
  select.replaceChildren();
  universos.forEach(u => {
    const opt = document.createElement('option');
    opt.value = u.nombre;
    opt.textContent = u.nombre;
    select.appendChild(opt);
  });
  if (valorActual && !universos.some(u => u.nombre === valorActual)) {
    const opt = document.createElement('option');
    opt.value = valorActual;
    opt.textContent = valorActual + ' (ya no existe)';
    select.appendChild(opt);
  }
  if (valorActual) select.value = valorActual;
  if (window.Choices && !select.classList.contains('choices-initialized')) {
    new Choices(select, {
      searchEnabled: true,
      shouldSort: false,
      itemSelectText: '',
      searchPlaceholderValue: 'Buscar universo…'
    });
    select.classList.add('choices-initialized');
  }
  return select;
}

// Mensaje en la propia página en vez de alert() cuando se puede.
function mostrarMensaje(texto, tipo, idMensaje) {
  const el = document.getElementById(idMensaje || 'mensaje');
  if (!el) { alert(texto); return; }
  el.textContent = texto;
  el.className = 'mensaje-formulario' + (tipo ? ' ' + tipo : '');
  el.hidden = !texto;
  if (texto) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// --- Secciones extra ---
let contadorSecciones = 0;

function agregarSeccionFormulario(texto, imagen) {
  const contenedor = document.getElementById('secciones-dinamicas');
  const div = document.createElement('div');
  div.classList.add('seccion-extra');
  div.draggable = true;

  const etiquetaTexto = document.createElement('label');
  etiquetaTexto.textContent = 'Texto de la sección';
  const inputTexto = document.createElement('textarea');
  inputTexto.placeholder = 'Texto de la sección';
  inputTexto.value = texto || '';
  inputTexto.classList.add('extra-texto');
  inputTexto.name = 'texto' + contadorSecciones;

  const etiquetaImagen = document.createElement('label');
  etiquetaImagen.textContent = 'URL de imagen';
  const inputImagen = document.createElement('input');
  inputImagen.type = 'text';
  inputImagen.placeholder = 'URL de imagen';
  inputImagen.value = imagen || '';
  inputImagen.classList.add('extra-imagen');
  inputImagen.name = 'imagen' + contadorSecciones;

  const btnSubir = document.createElement('button');
  btnSubir.type = 'button';
  btnSubir.textContent = '↑ Subir sección';
  btnSubir.setAttribute('aria-label', 'Mover sección hacia arriba');
  btnSubir.addEventListener('click', () => {
    const anterior = div.previousElementSibling;
    if (anterior) contenedor.insertBefore(div, anterior);
  });

  const btnBajar = document.createElement('button');
  btnBajar.type = 'button';
  btnBajar.textContent = '↓ Bajar sección';
  btnBajar.setAttribute('aria-label', 'Mover sección hacia abajo');
  btnBajar.addEventListener('click', () => {
    const siguiente = div.nextElementSibling;
    if (siguiente) contenedor.insertBefore(siguiente, div);
  });

  const btnEliminar = document.createElement('button');
  btnEliminar.type = 'button';
  btnEliminar.textContent = '❌ Eliminar sección';
  btnEliminar.classList.add('eliminar-seccion');
  btnEliminar.addEventListener('click', () => div.remove());

  div.addEventListener('dragstart', () => div.classList.add('dragging'));
  div.addEventListener('dragend', () => div.classList.remove('dragging'));

  div.append(etiquetaTexto, inputTexto, etiquetaImagen, inputImagen, btnSubir, btnBajar, btnEliminar);
  contenedor.appendChild(div);
  if (window.activarBotonSubida) activarBotonSubida(inputImagen);
  contadorSecciones++;
  return div;
}

// Un solo listener de arrastre para todo el contenedor (antes se
// añadía uno por sección). En móvil se reordena con ↑ / ↓.
function activarArrastreSecciones() {
  const contenedor = document.getElementById('secciones-dinamicas');
  if (!contenedor || contenedor.dataset.arrastre) return;
  contenedor.dataset.arrastre = '1';
  contenedor.addEventListener('dragover', e => {
    e.preventDefault();
    const dragging = contenedor.querySelector('.dragging');
    if (!dragging) return;
    const despues = [...contenedor.querySelectorAll('.seccion-extra:not(.dragging)')].find(el => {
      const caja = el.getBoundingClientRect();
      return e.clientY < caja.top + caja.height / 2;
    });
    if (despues) contenedor.insertBefore(dragging, despues);
    else contenedor.appendChild(dragging);
  });
}

function recogerSecciones() {
  return Array.from(document.querySelectorAll('#secciones-dinamicas .seccion-extra'))
    .map(div => {
      const bloque = {};
      const texto = div.querySelector('.extra-texto').value.trim();
      const imagen = div.querySelector('.extra-imagen').value.trim();
      if (texto) bloque.texto = texto;
      if (imagen) bloque.imagen = imagen;
      return bloque;
    })
    .filter(b => Object.keys(b).length > 0);
}

function leerFormularioCriatura() {
  const valor = id => document.getElementById(id).value.trim();
  return {
    titulo: valor('titulo'),
    universo: valor('universoSelect'),
    especie: valor('especie'),
    habitat: valor('habitat'),
    altura: valor('altura'),
    rasgos: valor('rasgos'),
    descripcion1: valor('descripcion1'),
    descripcion2: valor('descripcion2'),
    imagen: valor('imagen'),
    imagen2: valor('imagen2') || null,
    contenido: recogerSecciones()
  };
}

const CAMPOS_OBLIGATORIOS = [
  ['titulo', 'Título'], ['universo', 'Universo'], ['especie', 'Especie'],
  ['habitat', 'Hábitat'], ['altura', 'Altura'], ['rasgos', 'Rasgos'],
  ['descripcion1', 'Descripción 1'], ['descripcion2', 'Descripción 2'],
  ['imagen', 'Imagen principal']
];

function esUrlImagenValida(url) {
  return /^https?:\/\/\S+$/i.test(String(url || '').trim());
}

// Validación de esquema (Fase 2): campos obligatorios, universo
// existente y URLs de imagen válidas. Devuelve el primer error
// encontrado o null si todo está bien.
function validarCriatura(criatura, universos) {
  for (const [campo, nombre] of CAMPOS_OBLIGATORIOS) {
    if (!String(criatura[campo] || '').trim()) return 'Falta el campo «' + nombre + '».';
  }
  if (universos && universos.length &&
      !universos.some(u => u.nombre === criatura.universo)) {
    return 'El universo «' + criatura.universo + '» no existe. Créalo primero en «Crear Universo».';
  }
  if (!esUrlImagenValida(criatura.imagen)) {
    return 'La URL de la imagen principal no es válida (debe empezar por http:// o https://).';
  }
  if (criatura.imagen2 && !esUrlImagenValida(criatura.imagen2)) {
    return 'La URL de la imagen secundaria no es válida.';
  }
  for (const seccion of (criatura.contenido || [])) {
    if (seccion.imagen && !esUrlImagenValida(seccion.imagen)) {
      return 'Una sección extra tiene una URL de imagen no válida.';
    }
  }
  return null;
}

// Aviso (no bloqueo) si ya hay otra criatura con el mismo título
// en el mismo universo.
function hayDuplicada(criatura, existentes, idExcluir) {
  const titulo = normalizarTexto(criatura.titulo);
  return (existentes || []).some(c =>
    String(c.id) !== String(idExcluir) &&
    c.universo === criatura.universo &&
    normalizarTexto(c.titulo) === titulo
  );
}

window.rellenarUniversos = rellenarUniversos;
window.mostrarMensaje = mostrarMensaje;
window.agregarSeccionFormulario = agregarSeccionFormulario;
window.activarArrastreSecciones = activarArrastreSecciones;
window.recogerSecciones = recogerSecciones;
window.leerFormularioCriatura = leerFormularioCriatura;
window.validarCriatura = validarCriatura;
window.hayDuplicada = hayDuplicada;
