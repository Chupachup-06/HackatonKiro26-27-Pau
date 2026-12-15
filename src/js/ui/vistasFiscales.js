(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var fechas = App.utils.fechas;
  var dinero = App.utils.dinero;
  var nifUtil = App.utils.nif;
  var c = App.ui.componentes;
  var S = App.services;

  function pct(x) { return Math.round(x * 100) + ' %'; }

  // ---------- Histórico por donante ----------
  var historial = {
    titulo: 'Histórico del donante',
    montar: function (cont, params) {
      var h = S.historicoDonante(params[0]);
      if (!h) {
        cont.innerHTML = '<h1 tabindex="-1">Histórico del donante</h1>' + c.alerta('error', 'No se encuentra la persona donante.') +
          '<p><a href="#/donantes">Volver a donantes</a></p>';
        return;
      }
      var d = h.donante;
      var resumen = c.tablaHtml({
        caption: 'Resumen por ejercicio', filas: h.ejercicios, vacio: 'Todavía no hay donaciones.',
        columnas: [
          { titulo: 'Ejercicio', texto: function (e) { return String(e.ejercicio); } },
          { titulo: 'Total donado', texto: function (e) { return dinero.formatear(e.totalCentimos); } },
          { titulo: 'Donante recurrente', texto: function (e) { return e.recurrente ? 'Sí' : 'No'; } },
          {
            titulo: 'Certificado',
            html: function (e) {
              return '<a class="boton boton-secundario" href="#/certificado-anual/' + esc(d.id) + '/' + e.ejercicio +
                '" aria-label="Certificado anual ' + e.ejercicio + ' de ' + esc(d.nombre) + '">Certificado anual</a>';
            }
          }
        ]
      });
      var detalle = c.tablaHtml({
        caption: 'Donaciones del donante', filas: h.donaciones, vacio: 'Todavía no hay donaciones.',
        columnas: [
          { titulo: 'Fecha', texto: function (x) { return fechas.formatear(x.fecha); } },
          { titulo: 'Importe', texto: function (x) { return dinero.formatear(x.importeCentimos); } },
          { titulo: 'Forma de pago', texto: function (x) { return App.config.etiquetaPago(x.formaPago); } },
          { titulo: 'Periodicidad', texto: function (x) { return App.config.etiquetaPeriodicidad(x.periodicidad); } },
          { titulo: 'Estado', texto: function (x) { return x.anulada ? 'Anulada: ' + x.motivoAnulacion : 'Vigente'; } },
          {
            titulo: 'Certificado',
            html: function (x) {
              if (x.anulada) return 'No disponible';
              return '<a class="boton boton-secundario" href="#/certificado/' + esc(x.id) + '" aria-label="Certificado de la donación del ' +
                esc(fechas.formatear(x.fecha)) + '">Individual</a>';
            }
          }
        ]
      });
      cont.innerHTML = '<h1 tabindex="-1">Histórico de ' + esc(d.nombre) + '</h1>' +
        '<p>NIF ' + esc(nifUtil.ocultarNif(d.nif)) + ' · ' + esc(App.utils.privacidad.ocultarDomicilio(d.domicilio)) + '</p>' +
        '<div class="acciones no-imprimir"><a class="boton boton-secundario" href="#/donantes">Volver a donantes</a></div>' +
        '<section class="tarjeta" aria-labelledby="h-resumen"><h2 id="h-resumen">Resumen por ejercicio</h2>' + resumen + '</section>' +
        '<section class="tarjeta" aria-labelledby="h-detalle"><h2 id="h-detalle">Todas las donaciones</h2>' + detalle + '</section>';
    }
  };

  // ---------- Certificado anual ----------
  var certificadoAnual = {
    titulo: 'Certificado anual',
    montar: function (cont, params) {
      var r = S.generarCertificadoAnual(params[0], params[1]);
      if (!r.ok) {
        cont.innerHTML = '<h1 tabindex="-1">Certificado anual</h1>' + c.alerta('error', r.error) +
          '<p><a href="#/donantes">Volver a donantes</a></p>';
        return;
      }
      cont.innerHTML = '<h1 class="no-imprimir" tabindex="-1">Certificado anual ' + esc(params[1]) + '</h1>' +
        App.ui.accionesImpresionHtml('#/historial/' + params[0], 'Volver al histórico') +
        App.ui.certificadoHtml(r.modelo);
      App.ui.enlazarImpresion(cont, r.modelo);
    }
  };

  // ---------- Informes fiscales: simulador IRPF + modelo 182 ----------
  function opcionesEjercicio(anios, seleccionado) {
    return anios.map(function (a) {
      return '<option value="' + a + '"' + (a === seleccionado ? ' selected' : '') + '>' + a + '</option>';
    }).join('');
  }

  function simuladorHtml(donantes, anios, valores, resultado) {
    var opcDonantes = '<option value="">Selecciona una persona donante</option>' + donantes.map(function (d) {
      return '<option value="' + esc(d.id) + '"' + (d.id === valores.donanteId ? ' selected' : '') + '>' + esc(d.nombre) + '</option>';
    }).join('');
    return '<form id="form-simulador" novalidate>' +
      '<div class="campo"><label for="sim-donante">Donante <span class="obligatorio">(obligatorio)</span></label>' +
      '<select id="sim-donante" name="donanteId" aria-required="true">' + opcDonantes + '</select></div>' +
      '<div class="campo"><label for="sim-ejercicio">Ejercicio</label>' +
      '<select id="sim-ejercicio" name="ejercicio">' + opcionesEjercicio(anios, valores.ejercicio) + '</select></div>' +
      '<div class="campo"><label for="sim-base">Base liquidable del donante (€)</label>' +
      '<p class="ayuda" id="sim-base-ayuda">Opcional. Si la indicas, se aplica el límite del 10 % de la base liquidable.</p>' +
      '<input type="text" id="sim-base" name="base" inputmode="decimal" autocomplete="off" aria-describedby="sim-base-ayuda" value="' + esc(valores.base || '') + '"></div>' +
      '<div class="acciones"><button type="submit" class="boton">Simular deducción</button></div></form>' +
      '<div id="resultado-simulador" role="status" tabindex="-1">' + (resultado || '') + '</div>';
  }

  function resultadoSimulacion(donante, ejercicio, baseTexto) {
    var estado = App.storage.leer();
    if (!donante) return c.alerta('error', 'Selecciona una persona donante.');
    if (!nifUtil.esPersonaFisica(donante.nif)) {
      return c.alerta('aviso', 'El simulador calcula la deducción en el IRPF (personas físicas). ' +
        'Las personas jurídicas tributan por el Impuesto sobre Sociedades, con otros porcentajes.');
    }
    var suyas = App.domain.fiscal.deDonante(estado.donaciones, donante.id);
    var total = App.domain.fiscal.totalesPorEjercicio(suyas)[ejercicio] || 0;
    if (!total) return c.alerta('aviso', 'Esta persona no tiene donaciones en ' + ejercicio + '.');
    var baseLiq = 0;
    if (baseTexto && String(baseTexto).trim() !== '') {
      baseLiq = dinero.eurosACentimos(baseTexto);
      if (isNaN(baseLiq)) return c.alerta('error', 'La base liquidable no es un importe válido (máximo 2 decimales).');
    }
    var recurrente = App.domain.fiscal.esRecurrente(suyas, ejercicio);
    var r = App.domain.fiscal.simularDeduccion({ importeCentimos: total, recurrente: recurrente, baseLiquidableCentimos: baseLiq });
    var filas = r.tramos.map(function (t, i) {
      return '<tr><td data-label="Tramo">' + (i === 0 ? 'Primeros 250 €' : 'Resto') + '</td>' +
        '<td data-label="Base">' + esc(dinero.formatear(t.base)) + '</td>' +
        '<td data-label="Porcentaje">' + pct(t.porcentaje) + '</td>' +
        '<td data-label="Deducción">' + esc(dinero.formatear(t.deduccion)) + '</td></tr>';
    }).join('');
    return '<h3>Resultado para ' + esc(donante.nombre) + ' · ' + ejercicio + '</h3>' +
      '<p>Total donado en el ejercicio: <strong>' + esc(dinero.formatear(total)) + '</strong>. ' +
      (recurrente
        ? 'Se detecta <strong>donante recurrente</strong> (ha donado en los dos ejercicios anteriores con importes iguales o crecientes): el resto se deduce al 45 %.'
        : 'No se detecta recurrencia: el resto se deduce al 40 %.') + '</p>' +
      (r.limitado ? c.alerta('aviso', 'Se aplica el límite del 10 % de la base liquidable: solo se computan ' + dinero.formatear(r.baseDeduccionCentimos) + '.') : '') +
      '<div class="tabla-contenedor"><table class="tabla"><caption class="solo-lectores">Cálculo de la deducción</caption><thead><tr>' +
      '<th scope="col">Tramo</th><th scope="col">Base</th><th scope="col">Porcentaje</th><th scope="col">Deducción</th></tr></thead><tbody>' + filas + '</tbody></table></div>' +
      '<p class="total-deduccion">Deducción estimada en la cuota del IRPF: <strong>' + esc(dinero.formatear(r.deduccionCentimos)) + '</strong></p>' +
      '<p class="ayuda">Estimación orientativa según los porcentajes estatales de la Ley 35/2006 para donativos a entidades de la Ley 49/2002. ' +
      'No incluye deducciones autonómicas. Debe contrastarse con la normativa vigente de cada ejercicio.</p>';
  }

  function tablaModelo182(estado, ejercicio) {
    var filas = App.domain.fiscal.filasModelo182(estado, ejercicio);
    return c.tablaHtml({
      caption: 'Registros del modelo 182', filas: filas, vacio: 'No hay donaciones en este ejercicio.',
      columnas: [
        { titulo: 'NIF', texto: function (f) { return nifUtil.ocultarNif(f.nifDonante); } },
        { titulo: 'Nombre o razón social', texto: function (f) { return f.nombre; } },
        { titulo: 'Clave', texto: function (f) { return f.clave; } },
        { titulo: 'Importe', texto: function (f) { return dinero.formatear(f.importeCentimos); } },
        { titulo: 'Naturaleza', texto: function (f) { return f.naturaleza === 'F' ? 'Física' : 'Jurídica'; } },
        { titulo: 'Recurrencia', texto: function (f) { return f.recurrencia === '1' ? 'Sí' : 'No'; } },
        { titulo: '% deducción', texto: function (f) { return f.porcentaje + ' %'; } }
      ]
    });
  }

  var informes = {
    titulo: 'Informes fiscales',
    montar: function (cont) {
      var donantes = S.donantes.listar();
      var anios = S.ejerciciosConDonaciones();
      if (!anios.length) {
        cont.innerHTML = '<h1 tabindex="-1">Informes fiscales</h1>' +
          c.alerta('aviso', 'Todavía no hay donaciones. Registra alguna o carga los datos de demostración en «Mis datos».');
        return;
      }
      var ejercicio = anios[0];
      var valores = { donanteId: '', ejercicio: ejercicio, base: '' };

      cont.innerHTML = '<h1 tabindex="-1">Informes fiscales</h1>' +
        '<p>Simula la deducción en el IRPF de cada donante y prepara los datos del modelo 182.</p>' +
        '<section class="tarjeta" aria-labelledby="h-sim"><h2 id="h-sim">Simulador de la deducción en el IRPF</h2>' +
        simuladorHtml(donantes, anios, valores) + '</section>' +
        '<section class="tarjeta" aria-labelledby="h-182"><h2 id="h-182">Modelo 182: declaración informativa de donativos</h2>' +
        '<div class="campo"><label for="m182-ejercicio">Ejercicio</label>' +
        '<select id="m182-ejercicio">' + opcionesEjercicio(anios, ejercicio) + '</select></div>' +
        '<div id="tabla-182"></div>' +
        '<div id="avisos-182"></div>' +
        '<div class="acciones"><button type="button" class="boton" data-descargar-182-oficial>Descargar fichero del modelo 182</button>' +
        '<button type="button" class="boton boton-secundario" data-descargar-182>Descargar hoja de revisión (CSV)</button></div>' +
        '<p class="ayuda">El fichero sigue el diseño de registro de la Agencia Tributaria (registros de 250 posiciones, ISO-8859-1) ' +
        'para presentarlo en la sede electrónica; la deducción autonómica queda a cero. El CSV es solo una hoja legible para revisar los datos. ' +
        'Comprueba siempre el diseño vigente de cada ejercicio antes de presentar.</p></section>';

      function pintar182() {
        var anio = Number(cont.querySelector('#m182-ejercicio').value);
        cont.querySelector('#tabla-182').innerHTML = tablaModelo182(App.storage.leer(), anio);
      }
      pintar182();
      cont.querySelector('#m182-ejercicio').addEventListener('change', pintar182);
      cont.querySelector('[data-descargar-182-oficial]').addEventListener('click', function () {
        var anio = cont.querySelector('#m182-ejercicio').value;
        var r = S.ficheroModelo182(anio);
        cont.querySelector('#avisos-182').innerHTML = c.alerta('aviso', 'Antes de presentarlo, revisa: ' + r.avisos.join(' '));
        App.utils.dom.descargarBytes('modelo182-' + anio + '.txt', App.domain.modelo182.aBytes(r.texto), 'text/plain;charset=iso-8859-1');
      });
      cont.querySelector('[data-descargar-182]').addEventListener('click', function () {
        var anio = cont.querySelector('#m182-ejercicio').value;
        App.utils.dom.descargarTexto('modelo182-' + anio + '.csv', S.csvModelo182(anio), 'text/csv;charset=utf-8');
      });

      cont.querySelector('#form-simulador').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        var donante = S.donantes.obtener(f.elements.donanteId.value);
        var html = resultadoSimulacion(donante, Number(f.elements.ejercicio.value), f.elements.base.value);
        var zona = cont.querySelector('#resultado-simulador');
        zona.innerHTML = html;
        zona.focus();
      });
    }
  };

  App.ui.vistasFiscales = {
    historial: historial,
    'certificado-anual': certificadoAnual,
    informes: informes
  };
})((window.App = window.App || {}));
