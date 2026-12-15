(function (App) {
  'use strict';

  // Indicadores del cuadro de mando (lógica pura). ejercicio = año (número) o null para todos los años.
  function calcular(estado, ejercicio) {
    var f = App.domain.fiscal;
    var fechas = App.utils.fechas;
    var vigentes = f.vigentes(estado.donaciones);
    var donaciones = vigentes.filter(function (d) {
      return ejercicio === null || fechas.ejercicio(d.fecha) === ejercicio;
    });
    var total = donaciones.reduce(function (s, d) { return s + d.importeCentimos; }, 0);

    var ids = {};
    donaciones.forEach(function (d) { ids[d.donanteId] = true; });
    var donantesIds = Object.keys(ids);

    var porMes = [];
    for (var m = 0; m < 12; m++) porMes.push({ mes: m, totalCentimos: 0, numero: 0 });
    donaciones.forEach(function (d) {
      var mes = Number(d.fecha.slice(5, 7)) - 1;
      porMes[mes].totalCentimos += d.importeCentimos;
      porMes[mes].numero += 1;
    });

    var porPago = App.config.FORMAS_PAGO.map(function (p) {
      var delTipo = donaciones.filter(function (d) { return d.formaPago === p.valor; });
      return {
        valor: p.valor, etiqueta: p.etiqueta, numero: delTipo.length,
        totalCentimos: delTipo.reduce(function (s, d) { return s + d.importeCentimos; }, 0)
      };
    }).filter(function (p) { return p.numero > 0; })
      .sort(function (a, b) { return b.totalCentimos - a.totalCentimos; });

    var recurrentes = 0;
    if (ejercicio !== null) {
      donantesIds.forEach(function (id) {
        if (f.esRecurrente(f.deDonante(vigentes, id), ejercicio)) recurrentes++;
      });
    }
    var periodicas = donaciones.filter(function (d) { return d.periodicidad && d.periodicidad !== 'puntual'; }).length;

    return {
      ejercicio: ejercicio,
      totalCentimos: total,
      numDonaciones: donaciones.length,
      numDonantes: donantesIds.length,
      mediaCentimos: donaciones.length ? Math.round(total / donaciones.length) : 0,
      recurrentes: recurrentes,
      periodicas: periodicas,
      porMes: porMes,
      porPago: porPago
    };
  }

  App.domain = App.domain || {};
  App.domain.impacto = { calcular: calcular };
})((window.App = window.App || {}));
