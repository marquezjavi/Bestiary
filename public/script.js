let entradas = [];      // mezcla de portadas y criaturas
let indice = 0;

// Utilidad: obtener parámetros de la URL
function getQueryParam(param) {
  const params = new URLSearchParams(window.location.search);
  return params.get(param);
}

// Crea una imagen solo si la URL es http(s): así un campo importado
// por JSON no puede inyectar HTML ni esquemas peligrosos en la ficha.
// decoding asíncrono, carga diferida en secundarias/extras y texto de
// reserva si el enlace externo falla.
function crearImagen(url, alt, diferida) {
  if (!url || !/^https?:\/\//i.test(String(url).trim())) return null;
  const img = document.createElement('img');
  img.alt = alt || '';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  if (diferida) img.loading = 'lazy';
  img.addEventListener('error', () => {
    const reserva = document.createElement('p');
    reserva.textContent = 'Imagen no disponible';
    img.replaceWith(reserva);
  }, { once: true });
  img.src = String(url).trim();
  return img;
}

// Mostrar criatura
function mostrarCriatura(criatura) {

  // Contenido principal. Todo con textContent: ningún campo de la
  // criatura se interpreta como HTML.
  document.getElementById('titulo').innerText = criatura.titulo;
  const datos = document.getElementById('datos');
  datos.replaceChildren();
  [
    ['Universo', criatura.universo],
    ['Especie', criatura.especie],
    ['Hábitat', criatura.habitat],
    ['Altura', criatura.altura],
    ['Rasgos', criatura.rasgos]
  ].forEach(([etiqueta, valor]) => {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = etiqueta + ':';
    p.append(strong, document.createTextNode(' ' + (valor || '')));
    datos.appendChild(p);
  });
  document.getElementById('descripcion1').innerText = criatura.descripcion1 || '';
  document.getElementById('descripcion2').innerText = criatura.descripcion2 || '';
  const imgPrincipal = crearImagen(criatura.imagen, criatura.titulo, false);
  document.getElementById('imagen').replaceChildren(...(imgPrincipal ? [imgPrincipal] : []));
  const imgSecundaria = crearImagen(criatura.imagen2, criatura.titulo + ' imagen secundaria', true);
  document.getElementById('imagen2').replaceChildren(...(imgSecundaria ? [imgSecundaria] : []));
  document.getElementById('title').innerText = `${criatura.titulo} - Bestiario`;
  // Limpia los contenidos extra previos
  const paginaIzquierda = document.getElementById('pagina-izquierda');
  const paginaDerecha = paginaIzquierda.nextElementSibling;

  // Remover contenedores previos si existen
  const extrasIzquierdaPrevio = paginaIzquierda.querySelector('.contenido-extra');
  if (extrasIzquierdaPrevio) extrasIzquierdaPrevio.remove();
  const extrasDerechaPrevio = paginaDerecha.querySelector('.contenido-extra');
  if (extrasDerechaPrevio) extrasDerechaPrevio.remove();

  // Crear nuevos contenedores para contenido extra
  const contenedorIzquierda = document.createElement('div');
  contenedorIzquierda.classList.add('contenido-extra');
  const contenedorDerecha = document.createElement('div');
  contenedorDerecha.classList.add('contenido-extra');

if (Array.isArray(criatura.contenido)) {
  criatura.contenido.forEach((seccionExtra, index) => {
    const destino = (index % 2 === 0) ? contenedorIzquierda : contenedorDerecha;

    const bloque = document.createElement('div');
    bloque.classList.add('bloque-extra');

    if (seccionExtra.texto) {
      const p = document.createElement('p');
      p.innerText = seccionExtra.texto;
      bloque.appendChild(p);
    }
    if (seccionExtra.imagen) {
      const img = crearImagen(seccionExtra.imagen, `Contenido extra de ${criatura.titulo}`, true);
      if (img) bloque.appendChild(img);
    }

    destino.appendChild(bloque);
  });
}


  if (contenedorIzquierda.children.length > 0) paginaIzquierda.appendChild(contenedorIzquierda);
  if (contenedorDerecha.children.length > 0) paginaDerecha.appendChild(contenedorDerecha);

  // Mostrar cuaderno y navegación
  document.querySelector('.cuaderno').style.display = 'flex';
  document.querySelector('.navegacion').style.display = 'flex';
  document.getElementById('portada-universo').style.display = 'none';
document.getElementById('editar-btn').style.display = 'flex';
 document.getElementById('editar-btn').href = `edit.html?id=${criatura.id}`;

  actualizarBotones();
}



// Mostrar portada
function mostrarPortada(universo) {
  document.querySelector('.cuaderno').style.display = 'none';
  document.getElementById('title').innerText = `${universo} - Bestiario`;
  document.querySelector('.navegacion').style.display = 'flex';
  document.getElementById('portada-universo').style.display = 'flex';
  document.getElementById('titulo-universo').innerText = ` ${universo} `;
  document.getElementById('editar-btn').style.display = 'none'; // Ocultar botón de editar en portada
   document.getElementById('editar-btn').disabled = true; // Deshabilitar botón de editar en portada
   actualizarBotones();
}

// Saber si una entrada es portada
function esPortada(entry) {
  return entry.tipo === 'portada';
}

// Navegar entre entradas
function cambiarEntrada(delta) {
  const actual = entradas[indice];
  const saliente = esPortada(actual)
    ? document.getElementById('portada-universo')
    : document.querySelector('.cuaderno');

  const claseSalida = delta === 1 ? 'slide-out-left' : 'slide-out-right';
  const claseEntrada = delta === 1 ? 'slide-in-right' : 'slide-in-left';

  saliente.classList.remove('visible');
  saliente.classList.add('animacion-slide', claseSalida);

  // Esperar animación de salida
  setTimeout(() => {
    saliente.style.display = 'none';
    saliente.classList.remove(claseSalida);

    // Cambiar índice
    if (delta === 1 && indice < entradas.length - 1) {
      indice++;
    } else if (delta === -1 && indice > 0) {
      indice--;
    }

    // Mostrar nuevo contenido
    const actualNuevo = entradas[indice];
    const entrante = esPortada(actualNuevo)
      ? document.getElementById('portada-universo')
      : document.querySelector('.cuaderno');

    mostrarEntradaActual(); // Esto actualiza el contenido

    entrante.classList.add('animacion-slide', claseEntrada);
    entrante.style.display = 'flex';

    // Forzar reflow
    void entrante.offsetWidth;

    // Activar animación hacia posición visible
    entrante.classList.add('visible');
    entrante.classList.remove(claseEntrada);
  }, 100); // Debe coincidir con la duración CSS
}



// Mostrar entrada actual según tipo
function mostrarEntradaActual() {
  const actual = entradas[indice];
  if (esPortada(actual)) {
    mostrarPortada(actual.universo);
  } else {
    mostrarCriatura(actual);
  }
}

// Activar/desactivar botones
function actualizarBotones() {
  document.getElementById('prev').disabled = (indice === 0);
  document.getElementById('next').disabled = (indice === entradas.length - 1);
  
}

// Carga inicial
fetch('/api/criaturas')
  .then(res => res.json())
  .then(data => {
    const grupos = {};
    data.forEach(c => {
      if (!grupos[c.universo]) grupos[c.universo] = [];
      grupos[c.universo].push(c);
    });

    const universosOrdenados = Object.keys(grupos).sort();
    for (const universo of universosOrdenados) {
      entradas.push({ tipo: 'portada', universo }); // insertar portada
      const criaturasOrdenadas = grupos[universo].sort((a, b) => a.titulo.localeCompare(b.titulo));
      entradas.push(...criaturasOrdenadas.map(c => ({ ...c, tipo: 'criatura' })));
    }

    // Si viene id desde URL
    const idParam = getQueryParam('id');
    if (idParam) {
      const encontrado = entradas.findIndex(e => e.tipo === 'criatura' && String(e.id) === idParam);
      if (encontrado !== -1) {
        indice = encontrado;
        mostrarEntradaActual();
        return;
      } else {
        alert('Criatura no encontrada. Mostrando inicio.');
        indice = 0;
      }
    }

    mostrarEntradaActual();
  });

// Eventos de navegación
document.getElementById('prev').addEventListener('click', () => cambiarEntrada(-1));
document.getElementById('next').addEventListener('click', () => cambiarEntrada(1));
