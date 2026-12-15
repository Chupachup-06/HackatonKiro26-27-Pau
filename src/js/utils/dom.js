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

  // Junta varios logotipos (data URI) en una franja horizontal JPEG sobre fondo blanco, que es lo que el PDF
  // incrusta directamente. Devuelve una promesa con { jpeg: cadena binaria, ancho, alto } (en píxeles) o null
  // si no hay ningún logotipo válido o el navegador no puede dibujarlos.
  function logosParaPdf(uris) {
    var ALTO = 100, HUECO = 40;
    var validas = (uris || []).filter(esImagenDataUri);
    if (!validas.length) return Promise.resolve(null);
    return Promise.all(validas.map(function (uri) {
      return new Promise(function (resolver) {
        var img = new Image();
        img.onload = function () { resolver(img.naturalWidth && img.naturalHeight ? img : null); };
        img.onerror = function () { resolver(null); };
        img.src = uri;
      });
    })).then(function (imgs) {
      imgs = imgs.filter(Boolean);
      if (!imgs.length) return null;
      try {
        var anchos = imgs.map(function (i) { return Math.round(i.naturalWidth * ALTO / i.naturalHeight); });
        var total = anchos.reduce(function (a, b) { return a + b; }, 0) + HUECO * (imgs.length - 1);
        var lienzo = document.createElement('canvas');
        lienzo.width = total; lienzo.height = ALTO;
        var ctx = lienzo.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, total, ALTO);
        var x = 0;
        imgs.forEach(function (img, k) { ctx.drawImage(img, x, 0, anchos[k], ALTO); x += anchos[k] + HUECO; });
        return { jpeg: atob(lienzo.toDataURL('image/jpeg', 0.92).split(',')[1]), ancho: total, alto: ALTO };
      } catch (e) { return null; }
    });
  }

  App.utils.dom = {
    escapeHtml: escapeHtml, descargarTexto: descargarTexto, descargarBytes: descargarBytes, esImagenDataUri: esImagenDataUri,
    logosParaPdf: logosParaPdf
  };
})((window.App = window.App || {}));
