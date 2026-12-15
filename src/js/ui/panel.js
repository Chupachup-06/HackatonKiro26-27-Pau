(function (App) {
  'use strict';

  // Cuadro de mando de impacto para la ONG: cifras clave, evolución mensual y formas de pago.
  // Cada gráfico tiene una tabla equivalente (accesibilidad) y usa un único tono (una sola serie).
  var esc = App.utils.dom.escapeHtml;
  var dinero = App.utils.dinero;
  var c = App.ui.componentes;

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function euros(centimos) { return dinero.formatear(centimos); }

  // Escala "bonita" para el eje: devuelve el máximo redondeado (en euros).
  function maximoEje(maxCentimos) {
    var e = Math.max(maxCentimos / 100, 1);
    var pot = Math.pow(10, Math.floor(Math.log10(e)));
    var n = e / pot;
    var paso = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return paso * pot;
  }

  function cifraEje(valor) {
    return valor >= 1000 ? (valor / 1000).toString().replace('.', ',') + ' k€' : valor + ' €';
  }

  function graficoMensual(imp) {
    var W = 360, H = 220, izq = 52, der = 6, arriba = 16, abajo = 28;
    var anchoUtil = W - izq - der, altoUtil = H - arriba - abajo;
    var max = Math.max.apply(null, imp.porMes.map(function (m) { return m.totalCentimos; }));
    var tope = maximoEje(max);
    var paso = anchoUtil / 12, barra = 18;
    var y = function (valorEuros) { return arriba + altoUtil - (valorEuros / tope) * altoUtil; };
    var rejilla = [0, 0.5, 1].map(function (f) {
      var v = tope * f;
      return '<line x1="' + izq + '" x2="' + (W - der) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="g-rejilla"/>' +
        '<text x="' + (izq - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" class="g-texto">' + cifraEje(v) + '</text>';
    }).join('');
    var barras = imp.porMes.map(function (m, i) {
      var x = izq + i * paso + (paso - barra) / 2;
      var alto = m.totalCentimos > 0 ? Math.max(6, (m.totalCentimos / 100 / tope) * altoUtil) : 0;
      var etiqueta = MESES_LARGOS[i] + ': ' + euros(m.totalCentimos) + ' en ' + m.numero + (m.numero === 1 ? ' donación' : ' donaciones');
      var rect = m.totalCentimos > 0
        ? '<path class="g-barra" d="M' + x.toFixed(1) + ' ' + (arriba + altoUtil).toFixed(1) + 'v-' + Math.max(alto - 4, 0).toFixed(1) +
          'q0 -4 4 -4h' + (barra - 8) + 'q4 0 4 4v' + Math.max(alto - 4, 0).toFixed(1) + 'z"><title>' + esc(etiqueta) + '</title></path>'
        : '';
      var valor = m.totalCentimos === max && max > 0
        ? '<text x="' + (x + barra / 2).toFixed(1) + '" y="' + (arriba + altoUtil - alto - 5).toFixed(1) + '" text-anchor="middle" class="g-valor">' + esc(euros(m.totalCentimos)) + '</text>'
        : '';
      return rect + valor + '<text x="' + (x + barra / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" class="g-texto">' + MESES[i].charAt(0).toUpperCase() + '</text>';
    }).join('');
    var resumen = 'Gráfico de barras con lo recaudado cada mes de ' + imp.ejercicio + '. Total: ' + euros(imp.totalCentimos) + '. Los datos exactos están en la tabla siguiente.';
    return '<svg class="grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(resumen) + '">' + rejilla + barras + '</svg>';
  }

  function tablaMensual(imp) {
    return c.tablaHtml({
      caption: 'Recaudación por mes de ' + imp.ejercicio, filas: imp.porMes.filter(function (m) { return m.numero > 0; }),
      vacio: 'No hay donaciones en este ejercicio.',
      columnas: [
        { titulo: 'Mes', texto: function (m) { return MESES_LARGOS[m.mes]; } },
        { titulo: 'Donaciones', texto: function (m) { return String(m.numero); } },
        { titulo: 'Total', texto: function (m) { return euros(m.totalCentimos); } }
      ]
    });
  }

  function barrasPago(imp) {
    if (!imp.porPago.length) return '<p class="vacio">No hay donaciones en este ejercicio.</p>';
    var max = imp.porPago[0].totalCentimos;
    return '<ul class="barras-h">' + imp.porPago.map(function (p) {
      var pct = max ? Math.max(2, Math.round(p.totalCentimos / max * 100)) : 0;
      return '<li><span class="bh-etiqueta">' + esc(p.etiqueta) + '</span>' +
        '<span class="bh-pista" aria-hidden="true"><span class="bh-barra" data-ancho="' + pct + '"></span></span>' +
        '<span class="bh-valor">' + esc(euros(p.totalCentimos)) + ' · ' + p.numero + '</span></li>';
    }).join('') + '</ul>';
  }

  function cifra(valor, etiqueta) {
    return '<li class="cifra"><span class="cifra-valor">' + esc(valor) + '</span><span class="cifra-etiqueta">' + esc(etiqueta) + '</span></li>';
  }

  var panel = {
    titulo: 'Cuadro de mando',
    montar: function (cont) {
      var estado = App.storage.leer();
      var anios = App.domain.fiscal.ejercicios(estado.donaciones);
      if (!anios.length) {
        cont.innerHTML = '<h1 tabindex="-1">Cuadro de mando</h1>' +
          c.alerta('aviso', 'Todavía no hay donaciones. Registra alguna o carga los datos de demostración en «Mis datos».');
        return;
      }
      cont.innerHTML = '<h1 tabindex="-1">Cuadro de mando</h1>' +
        '<p>El impacto de las donaciones recibidas por la entidad.</p>' +
        '<div class="campo"><label for="panel-ejercicio">Ejercicio</label><select id="panel-ejercicio">' +
        anios.map(function (a) { return '<option value="' + a + '">' + a + '</option>'; }).join('') + '</select></div>' +
        '<div id="panel-contenido"></div>';
      var select = cont.querySelector('#panel-ejercicio');
      var zona = cont.querySelector('#panel-contenido');

      function pintar() {
        var imp = App.domain.impacto.calcular(App.storage.leer(), Number(select.value));
        var historico = App.domain.impacto.calcular(App.storage.leer(), null);
        zona.innerHTML =
          '<ul class="cifras">' + cifra(euros(imp.totalCentimos), 'recaudados en ' + imp.ejercicio) +
          cifra(String(imp.numDonantes), 'personas donantes') + cifra(String(imp.numDonaciones), 'donaciones') +
          cifra(euros(imp.mediaCentimos), 'donación media') + cifra(String(imp.recurrentes), 'donantes recurrentes') +
          cifra(String(imp.periodicas), 'donaciones periódicas') + '</ul>' +
          '<p class="ayuda">Total histórico: ' + esc(euros(historico.totalCentimos)) + ' de ' + historico.numDonantes + ' personas donantes.</p>' +
          '<section class="tarjeta" aria-labelledby="h-mes"><h2 id="h-mes">Recaudación mensual de ' + imp.ejercicio + '</h2>' +
          graficoMensual(imp) +
          '<details class="detalle"><summary>Ver los datos en tabla</summary>' + tablaMensual(imp) + '</details></section>' +
          '<section class="tarjeta" aria-labelledby="h-pago"><h2 id="h-pago">Formas de pago</h2>' + barrasPago(imp) + '</section>';
        // El ancho se fija desde JS: la CSP del servidor no permite atributos style en línea.
        zona.querySelectorAll('[data-ancho]').forEach(function (barra) {
          barra.style.width = barra.getAttribute('data-ancho') + '%';
        });
      }
      select.addEventListener('change', pintar);
      pintar();
    }
  };

  App.ui.vistasPanel = { panel: panel };
})((window.App = window.App || {}));
