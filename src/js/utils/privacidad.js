(function (App) {
  'use strict';

  var OCULTO = '••••••';

  // Domicilio parcialmente oculto en listados: se conserva el último tramo (código postal y localidad).
  // "Calle Inventada 2, 28001 Madrid" → "••••••, 28001 Madrid"
  function ocultarDomicilio(valor) {
    var texto = String(valor || '').trim();
    if (!texto) return '';
    var coma = texto.lastIndexOf(',');
    return coma === -1 ? OCULTO : OCULTO + texto.slice(coma);
  }

  App.utils = App.utils || {};
  App.utils.privacidad = { ocultarDomicilio: ocultarDomicilio };
})((window.App = window.App || {}));
