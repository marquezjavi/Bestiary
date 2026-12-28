const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;


app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'web.html'));
});

app.get('/api/criaturas', (req, res) => {
  const rutaArchivo = path.join(__dirname, 'criaturas.json');
  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error leyendo criaturas');
    res.json(JSON.parse(data));
  });
});
app.get('/api/universos', (req, res) => {
  const rutaArchivo = path.join(__dirname, 'universos.json');
  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error leyendo Universos');
    res.json(JSON.parse(data));
  });
});
const multer = require('multer');
const { Dropbox } = require('dropbox');
const fetch = require('node-fetch'); // Necesario para Dropbox SDK

const upload = multer({ dest: 'uploads/' }); // Carpeta temporal

const ACCESS_TOKEN_DROPBOX = 'TU_TOKEN_SEGURO';
const dbx = new Dropbox({ accessToken: ACCESS_TOKEN_DROPBOX, fetch });

async function subirADropbox(filePath, fileName) {
  const fileContent = fs.readFileSync(filePath);
  await dbx.filesUpload({
    path: `/${fileName}`,
    contents: fileContent,
    mode: { '.tag': 'overwrite' }
  });
  const linkRes = await dbx.sharingCreateSharedLinkWithSettings({ path: `/${fileName}` });
  return linkRes.result.url.replace('?dl=0', '?raw=1');
}

app.post('/agregar-criatura', (req, res) => {
  const nuevaCriatura = req.body;
  const rutaArchivo = path.join(__dirname, 'criaturas.json');

  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error leyendo el archivo JSON');

    let criaturas = [];
    try {
      criaturas = JSON.parse(data);
    } catch {
      criaturas = [];
    }

    // Encontrar el id más alto
    const maxId = criaturas.reduce((max, c) => {
      return c.id && c.id > max ? c.id : max;
    }, 0);

    // Asignar nuevo id
    nuevaCriatura.id = maxId + 1;

    criaturas.push(nuevaCriatura);

    fs.writeFile(rutaArchivo, JSON.stringify(criaturas, null, 2), (err) => {
      if (err) return res.status(500).send('Error escribiendo el archivo JSON');
      res.status(200).send('Criatura agregada con éxito');
    });
  });
});

app.delete('/eliminar-criatura/:id', (req, res) => {
  const id = parseInt(req.params.id);

  // Leer JSON actual
  const criaturas = JSON.parse(fs.readFileSync('criaturas.json', 'utf-8'));

  const index = criaturas.findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Criatura no encontrada' });
  }

  // Eliminar del array
  criaturas.splice(index, 1);

  // Guardar nuevamente el JSON
  fs.writeFileSync('criaturas.json', JSON.stringify(criaturas, null, 2));

  res.json({ mensaje: `Criatura con ID ${id} eliminada.` });
});

app.put('/actualizar-criatura/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const datosActualizados = req.body;

  const rutaArchivo = path.join(__dirname, 'criaturas.json');
  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error leyendo el archivo');

    let criaturas;
    try {
      criaturas = JSON.parse(data);
    } catch {
      return res.status(500).send('Error parseando JSON');
    }

    const index = criaturas.findIndex(c => c.id === id);
    if (index === -1) return res.status(404).send('Criatura no encontrada');

    // Reemplazar contenido con el nuevo enviado
    criaturas[index] = {
      ...criaturas[index],
      ...datosActualizados,
      contenido: Array.isArray(datosActualizados.contenido)
        ? datosActualizados.contenido
        : criaturas[index].contenido,
      id
    };

    fs.writeFile(rutaArchivo, JSON.stringify(criaturas, null, 2), err => {
      if (err) return res.status(500).send('Error guardando los cambios');
      res.status(200).send('Criatura actualizada con éxito');
    });
  });
});





// Endpoint para obtener el máximo ID de universos
app.get('/max-id-universos', (req, res) => {
  const rutaArchivo = path.join(__dirname, 'universos.json');
  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) {
      return res.json({ maxId: 0 });
    }
    let universos = [];
    try {
      universos = JSON.parse(data);
    } catch {
      universos = [];
    }
    const maxId = universos.reduce((max, u) => (u.id && u.id > max ? u.id : max), 0);
    res.json({ maxId });
  });
});

// Endpoint para agregar un nuevo universo
app.post('/agregar-universo', (req, res) => {
  const nuevoUniverso = req.body;
  const rutaArchivo = path.join(__dirname, 'universos.json');

  fs.readFile(rutaArchivo, 'utf8', (err, data) => {
    if (err) return res.status(500).send('Error leyendo el archivo JSON de universos');

    let universos = [];
    try {
      universos = JSON.parse(data);
    } catch {
      universos = [];
    }

    // El ID debe venir asignado por el frontend, pero si quieres, puedes asignarlo aquí
    // Si quieres que el servidor asigne el ID, descomenta estas líneas:
    /*
    const maxId = universos.reduce((max, u) => (u.id && u.id > max ? u.id : max), 0);
    nuevoUniverso.id = maxId + 1;
    */

    universos.push(nuevoUniverso);

    fs.writeFile(rutaArchivo, JSON.stringify(universos, null, 2), (err) => {
      if (err) return res.status(500).send('Error escribiendo el archivo JSON de universos');
      res.status(200).send('Universo agregado con éxito');
    });
  });
});

// Manejo 404 para rutas no encontradas
app.use((req, res) => {
  res.status(404).send('Página no encontrada');
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
