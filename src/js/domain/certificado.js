(function (App) {
  'use strict';

  // Art. 24.3.e: destino del donativo en cumplimiento de la finalidad específica de la entidad.
  // Si la ficha incluye la misión, se cita para concretar esa finalidad.
  function textoDestino(entidad) {
    var mision = String(entidad.mision || '').trim();
    var base = App.config.TEXTOS_CERTIFICADO.destino;
    return mision ? base + ' Misión de la entidad: ' + mision : base;
  }

  // Construye el modelo del certificado para UNA o VARIAS donaciones de un mismo donante
  // (el certificado individual y el anual comparten esta función).
  // Devuelve { ok: true, modelo } o { ok: false, error }.
  function construir(donaciones, donante, entidad, fechaEmision, ejercicio) {
    if (!entidad) return { ok: false, error: 'Primero debes completar la ficha de la entidad.' };
    if (!entidad.acogidaLey49) {
      return { ok: false, error: 'La entidad no está acogida al régimen fiscal de la Ley 49/2002: no puede emitir certificados.' };
    }
    if (!donante) return { ok: false, error: 'No se encuentra la persona donante.' };
    if (!donaciones || donaciones.length === 0) return { ok: false, error: 'No hay donaciones que certificar.' };
    if (donaciones.some(function (d) { return d.anulada; })) {
      return { ok: false, error: 'Esta donación está anulada: no se puede emitir su certificado.' };
    }

    var total = donaciones.reduce(function (suma, d) { return suma + d.importeCentimos; }, 0);
    return {
      ok: true,
      modelo: {
        textos: App.config.TEXTOS_CERTIFICADO,
        destino: textoDestino(entidad),
        entidad: { denominacion: entidad.denominacion, nif: entidad.nif, domicilio: entidad.domicilio },
        donante: { nombre: donante.nombre, nif: donante.nif, domicilio: donante.domicilio },
        donaciones: donaciones.map(function (d) {
          return { id: d.id, fecha: d.fecha, importeCentimos: d.importeCentimos, formaPago: d.formaPago };
        }),
        totalCentimos: total,
        numero: donaciones.length === 1 ? (donaciones[0].numero || donaciones[0].id) : null,
        fechaEmision: fechaEmision,
        ejercicio: ejercicio || null
      }
    };
  }

  App.domain = App.domain || {};
  App.domain.certificado = { construir: construir };
})((window.App = window.App || {}));
