const formulario = document.getElementById('formulario');
const modoJSONDiv = document.getElementById('modoJSON');
const toggleModoBtn = document.getElementById('toggleModo');
const jsonInput = document.getElementById('jsonInput');
const enviarJsonBtn = document.getElementById('enviarJson');

let modoFormulario = true; // Por defecto modo formulario
let contadorSecciones = 0;

// === UNIVERSOS ===
async function cargarUniversos() {
  try {
    const res = await fetch('/api/universos');
    if (!res.ok) throw new Error('No se pudo cargar el JSON de universos');
    const universos = await res.json();

    const select = document.getElementById('universoSelect');

    // Limpia opciones antiguas
    select.innerHTML = "";

    universos.forEach(u => {
      const option = document.createElement('option');
      option.value = u.nombre;
      option.textContent = u.nombre;
      select.appendChild(option);
    });

    // 👇 Activa Choices.js en el select (solo una vez)
    if (!select.classList.contains("choices-initialized")) {
      new Choices(select, {
        searchEnabled: true,   // activa el buscador
        shouldSort: false,     // mantiene el orden del JSON
        itemSelectText: ''     // quita el texto de ayuda
      });
      select.classList.add("choices-initialized");
    }

  } catch (error) {
    console.error('Error al cargar universos:', error);
  }
}

// Alternar formulario / JSON
toggleModoBtn.addEventListener('click', () => {
  modoFormulario = !modoFormulario;
  if (modoFormulario) {
    formulario.style.display = 'block';
    modoJSONDiv.style.display = 'none';
    toggleModoBtn.textContent = 'Cambiar a modo JSON';
  } else {
    formulario.style.display = 'none';
    modoJSONDiv.style.display = 'block';
    toggleModoBtn.textContent = 'Cambiar a modo formulario';
  }
});

// === Obtener ID siguiente ===
async function obtenerSiguienteId() {
  try {
    const res = await fetch('/max-id');
    if (res.ok) {
      const data = await res.json();
      return data.maxId + 1;
    } else {
      return 1;
    }
  } catch {
    return 1;
  }
}

// === Envío modo formulario ===
formulario.addEventListener('submit', async (e) => {
  e.preventDefault();
  const siguienteId = await obtenerSiguienteId();

  const nuevaCriatura = {
    id: siguienteId,
    titulo: document.getElementById('titulo').value.trim(),
    universo: document.getElementById('universoSelect').value.trim(),
    especie: document.getElementById('especie').value.trim(),
    habitat: document.getElementById('habitat').value.trim(),
    altura: document.getElementById('altura').value.trim(),
    rasgos: document.getElementById('rasgos').value.trim(),
    descripcion1: document.getElementById('descripcion1').value.trim(),
    descripcion2: document.getElementById('descripcion2').value.trim(),
    imagen: document.getElementById('imagen').value.trim(),
    imagen2: document.getElementById('imagen2').value.trim() || null
  };

  // Contenido adicional
  const contenido = [];
  document.querySelectorAll('#secciones-dinamicas .seccion-extra').forEach(seccion => {
    const texto = seccion.querySelector('textarea').value.trim();
    const imagen = seccion.querySelector('input').value.trim();
    const bloque = {};
    if (texto) bloque.texto = texto;
    if (imagen) bloque.imagen = imagen;
    if (Object.keys(bloque).length > 0) contenido.push(bloque);
  });
  nuevaCriatura.contenido = contenido;

  try {
    const respuesta = await fetch('/agregar-criatura', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nuevaCriatura)
    });
    if (respuesta.ok) {
      alert('Criatura añadida con éxito');
      formulario.reset();
    } else {
      alert('Error al añadir criatura');
    }
  } catch (error) {
    alert('Error de conexión con el servidor');
    console.error(error);
  }
});

// === Envío modo JSON ===
enviarJsonBtn.addEventListener('click', async () => {
  const texto = jsonInput.value.trim();
  if (!texto) {
    alert('El campo JSON está vacío.');
    return;
  }

  let objetos;
  try {
    objetos = JSON.parse(texto);
    if (!Array.isArray(objetos)) objetos = [objetos];
  } catch {
    alert('JSON inválido.');
    return;
  }

  try {
    let siguienteId = await obtenerSiguienteId();
    for (const obj of objetos) {
      obj.id = siguienteId++;
      const resp = await fetch('/agregar-criatura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(obj)
      });
      if (!resp.ok) {
        alert('Error al añadir alguna criatura.');
        return;
      }
    }
    alert('Criaturas añadidas con éxito.');
    jsonInput.value = '';
  } catch (error) {
    alert('Error al enviar criaturas.');
    console.error(error);
  }
});

// === Agregar secciones dinámicas ===
document.getElementById('agregar-seccion').addEventListener('click', () => {
  const contenedor = document.getElementById('secciones-dinamicas');
  const seccion = document.createElement('div');
  seccion.classList.add('seccion-extra');
  seccion.innerHTML = `
    <textarea name="texto${contadorSecciones}" placeholder="Texto (opcional)"></textarea>
    <input type="text" name="imagen${contadorSecciones}" placeholder="URL de imagen (opcional)">
    <button type="button" class="eliminar-seccion">❌ Eliminar</button>
    <hr>
  `;
  contenedor.appendChild(seccion);

  // Activar subida en este nuevo input
  const nuevoInput = seccion.querySelector("input[type=text]");
  activarBotonSubida(nuevoInput);

  contadorSecciones++;
});

// Eliminar secciones
document.getElementById('secciones-dinamicas').addEventListener('click', e => {
  if (e.target.classList.contains('eliminar-seccion')) {
    e.target.parentElement.remove();
  }
});

// === Inicializar ===
window.addEventListener("DOMContentLoaded", () => {
  cargarUniversos();
  inicializarSubida(["imagen", "imagen2"]);
});
