const formulario = document.getElementById('formulario');

async function obtenerSiguienteId() {
    try {
        const res = await fetch('/max-id-universos'); // Cambia si tu endpoint es otro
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

formulario.addEventListener('submit', async (e) => {
    e.preventDefault();

    const siguienteId = await obtenerSiguienteId();
    const tematicasInput = document.getElementById('tematicas').value.trim();
    const tematicas = tematicasInput
        ? tematicasInput.split(',').map(t => t.trim()).filter(t => t !== '')
        : [];

    const nuevoUniverso = {
        id: siguienteId,
        nombre: document.getElementById('nombre').value.trim(),
        tipo: document.getElementById('tipoSelect').value.trim(),
        tematicas: tematicas
    };

    try {
        const respuesta = await fetch('/agregar-universo', {  // Cambia la ruta según backend
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nuevoUniverso)
        });

        if (respuesta.ok) {
            alert('Universo añadido con éxito');
            formulario.reset();
        } else {
            alert('Error al añadir universo');
        }
    } catch (error) {
        alert('Error de conexión con el servidor');
        console.error(error);
    }
});
