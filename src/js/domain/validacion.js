(function (App) {
  'use strict';

  function vacio(valor) {
    return valor === undefined || valor === null || String(valor).trim() === '' || valor === false;
  }

  // Validación genérica para cualquier esquema (entidad, donante, donación).
  // Devuelve { valido, errores: { campo: mensaje } }.
  function validar(esquema, datos, contexto) {
    var errores = {};
    esquema.campos.forEach(function (campo) {
      var valor = datos[campo.nombre];
      if (campo.obligatorio && vacio(valor)) {
        errores[campo.nombre] = campo.mensajeObligatorio || 'Este campo es obligatorio.';
        return;
      }
      if (!vacio(valor) && campo.validar) {
        var mensaje = campo.validar(valor, datos, contexto || {});
        if (mensaje) errores[campo.nombre] = mensaje;
      }
    });
    return { valido: Object.keys(errores).length === 0, errores: errores };
  }

  App.domain = App.domain || {};
  App.domain.validacion = { validar: validar };
})((window.App = window.App || {}));
