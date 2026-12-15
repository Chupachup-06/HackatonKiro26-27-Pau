(function (App) {
  'use strict';

  var ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(valor) {
    return String(valor === undefined || valor === null ? '' : valor).replace(/[&<>"']/g, function (c) {
      return ENTIDADES[c];
    });
  }

  function descargarTexto(nombre, texto, tipo) {
    var blob = new Blob([texto], { type: tipo || 'text/plain' }); // también admite Uint8Array
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  App.utils = App.utils || {};
  function descargarBytes(nombre, bytes, tipo) {
    descargarTexto(nombre, bytes, tipo);
  }

  // Imagen incrustada (data URI) de un tipo admitido. Sin comillas ni paréntesis: es seguro usarla en CSS url("...").
  function esImagenDataUri(valor) {
    return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(valor || ''));
  }

  App.utils.dom = {
    escapeHtml: escapeHtml, descargarTexto: descargarTexto, descargarBytes: descargarBytes, esImagenDataUri: esImagenDataUri
  };
})((window.App = window.App || {}));
