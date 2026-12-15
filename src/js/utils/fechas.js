(function (App) {
  'use strict';

  function aIso(fecha) {
    var m = String(fecha.getMonth() + 1).padStart(2, '0');
    var d = String(fecha.getDate()).padStart(2, '0');
    return fecha.getFullYear() + '-' + m + '-' + d;
  }

  function hoyIso() {
    return aIso(new Date());
  }

  function esFechaIsoValida(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return false;
    var f = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return aIso(f) === iso;
  }

  // "2026-12-15" → "15/12/2026"
  function formatear(iso) {
    var p = String(iso).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
  }

  function ejercicio(iso) {
    return Number(String(iso).slice(0, 4));
  }

  App.utils = App.utils || {};
  App.utils.fechas = {
    hoyIso: hoyIso,
    esFechaIsoValida: esFechaIsoValida,
    formatear: formatear,
    ejercicio: ejercicio
  };
})((window.App = window.App || {}));
