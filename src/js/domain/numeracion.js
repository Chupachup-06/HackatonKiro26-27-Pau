(function (App) {
  'use strict';

  // Numeración correlativa de las donaciones por ejercicio (AAAA-NNNN). Es el número que figura en el certificado
  // individual. Una vez asignado no cambia (ni al editar la donación ni al borrar otras).
  var FORMATO = /^(\d{4})-(\d{4,})$/;

  function formatear(anio, secuencia) {
    return anio + '-' + String(secuencia).padStart(4, '0');
  }

  // Da número a las donaciones que no lo tienen (las más antiguas primero) y devuelve cuántas ha numerado.
  // Modifica la lista que recibe.
  function asignarNumeros(donaciones) {
    var ultimo = {};
    donaciones.forEach(function (d) {
      var m = FORMATO.exec(d.numero || '');
      if (m) ultimo[m[1]] = Math.max(ultimo[m[1]] || 0, Number(m[2]));
    });
    var pendientes = donaciones
      .map(function (d, posicion) { return { d: d, posicion: posicion }; })
      .filter(function (x) { return !x.d.numero; })
      .sort(function (a, b) {
        if (a.d.fecha !== b.d.fecha) return a.d.fecha < b.d.fecha ? -1 : 1;
        return a.posicion - b.posicion;
      });
    pendientes.forEach(function (x) {
      var anio = x.d.fecha.slice(0, 4);
      ultimo[anio] = (ultimo[anio] || 0) + 1;
      x.d.numero = formatear(anio, ultimo[anio]);
    });
    return pendientes.length;
  }

  App.domain = App.domain || {};
  App.domain.numeracion = { asignarNumeros: asignarNumeros, FORMATO: FORMATO };
})((window.App = window.App || {}));
