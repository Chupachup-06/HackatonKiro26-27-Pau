(function (App) {
  'use strict';

  var formato = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });

  // "12,50" o "12.50" → 1250. Devuelve NaN si no es un importe válido (máx. 2 decimales).
  function eurosACentimos(texto) {
    var t = String(texto === undefined || texto === null ? '' : texto).trim().replace(/\s/g, '');
    if (!/^\d+([.,]\d{1,2})?$/.test(t)) return NaN;
    var partes = t.replace(',', '.').split('.');
    var decimales = ((partes[1] || '') + '00').slice(0, 2);
    return parseInt(partes[0], 10) * 100 + parseInt(decimales, 10);
  }

  function formatear(centimos) {
    return formato.format(centimos / 100);
  }

  // Para rellenar un campo de formulario al editar: 1250 → "12,50"
  function centimosATexto(centimos) {
    return (centimos / 100).toFixed(2).replace('.', ',');
  }

  App.utils = App.utils || {};
  App.utils.dinero = {
    eurosACentimos: eurosACentimos,
    formatear: formatear,
    centimosATexto: centimosATexto
  };
})((window.App = window.App || {}));
