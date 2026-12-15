(function (App) {
  'use strict';

  var RUTA_POR_DEFECTO = 'inicio';

  function analizarHash() {
    var partes = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    return { nombre: partes[0] || '', params: partes.slice(1) };
  }

  // Con el servidor local, el área de la ONG (datos personales) exige haber iniciado sesión.
  function exigeAcceso(nombre) {
    return App.storage.modo === 'sqlite' && !App.storage.autenticado && App.config.RUTAS_PUBLICAS.indexOf(nombre) === -1;
  }

  function pintar() {
    var ruta = analizarHash();
    if (!ruta.nombre) ruta.nombre = RUTA_POR_DEFECTO;
    if (exigeAcceso(ruta.nombre)) ruta = { nombre: 'acceso', params: [] };
    if (!App.ui.vistas[ruta.nombre]) ruta = { nombre: RUTA_POR_DEFECTO, params: [] }; // ruta desconocida: portada pública
    var vista = App.ui.vistas[ruta.nombre];

    var main = document.getElementById('contenido');
    main.innerHTML = '';
    var contenedor = document.createElement('div'); // nuevo en cada ruta: evita acumular listeners
    main.appendChild(contenedor);
    vista.montar(contenedor, ruta.params);

    document.title = vista.titulo + ' · Donaciones y certificados';
    App.ui.layout.actualizar(ruta.nombre);
    var titulo = contenedor.querySelector('h1');
    if (titulo) titulo.focus();
    window.scrollTo(0, 0);
  }

  // Antes de pintar se vuelve a leer del servidor lo que hayan cambiado otras sesiones.
  function mostrar() {
    return App.storage.sincronizar().then(pintar);
  }

  function iniciar() {
    window.addEventListener('hashchange', mostrar);
    return mostrar();
  }

  App.ui.router = { iniciar: iniciar, refrescar: mostrar };
})((window.App = window.App || {}));
