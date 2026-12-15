(function (App) {
  'use strict';

  // Lógica fiscal pura (sin DOM): totales por ejercicio, recurrencia, simulador IRPF y modelo 182.
  var cfg = App.config;

  function ejercicioDe(donacion) {
    return App.utils.fechas.ejercicio(donacion.fecha);
  }

  // Las donaciones anuladas se conservan (y conservan su número) pero no computan en ningún total ni informe.
  function vigentes(donaciones) {
    return donaciones.filter(function (d) { return !d.anulada; });
  }

  function deDonante(donaciones, donanteId) {
    return donaciones.filter(function (d) { return d.donanteId === donanteId; });
  }

  // { 2025: 12000, 2026: 5000 } con los céntimos donados por ejercicio.
  function totalesPorEjercicio(donaciones) {
    var totales = {};
    vigentes(donaciones).forEach(function (d) {
      var e = ejercicioDe(d);
      totales[e] = (totales[e] || 0) + d.importeCentimos;
    });
    return totales;
  }

  function ejercicios(donaciones) {
    return Object.keys(totalesPorEjercicio(donaciones)).map(Number).sort(function (a, b) { return b - a; });
  }

  function delEjercicio(donaciones, ejercicio) {
    return vigentes(donaciones)
      .filter(function (d) { return ejercicioDe(d) === ejercicio; })
      .sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
  }

  // Donante recurrente (art. 68.3 LIRPF): ha donado a la entidad en los dos ejercicios anteriores
  // y el importe de cada ejercicio es igual o superior al del anterior.
  function esRecurrente(donacionesDonante, ejercicio) {
    var t = totalesPorEjercicio(donacionesDonante);
    var a = t[ejercicio - 2], b = t[ejercicio - 1], c = t[ejercicio];
    return Boolean(a && b && c && b >= a && c >= b);
  }

  // Simulador de la deducción en la cuota del IRPF por donativos a entidades de la Ley 49/2002.
  // entrada: { importeCentimos, recurrente, baseLiquidableCentimos? (opcional) }
  function simularDeduccion(entrada) {
    var p = cfg.DEDUCCION_IRPF;
    var importe = Math.max(0, Math.round(entrada.importeCentimos || 0));
    var base = importe;
    var limitado = false;
    if (entrada.baseLiquidableCentimos > 0) {
      var tope = Math.floor(entrada.baseLiquidableCentimos * p.limiteBaseLiquidable);
      if (importe > tope) { base = tope; limitado = true; }
    }
    var tramo1 = Math.min(base, p.tramoInicialCentimos);
    var tramo2 = base - tramo1;
    var pctResto = entrada.recurrente ? p.porcentajeRecurrente : p.porcentajeResto;
    var ded1 = Math.round(tramo1 * p.porcentajeInicial);
    var ded2 = Math.round(tramo2 * pctResto);
    return {
      baseDeduccionCentimos: base,
      limitado: limitado,
      pctResto: pctResto,
      tramos: [
        { base: tramo1, porcentaje: p.porcentajeInicial, deduccion: ded1 },
        { base: tramo2, porcentaje: pctResto, deduccion: ded2 }
      ],
      deduccionCentimos: ded1 + ded2
    };
  }

  // Porcentaje de deducción que se declara en el modelo 182 (campo "% de deducción"), en puntos (p. ej. 40).
  // Personas físicas (IRPF): el de la parte que excede de 250 €; si el total no llega, el del primer tramo.
  // Personas jurídicas (Impuesto sobre Sociedades): porcentaje único, mayor si hay recurrencia.
  function porcentajeModelo182(totalCentimos, fisica, recurrente) {
    if (!fisica) {
      var s = cfg.DEDUCCION_SOCIEDADES;
      return Math.round((recurrente ? s.porcentajeRecurrente : s.porcentaje) * 100);
    }
    var p = cfg.DEDUCCION_IRPF;
    if (totalCentimos <= p.tramoInicialCentimos) return Math.round(p.porcentajeInicial * 100);
    return Math.round((recurrente ? p.porcentajeRecurrente : p.porcentajeResto) * 100);
  }

  // Filas del modelo 182 (declaración informativa de donativos) para un ejercicio: un registro por donante.
  function filasModelo182(estado, ejercicio) {
    var filas = [];
    estado.donantes.forEach(function (donante) {
      var suyas = deDonante(estado.donaciones, donante.id);
      var delAnio = delEjercicio(suyas, ejercicio);
      if (!delAnio.length) return;
      var total = delAnio.reduce(function (s, d) { return s + d.importeCentimos; }, 0);
      var fisica = App.utils.nif.esPersonaFisica(donante.nif);
      var recurrente = esRecurrente(suyas, ejercicio);
      filas.push({
        ejercicio: ejercicio,
        nifDonante: donante.nif,
        nombre: donante.nombre,
        domicilio: donante.domicilio,
        clave: 'A', // A = donativos a entidades de la Ley 49/2002 (no prioritarios)
        importeCentimos: total,
        naturaleza: fisica ? 'F' : 'J',
        recurrencia: recurrente ? '1' : '2', // 1 = recurrente, 2 = no
        porcentaje: porcentajeModelo182(total, fisica, recurrente)
      });
    });
    return filas;
  }

  function celdaCsv(valor) {
    var t = String(valor);
    return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }

  // CSV (separador ;, importes con coma): hoja de revisión legible. El fichero oficial está en domain/modelo182.js.
  function csvModelo182(estado, ejercicio) {
    var cab = ['Ejercicio', 'NIF donante', 'Nombre o razón social', 'Clave', 'Importe (EUR)', 'Naturaleza', 'Recurrencia',
      '% deducción', 'NIF declarante', 'Denominación declarante'];
    var e = estado.entidad || {};
    var lineas = filasModelo182(estado, ejercicio).map(function (f) {
      return [f.ejercicio, f.nifDonante, f.nombre, f.clave, App.utils.dinero.centimosATexto(f.importeCentimos),
        f.naturaleza, f.recurrencia, f.porcentaje, e.nif || '', e.denominacion || ''].map(celdaCsv).join(';');
    });
    return '\ufeff' + [cab.join(';')].concat(lineas).join('\r\n') + '\r\n';
  }

  App.domain = App.domain || {};
  App.domain.fiscal = {
    vigentes: vigentes,
    deDonante: deDonante,
    totalesPorEjercicio: totalesPorEjercicio,
    ejercicios: ejercicios,
    delEjercicio: delEjercicio,
    esRecurrente: esRecurrente,
    simularDeduccion: simularDeduccion,
    filasModelo182: filasModelo182,
    csvModelo182: csvModelo182
  };
})((window.App = window.App || {}));
