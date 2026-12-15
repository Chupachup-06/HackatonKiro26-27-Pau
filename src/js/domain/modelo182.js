(function (App) {
  'use strict';

  // Fichero de presentación del modelo 182 según el diseño de registro de la AEAT (ejercicio 2025):
  // registros de 250 posiciones, un registro de declarante (tipo 1) y uno por donante (tipo 2).
  // Fuente: https://sede.agenciatributaria.gob.es/static_files/Sede/Disenyo_registro/DR_100_199/DR_Modelo_182_2025.pdf
  // Cada ejercicio puede cambiar el diseño: revisar el PDF oficial antes de presentar.
  var LONGITUD = 250;
  var SALTO = '\r\n';
  var NATURALEZA_DECLARANTE = '1'; // entidad beneficiaria del Título III de la Ley 49/2002
  var TIPO_SOPORTE = 'T'; // transmisión telemática
  var PROVINCIA_DESCONOCIDA = '00';

  // ---------- formatos de campo ----------
  function numerico(valor, longitud) {
    var t = String(Math.max(0, Math.round(Number(valor) || 0)));
    if (t.length > longitud) throw new Error('Número demasiado grande para un campo de ' + longitud + ' posiciones.');
    return t.padStart(longitud, '0');
  }

  // Alfanumérico: mayúsculas, sin vocales acentuadas ni caracteres especiales, ajustado a la izquierda.
  function texto(valor, longitud) {
    var t = String(valor || '').toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD')
      .replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ')
      .replace(/[^A-Z0-9Ñ .,&\/-]/g, ' ');
    return t.slice(0, longitud).padEnd(longitud, ' ');
  }

  function blancos(longitud) {
    return ''.padEnd(longitud, ' ');
  }

  // NIF ajustado a la derecha y relleno de ceros por la izquierda.
  function nif(valor) {
    return App.utils.nif.normalizar(valor).padStart(9, '0').slice(-9);
  }

  // Los dos primeros dígitos del código postal coinciden con el código de provincia de la AEAT (01–52).
  function provinciaDe(domicilio) {
    var m = /(?:^|\D)(\d{5})(?:\D|$)/.exec(String(domicilio || ''));
    if (!m) return null;
    var codigo = Number(m[1].slice(0, 2));
    return codigo >= 1 && codigo <= 52 ? m[1].slice(0, 2) : null;
  }

  function telefono9(valor) {
    return numerico(String(valor || '').replace(/\D/g, '').slice(-9) || 0, 9);
  }

  // ---------- registros ----------
  function registroDeclarante(entidad, ejercicio, numRegistros, totalCentimos) {
    return '1' + '182' + numerico(ejercicio, 4) + nif(entidad.nif) + texto(entidad.denominacion, 40) + TIPO_SOPORTE +
      telefono9(entidad.telefono) + blancos(40) + numerico(0, 13) + blancos(2) + numerico(0, 13) +
      numerico(numRegistros, 9) + numerico(totalCentimos, 15) + NATURALEZA_DECLARANTE + blancos(77) + blancos(13);
  }

  function registroDeclarado(entidad, fila, provincia) {
    return '2' + '182' + numerico(fila.ejercicio, 4) + nif(entidad.nif) + nif(fila.nifDonante) + blancos(9) +
      texto(fila.nombre, 40) + provincia + fila.clave + numerico(fila.porcentaje * 100, 5) +
      numerico(fila.importeCentimos, 13) + blancos(1) + numerico(0, 2) + numerico(0, 5) + fila.naturaleza +
      blancos(1) + numerico(0, 4) + blancos(1) + blancos(20) + fila.recurrencia + blancos(9) + blancos(40) + blancos(69);
  }

  // Devuelve { texto, registros, avisos }. `avisos` lista lo que la entidad debe revisar antes de presentar.
  function generar(estado, ejercicio) {
    var entidad = estado.entidad;
    var avisos = [];
    if (!entidad) return { texto: '', registros: 0, avisos: ['Falta la ficha de la entidad.'] };
    var filas = App.domain.fiscal.filasModelo182(estado, ejercicio);
    if (!entidad.telefono || !/\d{9}/.test(String(entidad.telefono).replace(/\D/g, ''))) {
      avisos.push('La ficha de la entidad no tiene un teléfono de 9 cifras (campo "persona con quien relacionarse").');
    }
    avisos.push('El nombre de la persona de contacto queda en blanco: complétalo al presentar.');
    var lineas = filas.map(function (fila) {
      var provincia = provinciaDe(fila.domicilio);
      if (!provincia) {
        provincia = PROVINCIA_DESCONOCIDA;
        avisos.push('El domicilio de ' + fila.nombre + ' no incluye un código postal válido: falta el código de provincia.');
      }
      return registroDeclarado(entidad, fila, provincia);
    });
    if (filas.some(function (f) { return f.naturaleza === 'F'; })) {
      avisos.push('Las personas físicas deben constar como primer apellido, segundo apellido y nombre (orden que exige la AEAT).');
    }
    var total = filas.reduce(function (suma, f) { return suma + f.importeCentimos; }, 0);
    var registros = [registroDeclarante(entidad, ejercicio, filas.length, total)].concat(lineas);
    registros.forEach(function (r) {
      if (r.length !== LONGITUD) throw new Error('Registro de ' + r.length + ' posiciones: debe tener ' + LONGITUD + '.');
    });
    return { texto: registros.join(SALTO) + SALTO, registros: filas.length, avisos: avisos };
  }

  // El fichero se entrega en ISO-8859-1 (un byte por carácter).
  function aBytes(textoFichero) {
    var bytes = new Uint8Array(textoFichero.length);
    for (var i = 0; i < textoFichero.length; i++) bytes[i] = textoFichero.charCodeAt(i) & 0xff;
    return bytes;
  }

  App.domain = App.domain || {};
  App.domain.modelo182 = {
    generar: generar, aBytes: aBytes, provinciaDe: provinciaDe, texto: texto, LONGITUD: LONGITUD,
    PROVINCIA_DESCONOCIDA: PROVINCIA_DESCONOCIDA
  };
})((window.App = window.App || {}));
