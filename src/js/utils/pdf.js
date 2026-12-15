(function (App) {
  'use strict';

  // Generador mínimo de PDF (texto, líneas y tablas) sin dependencias. Usa las fuentes estándar
  // Helvetica y Helvetica-Bold con codificación WinAnsi, que cubre el español y el símbolo €.
  var ANCHO = 595, ALTO = 842, MARGEN = 56;
  var ANCHOS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
    278, 278, 278, 469, 556, 333,
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
    334, 260, 334, 584];

  // Convierte a una cadena de un byte por carácter (WinAnsi).
  function aWinAnsi(texto) {
    return String(texto === undefined || texto === null ? '' : texto).replace(/[^\x20-\x7e\xa0-\xff]/g, function (c) {
      if (c === '€') return '\x80';
      if (c === '–' || c === '—') return '-';
      if (c === '“' || c === '”' || c === '«' || c === '»') return '"';
      if (c === '‘' || c === '’') return "'";
      if (c === '\n' || c === '\t') return ' ';
      return '?';
    });
  }

  function escapar(t) {
    return t.replace(/[\\()]/g, '\\$&');
  }

  function anchoTexto(t, tam, negrita) {
    var u = 0;
    for (var i = 0; i < t.length; i++) {
      var code = t.charCodeAt(i);
      u += code >= 32 && code <= 126 ? ANCHOS[code - 32] : 600;
    }
    return u * tam / 1000 * (negrita ? 1.08 : 1.02);
  }

  function partir(texto, tam, negrita, ancho) {
    var palabras = aWinAnsi(texto).split(/\s+/).filter(Boolean);
    var lineas = [], actual = '';
    palabras.forEach(function (p) {
      var prueba = actual ? actual + ' ' + p : p;
      if (actual && anchoTexto(prueba, tam, negrita) > ancho) { lineas.push(actual); actual = p; } else { actual = prueba; }
    });
    if (actual) lineas.push(actual);
    return lineas.length ? lineas : [''];
  }

  // elementos: [{t:'titulo'|'sub'|'p'|'kv'|'tabla'|'espacio'|'linea', ...}]
  function crear(opciones) {
    var paginas = [];
    var ops, y;
    function nuevaPagina() { ops = []; paginas.push(ops); y = ALTO - MARGEN; }
    nuevaPagina();
    var anchoUtil = ANCHO - 2 * MARGEN;

    function asegurar(alto) { if (y - alto < MARGEN + 30) nuevaPagina(); }
    function texto(t, x, yy, tam, negrita, gris) {
      ops.push('BT ' + (gris ? '0.27 0.27 0.27 rg ' : '0 g ') + '/' + (negrita ? 'F2' : 'F1') + ' ' + tam + ' Tf ' +
        x.toFixed(2) + ' ' + yy.toFixed(2) + ' Td (' + escapar(t) + ') Tj ET');
    }
    function linea(grosor) {
      ops.push('0.6 G ' + (grosor || 0.6) + ' w ' + MARGEN + ' ' + y.toFixed(2) + ' m ' + (ANCHO - MARGEN) + ' ' + y.toFixed(2) + ' l S');
    }
    function parrafo(t, tam, negrita, x, ancho, gris) {
      var lineas = partir(t, tam, negrita, ancho);
      lineas.forEach(function (l) {
        asegurar(tam * 1.4);
        y -= tam * 1.4;
        texto(l, x, y, tam, negrita, gris);
      });
    }

    var imagen = null; // una sola imagen JPEG (el logotipo de la entidad), solo en la primera página
    opciones.elementos.forEach(function (e) {
      if (e.t === 'imagen') {
        imagen = e;
        asegurar(e.alto);
        y -= e.alto;
        ops.push('q ' + e.ancho.toFixed(2) + ' 0 0 ' + e.alto.toFixed(2) + ' ' + MARGEN + ' ' + y.toFixed(2) + ' cm /Im1 Do Q');
        y -= 8;
      }
      else if (e.t === 'titulo') { parrafo(e.texto, 18, true, MARGEN, anchoUtil); y -= 6; }
      else if (e.t === 'sub') { y -= 10; parrafo(e.texto.toUpperCase(), 10, true, MARGEN, anchoUtil, true); }
      else if (e.t === 'p') { y -= 4; parrafo(e.texto, 11, !!e.negrita, MARGEN, anchoUtil); }
      else if (e.t === 'espacio') { y -= e.h || 8; }
      else if (e.t === 'linea') { asegurar(6); y -= 4; linea(); y -= 2; }
      else if (e.t === 'kv') {
        var lineasV = partir(e.v, 11, false, anchoUtil - 150);
        asegurar(lineasV.length * 15 + 2);
        y -= 15;
        texto(aWinAnsi(e.k), MARGEN, y, 10.5, true);
        lineasV.forEach(function (l, i) { if (i) y -= 15; texto(l, MARGEN + 150, y, 11, false); });
      } else if (e.t === 'tabla') {
        var n = e.columnas.length;
        var anchoCol = anchoUtil / n;
        var fila = function (celdas, negrita) {
          var cel = celdas.map(function (c) { return partir(c, 10.5, negrita, anchoCol - 8); });
          var altura = Math.max.apply(null, cel.map(function (c) { return c.length; })) * 14.5 + 4;
          asegurar(altura);
          var y0 = y;
          cel.forEach(function (lineasC, i) {
            lineasC.forEach(function (l, j) {
              var x = MARGEN + i * anchoCol + 2;
              if (i === n - 1) x = MARGEN + (i + 1) * anchoCol - 6 - anchoTexto(l, 10.5, negrita); // importe a la derecha
              texto(l, x, y0 - 14.5 * (j + 1), 10.5, negrita);
            });
          });
          y = y0 - altura;
        };
        y -= 6; linea(0.9); fila(e.columnas, true); linea(0.6);
        e.filas.forEach(function (f) { fila(f, false); });
        if (e.pie) { linea(0.9); fila(e.pie, true); }
        y -= 4;
      }
    });

    // Ensamblado del fichero (cada carácter = un byte).
    var objetos = [];
    objetos[1] = '<< /Type /Catalog /Pages 2 0 R /Lang (es-ES) /ViewerPreferences << /DisplayDocTitle true >> >>';
    var kids = [], base = 6;
    paginas.forEach(function (p, i) {
      var pieTxt = aWinAnsi((opciones.pie ? opciones.pie + '  ·  ' : '') + 'Página ' + (i + 1) + ' de ' + paginas.length);
      p.push('BT 0.27 0.27 0.27 rg /F1 8.5 Tf ' + MARGEN + ' 32 Td (' + escapar(pieTxt) + ') Tj ET');
      var flujo = p.join('\n');
      var idPagina = base + i * 2, idContenido = idPagina + 1;
      kids.push(idPagina + ' 0 R');
      objetos[idPagina] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + ANCHO + ' ' + ALTO + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' +
        (imagen ? ' /XObject << /Im1 ' + (base + paginas.length * 2) + ' 0 R >>' : '') + ' >> /Contents ' + idContenido + ' 0 R >>';
      objetos[idContenido] = '<< /Length ' + flujo.length + ' >>\nstream\n' + flujo + '\nendstream';
    });
    if (imagen) {
      objetos[base + paginas.length * 2] = '<< /Type /XObject /Subtype /Image /Width ' + imagen.pxAncho + ' /Height ' + imagen.pxAlto +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + imagen.jpeg.length + ' >>\nstream\n' +
        imagen.jpeg + '\nendstream';
    }
    objetos[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + paginas.length + ' >>';
    objetos[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objetos[5] = '<< /Title (' + escapar(aWinAnsi(opciones.titulo || 'Documento')) + ') /Producer (Donaciones y certificados) >>';

    var salida = '%PDF-1.4\n';
    var posiciones = [];
    for (var i = 1; i < objetos.length; i++) {
      posiciones[i] = salida.length;
      salida += i + ' 0 obj\n' + objetos[i] + '\nendobj\n';
    }
    var xref = salida.length;
    salida += 'xref\n0 ' + objetos.length + '\n0000000000 65535 f \n';
    for (var k = 1; k < objetos.length; k++) salida += ('0000000000' + posiciones[k]).slice(-10) + ' 00000 n \n';
    salida += 'trailer\n<< /Size ' + objetos.length + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';

    var bytes = new Uint8Array(salida.length);
    for (var b = 0; b < salida.length; b++) bytes[b] = salida.charCodeAt(b) & 255;
    return bytes;
  }

  App.utils = App.utils || {};
  App.utils.pdf = { crear: crear };
})((window.App = window.App || {}));
