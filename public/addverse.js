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

    const btnGuardar = formulario.querySelector('[type="submit"]');
    guardando = true;
    if (btnGuardar) btnGuardar.disabled = true;
    try {
        const respuesta = await fetch('/agregar-universo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nuevoUniverso)
        });

        if (respuesta.ok) {
            alert('Universo añadido con éxito');
            formulario.reset();
        } else {
            alert('Error al añadir universo: ' + await respuesta.text());
        }
    } catch (error) {
        alert('Error al añadir universo: ' + (error.message || error));
        console.error(error);
    } finally {
        guardando = false;
        if (btnGuardar) btnGuardar.disabled = false;
    }
});
