function mostrarMensajeUniverso(texto, tipo) {
    const el = document.getElementById('mensaje');
    if (!el) { alert(texto); return; }
    el.textContent = texto;
    el.className = 'mensaje-formulario' + (tipo ? ' ' + tipo : '');
    el.hidden = !texto;
}

const formulario = document.getElementById('formulario');

let guardando = false;

formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (guardando) return;
    const tematicasInput = document.getElementById('tematicas').value.trim();
    const tematicas = tematicasInput
        ? tematicasInput.split(',').map(t => t.trim()).filter(t => t !== '')
        : [];

    // El ID lo asigna github-api.js al guardar, sin lectura previa.
    const nuevoUniverso = {
        nombre: document.getElementById('nombre').value.trim(),
        tipo: document.getElementById('tipoSelect').value.trim(),
        tematicas: tematicas
    };

    if (!nuevoUniverso.nombre || !nuevoUniverso.tipo) {
        mostrarMensajeUniverso('Falta el nombre o el tipo del universo.', 'error');
        return;
    }
    const btnGuardar = formulario.querySelector('[type="submit"]');
    guardando = true;
    if (btnGuardar) btnGuardar.disabled = true;
    mostrarMensajeUniverso('Guardando…');
    try {
        await BestiarioDatos.agregarUniverso(nuevoUniverso);
        mostrarMensajeUniverso('Universo añadido con éxito', 'ok');
        formulario.reset();
    } catch (error) {
        mostrarMensajeUniverso('Error al añadir universo: ' + (error.message || error), 'error');
        console.error(error);
    } finally {
        guardando = false;
        if (btnGuardar) btnGuardar.disabled = false;
    }
});
