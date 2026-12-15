(function (App) {
  'use strict';

  var c = App.ui.componentes;

  function avisar(html) {
    document.getElementById('aviso-sistema').innerHTML = html;
  }

  function avisarFalloGuardado(error) {
    if (error.status === 401) {
      App.storage.autenticado = false;
      avisar(c.alerta('error', 'La sesión ha caducado: inicia sesión de nuevo. Los últimos cambios no se han guardado.'));
      App.ui.router.refrescar();
      return;
    }
    avisar(c.alerta('error', 'No se pudo guardar: ' + error.message + '. Los últimos cambios podrían perderse.'));
  }

  function arrancarEnNavegador(motivo) {
    App.storage.usar(App.storage.adaptadores.navegador);
    App.storage.modo = 'navegador';
    return App.storage.cargar().then(function () {
      avisar(c.alerta('aviso', 'Modo navegador: ' + motivo + ' Los datos se guardan solo en este navegador. ' +
        'Para usar la base de datos SQLite, arranca la aplicación con iniciar.bat.'));
    });
  }

  function arrancar() {
    App.storage.alFallarGuardado(avisarFalloGuardado);
    // Abierta como archivo (doble clic en index.html) no hay servidor: se usa el navegador directamente.
    if (location.protocol === 'file:') return arrancarEnNavegador('la aplicación se ha abierto sin servidor.');
    var api = App.storage.adaptadores.api;
    App.storage.usar(api);
    return api.sesion().then(function (sesion) {
      App.storage.modo = 'sqlite';
      App.storage.claveConfigurada = sesion.configurada;
      App.storage.autenticado = sesion.autenticado;
      // Sin sesión solo se cargan los datos públicos: la ficha de la entidad y cifras agregadas.
      return sesion.autenticado ? App.storage.cargar() : App.storage.cargarPublico();
    }).catch(function () {
      // Sin servidor local (o sin API): la aplicación sigue funcionando con el almacenamiento del navegador.
      return arrancarEnNavegador('no se ha encontrado el servidor local.');
    });
  }

  arrancar().then(function () {
    App.services.datos.numerarPendientes();
    App.ui.router.iniciar();
  });
})((window.App = window.App || {}));
