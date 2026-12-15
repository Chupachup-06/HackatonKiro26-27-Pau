(function (App) {
  'use strict';

  var LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';
  var LETRAS_CONTROL_CIF = 'JABCDEFGHI';
  var CIF_SOLO_LETRA = 'KPQRSNW';
  var CIF_SOLO_DIGITO = 'ABEH';
  var CIF_TIPOS = 'ABCDEFGHJNPQRSUVW';

  function normalizar(nif) {
    return String(nif || '').toUpperCase().replace(/[\s-]/g, '');
  }

  function esDniNieValido(nif) {
    var m = /^([XYZ]|\d)(\d{7})([A-Z])$/.exec(nif);
    if (!m) return false;
    var prefijo = m[1] === 'X' ? '0' : m[1] === 'Y' ? '1' : m[1] === 'Z' ? '2' : m[1];
    return LETRAS_DNI[parseInt(prefijo + m[2], 10) % 23] === m[3];
  }

  function esCifValido(valor) {
    var nif = normalizar(valor);
    var m = /^([A-Z])(\d{7})([0-9A-Z])$/.exec(nif);
    if (!m || CIF_TIPOS.indexOf(m[1]) === -1) return false;
    var digitos = m[2];
    var suma = 0;
    for (var i = 0; i < 7; i++) {
      var d = parseInt(digitos[i], 10);
      if (i % 2 === 0) {
        d *= 2;
        d = Math.floor(d / 10) + (d % 10);
      }
      suma += d;
    }
    var control = (10 - (suma % 10)) % 10;
    var esperadoDigito = String(control);
    var esperadaLetra = LETRAS_CONTROL_CIF[control];
    var tipo = m[1];
    var c = m[3];
    if (CIF_SOLO_LETRA.indexOf(tipo) !== -1) return c === esperadaLetra;
    if (CIF_SOLO_DIGITO.indexOf(tipo) !== -1) return c === esperadoDigito;
    return c === esperadoDigito || c === esperadaLetra;
  }

  function esNifValido(valor) {
    var nif = normalizar(valor);
    return esDniNieValido(nif) || esCifValido(nif);
  }

  // Muestra solo los 3 últimos caracteres: ••••••567L
  function ocultarNif(valor) {
    var nif = normalizar(valor);
    if (nif.length <= 4) return nif;
    return '••••••' + nif.slice(-3);
  }

  // DNI o NIE = persona física; el resto (CIF) = persona jurídica.
  function esPersonaFisica(valor) {
    return esDniNieValido(normalizar(valor));
  }

  App.utils = App.utils || {};
  App.utils.nif = {
    esPersonaFisica: esPersonaFisica,
    normalizar: normalizar,
    esNifValido: esNifValido,
    esCifValido: esCifValido,
    ocultarNif: ocultarNif
  };
})((window.App = window.App || {}));
