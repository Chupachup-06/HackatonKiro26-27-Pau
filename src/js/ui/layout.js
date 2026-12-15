(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var icono = App.ui.iconos.icono;
  var cfg = App.config;

  function enlaceHtml(item) {
    return '<li><a href="#/' + item.ruta + '" data-ruta="' + item.ruta + '">' +
      (item.icono ? icono(item.icono) : '') + esc(item.etiqueta) + '</a></li>';
  }

  function datosEntidadHtml(entidad) {
    if (!entidad) {
      return '<p>Ficha de la entidad pendiente. <a href="#/entidad">Completarla</a></p>';
    }
    return '<p><strong>' + esc(entidad.denominacion) + '</strong></p>' +
      '<p>NIF ' + esc(entidad.nif) + '<br>' + esc(entidad.domicilio) + '</p>' +
      (entidad.acogidaLey49
        ? '<p class="sello">' + icono('verificado') + 'Entidad acogida a la Ley 49/2002</p>'
        : '');
  }

  function cabeceraHtml(entidad, publica) {
    var menu = publica ? cfg.NAVEGACION_PUBLICA : cfg.NAVEGACION;
    var etiquetaMenu = publica ? 'Página de donaciones' : 'Área de la ONG';
    return '<a class="saltar" href="#contenido">Saltar al contenido</a>' +
      '<header class="cabecera"><div class="envoltorio cabecera-interior">' +
      '<img class="logo-cfp" src="' + cfg.ORGANIZADORES[0].logo + '" alt="Logotipo de ' + esc(cfg.ORGANIZADORES[0].nombre) + '">' +
      '<div class="marca"><p class="marca-titulo">Donaciones y certificados</p>' +
      '<p class="marca-sub">' + esc(entidad ? entidad.denominacion : cfg.EVENTO) + '</p></div></div>' +
      '<nav aria-label="' + etiquetaMenu + '" class="envoltorio"><ul class="menu">' + menu.map(enlaceHtml).join('') + '</ul></nav>' +
      (App.ui.accesibilidad ? App.ui.accesibilidad.barraHtml() : '') + '</header>';
  }

  // Barra fija superior con las dos zonas de la aplicación; resalta la zona actual.
  function barraModoHtml(publica) {
    var sesion = App.storage.modo === 'sqlite' && App.storage.autenticado
      ? '<li><button type="button" data-cerrar-sesion>Cerrar sesión</button></li>' : '';
    return '<nav aria-label="Zonas de la aplicación" class="barra-modo-interior envoltorio"><ul class="menu-modo">' +
      cfg.BARRA_MODO.map(function (item) {
        var activa = (item.zona === 'publica') === publica;
        return '<li><a href="#/' + item.ruta + '"' + (activa ? ' aria-current="location"' : '') + '>' +
          icono(item.icono) + esc(item.etiqueta) + '</a></li>';
      }).join('') + sesion + '</ul></nav>';
  }

  // Cierra la sesión en el servidor y vuelve a cargar solo los datos públicos (los personales salen de la memoria).
  function cerrarSesion() {
    App.storage.adaptador().salir().then(function () {
      App.storage.autenticado = false;
      return App.storage.cargarPublico();
    }).then(function () {
      location.hash = '#/inicio';
      return App.ui.router.refrescar();
    });
  }

  function barraModoContenedor() {
    var el = document.getElementById('barra-modo');
    if (!el) {
      el = document.createElement('div');
      el.id = 'barra-modo';
      el.className = 'barra-modo';
      document.body.insertBefore(el, document.body.firstChild);
    }
    if (!el.hasAttribute('data-escucha')) {
      el.setAttribute('data-escucha', '');
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-cerrar-sesion]')) cerrarSesion();
      });
    }
    return el;
  }

  function pieHtml(entidad) {
    var logos = cfg.ORGANIZADORES.map(function (o) {
      return '<li><img src="' + o.logo + '" alt="' + esc(o.nombre) + '"></li>';
    }).join('');
    return '<footer class="pie"><div class="envoltorio pie-rejilla">' +
      '<section aria-labelledby="pie-entidad"><h2 id="pie-entidad">Entidad</h2>' + datosEntidadHtml(entidad) + '</section>' +
      '<nav aria-label="Información legal"><h2>Información legal</h2><ul class="lista-pie">' +
      cfg.ENLACES_LEGALES.map(enlaceHtml).join('') + '</ul></nav>' +
      '<section aria-labelledby="pie-org"><h2 id="pie-org">Organizan</h2><ul class="logos">' + logos + '</ul></section></div>' +
      '<p class="envoltorio pie-nota">' + esc(cfg.EVENTO) + '. Prototipo de demostración con datos ficticios.</p></footer>';
  }

  // Logotipo de la entidad como marca de agua tenue detrás de los formularios (variable CSS --logo-ong).
  // Solo se admite una imagen incrustada válida; si no hay logotipo, no hay marca de agua.
  function aplicarMarcaDeAgua(entidad) {
    var raiz = document.documentElement;
    if (entidad && App.utils.dom.esImagenDataUri(entidad.logo)) {
      raiz.style.setProperty('--logo-ong', 'url("' + entidad.logo + '")');
    } else {
      raiz.style.removeProperty('--logo-ong');
    }
  }

  // Pinta cabecera y pie en todas las páginas y marca la ruta activa.
  // Se vuelve a llamar al cambiar de ruta o al guardar la ficha, para reflejar los datos de la entidad.
  function actualizar(rutaActual) {
    var entidad = App.services.entidad.obtener();
    var publica = cfg.RUTAS_PUBLICAS.indexOf(rutaActual) !== -1;
    var enAcceso = rutaActual === 'acceso'; // zona de la ONG, pero sin menú de gestión hasta iniciar sesión
    aplicarMarcaDeAgua(entidad);
    barraModoContenedor().innerHTML = barraModoHtml(publica);
    document.getElementById('cabecera').innerHTML = cabeceraHtml(entidad, publica || enAcceso);
    document.getElementById('pie').innerHTML = pieHtml(entidad);
    document.querySelectorAll('nav a[data-ruta]').forEach(function (a) {
      if (a.getAttribute('data-ruta') === rutaActual) a.setAttribute('aria-current', 'page');
    });
  }

  App.ui.layout = { actualizar: actualizar };
})((window.App = window.App || {}));
