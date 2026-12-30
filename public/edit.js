const id = new URLSearchParams(window.location.search).get('id');
let criatura = null;
let universos = [];
let guardando = false;
let eliminando = false;

// Cargar universos y criatura a la vez y rellenar el formulario
// solo cuando estén los dos (corrección de la carrera, Fase 0).
Promise.all([
  BestiarioDatos.leerUniversos(),
  BestiarioDatos.leerCriaturas()
])
  .then(([listaUniversos, criaturas]) => {
    universos = listaUniversos;
    criatura = criaturas.find(c => String(c.id) === String(id));
    if (!criatura) {
      mostrarMensaje('Criatura no encontrada.', 'error');
      return;
    }
    rellenarUniversos(universos, criatura.universo);
    document.getElementById('titulo').value = criatura.titulo || '';
    document.getElementById('especie').value = criatura.especie || '';
    document.getElementById('habitat').value = criatura.habitat || '';
    document.getElementById('altura').value = criatura.altura || '';
    document.getElementById('rasgos').value = criatura.rasgos || '';
    document.getElementById('descripcion1').value = criatura.descripcion1 || '';
    document.getElementById('descripcion2').value = criatura.descripcion2 || '';
    document.getElementById('imagen').value = criatura.imagen || '';
    document.getElementById('imagen2').value = criatura.imagen2 || '';
    if (Array.isArray(criatura.contenido)) {
      criatura.contenido.forEach(seccion => {
        agregarSeccionFormulario(seccion.texto, seccion.imagen);
      });
    }
    activarArrastreSecciones();
    inicializarSubida(['imagen', 'imagen2']);
  })
  .catch(err => {
    console.error(err);
    mostrarMensaje('Error cargando la criatura: ' + (err.message || err), 'error');
  });

document.getElementById('agregar-seccion').addEventListener('click', () => {
  agregarSeccionFormulario();
});

// Guardar cambios
document.getElementById('formulario').addEventListener('submit', async e => {
  e.preventDefault();
  if (guardando) return;
  if (!criatura) { mostrarMensaje('La criatura aún no ha cargado; espera un momento.', 'error'); return; }

  const datos = leerFormularioCriatura();
  // Si el universo guardado ya no existe y no se ha cambiado, se
  // permite guardar tal cual (no se fuerza a cambiarlo).
  const universosValidos = criatura.universo === datos.universo
    ? [...universos, { nombre: datos.universo }]
    : universos;
  const error = validarCriatura(datos, universosValidos);
  if (error) { mostrarMensaje(error, 'error'); return; }

  try {
    const existentes = await BestiarioDatos.leerCriaturas();
    if (hayDuplicada(datos, existentes, id) &&
        !confirm('Ya existe otra «' + datos.titulo + '» en ' + datos.universo +
                 '. ¿Guardar igualmente?')) {
      return;
    }
  } catch (err) { /* si no se puede comprobar, el guardado dirá */ }

  const actualizada = { ...criatura, ...datos, id: criatura.id };
  const btnGuardar = e.target.querySelector('[type="submit"]');
  guardando = true;
  if (btnGuardar) btnGuardar.disabled = true;
  mostrarMensaje('Guardando…');
  try {
    await BestiarioDatos.actualizarCriatura(id, actualizada);
    mostrarMensaje('Cambios guardados con éxito', 'ok');
    window.location.href = `web.html?id=${id}`;
  } catch (err) {
    console.error(err);
    mostrarMensaje('Error al guardar cambios: ' + (err.message || err), 'error');
  } finally {
    guardando = false;
    if (btnGuardar) btnGuardar.disabled = false;
  }
});

// Eliminar criatura: misma confirmación y mismo mecanismo de
// borrado que el ?del=ID del listado. Cancelar no toca nada.
document.getElementById('eliminar-criatura').addEventListener('click', async e => {
  if (eliminando || guardando) return;
  if (!criatura) { mostrarMensaje('La criatura aún no ha cargado; espera un momento.', 'error'); return; }

  const confirmado = confirm(
    '¿Seguro que quieres eliminar «' + criatura.titulo + '» (ID ' + criatura.id + ')?\n' +
    'Esta acción no se puede deshacer desde la web.'
  );
  if (!confirmado) return;

  const btnEliminar = e.currentTarget;
  eliminando = true;
  btnEliminar.disabled = true;
  btnEliminar.textContent = 'Eliminando...';
  try {
    await BestiarioDatos.eliminarCriatura(id);
    alert('«' + criatura.titulo + '» eliminada.');
    window.location.href = 'listado.html';
  } catch (err) {
    console.error(err);
    mostrarMensaje('Error al eliminar: ' + (err.message || err), 'error');
    eliminando = false;
    btnEliminar.disabled = false;
    btnEliminar.textContent = 'Eliminar criatura';
  }
});
