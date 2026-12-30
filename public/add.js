const formulario = document.getElementById('formulario');
const modoJSONDiv = document.getElementById('modoJSON');
const toggleModoBtn = document.getElementById('toggleModo');
const jsonInput = document.getElementById('jsonInput');
const enviarJsonBtn = document.getElementById('enviarJson');

let modoFormulario = true;
let guardando = false;
let universos = [];

async function cargarUniversos() {
  try {
    universos = await BestiarioDatos.leerUniversos();
    rellenarUniversos(universos);
  } catch (error) {
    console.error('Error al cargar universos:', error);
    mostrarMensaje('No se pudieron cargar los universos. Revisa tu conexión y recarga la página.', 'error');
  }
}

toggleModoBtn.addEventListener('click', () => {
  modoFormulario = !modoFormulario;
  formulario.style.display = modoFormulario ? 'block' : 'none';
  modoJSONDiv.style.display = modoFormulario ? 'none' : 'block';
  toggleModoBtn.textContent = modoFormulario ? 'Cambiar a modo JSON' : 'Cambiar a modo formulario';
});

// === Envío modo formulario ===
formulario.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (guardando) return;

  const nuevaCriatura = leerFormularioCriatura();
  const error = validarCriatura(nuevaCriatura, universos);
  if (error) { mostrarMensaje(error, 'error'); return; }

  try {
    const existentes = await BestiarioDatos.leerCriaturas();
    if (hayDuplicada(nuevaCriatura, existentes) &&
        !confirm('Ya existe «' + nuevaCriatura.titulo + '» en ' + nuevaCriatura.universo +
                 '. ¿Añadirla igualmente?')) {
      return;
    }
  } catch (err) { /* si no se puede comprobar, el guardado dirá */ }

  const btnGuardar = formulario.querySelector('[type="submit"]');
  guardando = true;
  if (btnGuardar) btnGuardar.disabled = true;
  mostrarMensaje('Guardando…');
  try {
    await BestiarioDatos.agregarCriatura(nuevaCriatura);
    mostrarMensaje('Criatura añadida con éxito', 'ok');
    formulario.reset();
    document.getElementById('secciones-dinamicas').replaceChildren();
  } catch (error) {
    mostrarMensaje('Error al añadir criatura: ' + (error.message || error), 'error');
    console.error(error);
  } finally {
    guardando = false;
    if (btnGuardar) btnGuardar.disabled = false;
  }
});

// === Envío modo JSON ===
enviarJsonBtn.addEventListener('click', async () => {
  const texto = jsonInput.value.trim();
  if (!texto) { mostrarMensaje('El campo JSON está vacío.', 'error', 'mensaje-json'); return; }

  let objetos;
  try {
    objetos = JSON.parse(texto);
    if (!Array.isArray(objetos)) objetos = [objetos];
  } catch {
    mostrarMensaje('JSON inválido.', 'error', 'mensaje-json');
    return;
  }

  // Validación completa de todo el lote antes de guardar nada:
  // si un objeto está mal, no entra ninguno.
  for (let i = 0; i < objetos.length; i++) {
    const obj = objetos[i];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      mostrarMensaje('El elemento ' + (i + 1) + ' del JSON no es una criatura. No se ha añadido ninguna.', 'error', 'mensaje-json');
      return;
    }
    delete obj.id; // el ID lo asigna el guardado
    obj.contenido = Array.isArray(obj.contenido) ? obj.contenido : [];
    const error = validarCriatura(obj, universos);
    if (error) {
      mostrarMensaje('Criatura ' + (i + 1) + ' del JSON: ' + error + ' No se ha añadido ninguna.', 'error', 'mensaje-json');
      return;
    }
  }

  if (guardando) return;
  guardando = true;
  enviarJsonBtn.disabled = true;
  mostrarMensaje('Guardando…', '', 'mensaje-json');
  try {
    const resultado = await BestiarioDatos.agregarCriaturas(objetos);
    const cantidad = resultado.ids.length;
    mostrarMensaje((cantidad === 1
                     ? 'Criatura añadida con éxito: 1 (ID '
                     : 'Criaturas añadidas con éxito: ' + cantidad + ' (IDs ') +
                   resultado.ids.join(', ') + ').', 'ok', 'mensaje-json');
    jsonInput.value = '';
  } catch (error) {
    mostrarMensaje('Error al enviar criaturas: ' + (error.message || error), 'error', 'mensaje-json');
    console.error(error);
  } finally {
    guardando = false;
    enviarJsonBtn.disabled = false;
  }
});

document.getElementById('agregar-seccion').addEventListener('click', () => {
  agregarSeccionFormulario();
});

window.addEventListener('DOMContentLoaded', () => {
  cargarUniversos();
  activarArrastreSecciones();
  inicializarSubida(['imagen', 'imagen2']);
});
