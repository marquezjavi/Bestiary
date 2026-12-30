const id = new URLSearchParams(window.location.search).get("id");
let criatura = null;
let guardando = false;
let eliminando = false;

// Cargar universos y criatura a la vez y rellenar el formulario solo
// cuando estén los dos: antes cargaban en paralelo y, si la criatura
// llegaba antes que las opciones del selector, el universo podía
// quedar mal seleccionado y guardarse así.
Promise.all([
  fetch("/api/universos").then(res => res.json()),
  fetch("/api/criaturas").then(res => res.json())
])
  .then(([universos, criaturas]) => {
    const select = document.getElementById("universoSelect");
    universos.forEach(u => {
      const opt = document.createElement("option");
      opt.value = u.nombre;
      opt.textContent = u.nombre;
      select.appendChild(opt);
    });

    criatura = criaturas.find(c => c.id == id);
    if (!criatura) return alert("Criatura no encontrada");

    document.getElementById("titulo").value = criatura.titulo || "";
    select.value = criatura.universo || "";
    if (select.value !== (criatura.universo || "")) {
      // El universo de la criatura ya no existe en universos.json:
      // se añade como opción para no cambiarlo en silencio al guardar.
      const opt = document.createElement("option");
      opt.value = criatura.universo;
      opt.textContent = criatura.universo + " (ya no existe)";
      select.appendChild(opt);
      select.value = criatura.universo;
    }
    document.getElementById("especie").value = criatura.especie || "";
    document.getElementById("habitat").value = criatura.habitat || "";
    document.getElementById("altura").value = criatura.altura || "";
    document.getElementById("rasgos").value = criatura.rasgos || "";
    document.getElementById("descripcion1").value = criatura.descripcion1 || "";
    document.getElementById("descripcion2").value = criatura.descripcion2 || "";
    document.getElementById("imagen").value = criatura.imagen || "";
    document.getElementById("imagen2").value = criatura.imagen2 || "";

    if (Array.isArray(criatura.contenido)) {
      criatura.contenido.forEach(seccion => {
        agregarSeccion(seccion.texto, seccion.imagen);
      });
    }

    // Activa subida en los inputs principales
    inicializarSubida(["imagen", "imagen2"]);
  })
  .catch(err => {
    console.error(err);
    alert("Error cargando la criatura: " + (err.message || err));
  });

// Crear sección
function agregarSeccion(texto = "", imagen = "") {
  const contenedor = document.getElementById("secciones-dinamicas");

  const div = document.createElement("div");
  div.classList.add("seccion-extra");
  div.draggable = true;
  div.style.marginBottom = "10px";
  div.style.border = "1px solid #ccc";
  div.style.padding = "10px";
  div.style.borderRadius = "5px";
  div.style.background = "#fafafa";

  const inputTexto = document.createElement("textarea");
  inputTexto.placeholder = "Texto de la sección";
  inputTexto.value = texto;
  inputTexto.classList.add("extra-texto");
  inputTexto.style.display = "block";
  inputTexto.style.marginBottom = "5px";

  const inputImagen = document.createElement("input");
  inputImagen.type = "text";
  inputImagen.placeholder = "URL de imagen";
  inputImagen.value = imagen;
  inputImagen.classList.add("extra-imagen");
  inputImagen.style.display = "block";
  inputImagen.style.marginBottom = "5px";

  // Activar subida en inputImagen
  activarBotonSubida(inputImagen);

  const btnEliminar = document.createElement("button");
  btnEliminar.type = "button";
  btnEliminar.textContent = "Eliminar sección";
  btnEliminar.style.background = "red";
  btnEliminar.style.color = "white";
  btnEliminar.style.border = "none";
  btnEliminar.style.padding = "5px 10px";
  btnEliminar.style.cursor = "pointer";
  btnEliminar.addEventListener("click", () => div.remove());

  // Drag & drop
  div.addEventListener("dragstart", () => div.classList.add("dragging"));
  div.addEventListener("dragend", () => div.classList.remove("dragging"));

  contenedor.addEventListener("dragover", e => {
    e.preventDefault();
    const dragging = document.querySelector(".dragging");
    const afterElement = getDragAfterElement(contenedor, e.clientY);
    if (afterElement == null) {
      contenedor.appendChild(dragging);
    } else {
      contenedor.insertBefore(dragging, afterElement);
    }
  });

  function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll(".seccion-extra:not(.dragging)")];
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  div.appendChild(inputTexto);
  div.appendChild(inputImagen);
  div.appendChild(btnEliminar);
  contenedor.appendChild(div);
}

// Botón añadir sección
document.getElementById("agregar-seccion").addEventListener("click", () => {
  agregarSeccion();
});

// Guardar cambios
document.getElementById("formulario").addEventListener("submit", e => {
  e.preventDefault();
  if (guardando) return;
  if (!criatura) return alert("La criatura aún no ha cargado; espera un momento.");

  const secciones = Array.from(document.querySelectorAll(".seccion-extra")).map(div => ({
    texto: div.querySelector(".extra-texto").value.trim(),
    imagen: div.querySelector(".extra-imagen").value.trim()
  })).filter(s => s.texto || s.imagen);

  const actualizada = {
    ...criatura,
    titulo: document.getElementById("titulo").value,
    universo: document.getElementById("universoSelect").value,
    especie: document.getElementById("especie").value,
    habitat: document.getElementById("habitat").value,
    altura: document.getElementById("altura").value,
    rasgos: document.getElementById("rasgos").value,
    descripcion1: document.getElementById("descripcion1").value,
    descripcion2: document.getElementById("descripcion2").value,
    imagen: document.getElementById("imagen").value,
    imagen2: document.getElementById("imagen2").value,
    contenido: secciones
  };

  const btnGuardar = e.target.querySelector('[type="submit"]');
  guardando = true;
  if (btnGuardar) btnGuardar.disabled = true;

  fetch(`/actualizar-criatura/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(actualizada)
  })
    .then(async res => {
      if (!res.ok) throw new Error(await res.text());
      alert("Cambios guardados con éxito");
      window.location.href = `web.html?id=${id}`;
    })
    .catch(err => {
      console.error(err);
      alert("Error al guardar cambios: " + (err.message || err));
    })
    .finally(() => {
      guardando = false;
      if (btnGuardar) btnGuardar.disabled = false;
    });
});

// Eliminar criatura: misma confirmación y mismo mecanismo de borrado
// que el ?del=ID del listado. Cancelar no toca nada.
document.getElementById("eliminar-criatura").addEventListener("click", async e => {
  if (eliminando || guardando) return;
  if (!criatura) return alert("La criatura aún no ha cargado; espera un momento.");

  const confirmado = confirm(
    '¿Seguro que quieres eliminar «' + criatura.titulo + '» (ID ' + criatura.id + ')?\n' +
    'Esta acción no se puede deshacer desde la web.'
  );
  if (!confirmado) return;

  const btnEliminar = e.currentTarget;
  eliminando = true;
  btnEliminar.disabled = true;
  btnEliminar.textContent = "Eliminando...";

  try {
    const resDel = await fetch(`/eliminar-criatura/${id}`, { method: 'DELETE' });
    if (!resDel.ok) throw new Error(await resDel.text());
    alert('«' + criatura.titulo + '» eliminada.');
    window.location.href = 'listado.html';
  } catch (err) {
    console.error(err);
    alert('Error al eliminar: ' + (err.message || err));
    eliminando = false;
    btnEliminar.disabled = false;
    btnEliminar.textContent = "Eliminar criatura";
  }
});
