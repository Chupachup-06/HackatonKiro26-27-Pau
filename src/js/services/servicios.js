(function (App) {
  'use strict';

  var almacen = App.storage;
  var esquemas = App.domain.esquemas;
  var nifUtil = App.utils.nif;
  var dinero = App.utils.dinero;
  var crearCrud = App.services.crearCrud;

  var donantes = crearCrud({
    coleccion: 'donantes',
    esquema: esquemas.donante,
    contexto: function (estado) { return { donantes: estado.donantes }; },
    aItem: function (d) {
      return {
        nombre: d.nombre.trim(),
        nif: nifUtil.normalizar(d.nif),
        domicilio: d.domicilio.trim(),
        consentimiento: true,
        versionConsentimiento: App.config.VERSION_TEXTOS_LEGALES
      };
    },
    validarExtra: function (datos, estado, idActual) {
      var nif = nifUtil.normalizar(datos.nif);
      var repetido = estado.donantes.some(function (d) { return d.nif === nif && d.id !== idActual; });
      return repetido ? { nif: 'Ya existe un donante con este NIF.' } : {};
    },
    puedeEliminar: function (donante, estado) {
      var tiene = estado.donaciones.some(function (d) { return d.donanteId === donante.id; });
      return tiene ? 'No se puede eliminar un donante con donaciones registradas.' : null;
    }
  });

  var donaciones = crearCrud({
    coleccion: 'donaciones',
    esquema: esquemas.donacion,
    contexto: function (estado) { return { donantes: estado.donantes }; },
    preparar: function (estado) { App.domain.numeracion.asignarNumeros(estado.donaciones); },
    puedeEditar: function (donacion) {
      return donacion.anulada ? 'Una donación anulada no se puede modificar.' : null;
    },
    puedeEliminar: function () {
      return 'Las donaciones no se eliminan, porque ya tienen número de certificado: anúlala indicando el motivo.';
    },
    aItem: function (d) {
      return {
        donanteId: d.donanteId,
        fecha: d.fecha,
        importeCentimos: dinero.eurosACentimos(d.importe),
        formaPago: d.formaPago,
        periodicidad: d.periodicidad || 'puntual'
      };
    },
    aFormulario: function (d) {
      return Object.assign({}, d, {
        importe: dinero.centimosATexto(d.importeCentimos),
        periodicidad: d.periodicidad === 'puntual' ? '' : d.periodicidad
      });
    }
  });

  // Anular conserva la donación y su número (el certificado ya pudo entregarse) pero la excluye de todos los cómputos.
  function anularDonacion(id, datos) {
    var resultado = App.domain.validacion.validar(esquemas.anulacion, datos);
    if (!resultado.valido) return { ok: false, errores: resultado.errores };
    var estado = almacen.leer();
    var donacion = estado.donaciones.find(function (d) { return d.id === id; });
    if (!donacion) return { ok: false, errores: { _general: 'No se encuentra la donación.' } };
    if (donacion.anulada) return { ok: false, errores: { _general: 'La donación ya está anulada.' } };
    donacion.anulada = true;
    donacion.motivoAnulacion = String(datos.motivo).trim();
    donacion.fechaAnulacion = App.utils.fechas.hoyIso();
    almacen.guardar(estado);
    return { ok: true };
  }

  var entidad = {
    esquema: esquemas.entidad,
    obtener: function () { return almacen.leer().entidad; },
    guardar: function (datos) {
      var resultado = App.domain.validacion.validar(esquemas.entidad, datos);
      if (!resultado.valido) return { ok: false, errores: resultado.errores };
      var estado = almacen.leer();
      estado.entidad = {
        denominacion: datos.denominacion.trim(),
        nif: nifUtil.normalizar(datos.nif),
        domicilio: datos.domicilio.trim(),
        acogidaLey49: Boolean(datos.acogidaLey49),
        mision: String(datos.mision || '').trim(),
        email: String(datos.email || '').trim(),
        telefono: String(datos.telefono || '').trim(),
        logo: String(datos.logo || '')
      };
      almacen.guardar(estado);
      return { ok: true };
    }
  };

  function generarCertificado(donacionId) {
    var estado = almacen.leer();
    var donacion = estado.donaciones.find(function (d) { return d.id === donacionId; });
    if (!donacion) return { ok: false, error: 'No se encuentra la donación.' };
    var donante = estado.donantes.find(function (d) { return d.id === donacion.donanteId; });
    return App.domain.certificado.construir([donacion], donante, estado.entidad, App.utils.fechas.hoyIso());
  }

  // Donación hecha por la propia persona donante desde la página pública.
  // Si el NIF ya existe con el mismo nombre y domicilio se reutiliza el donante; si los datos difieren se rechaza
  // para no mostrar ni modificar datos de otra persona (el certificado incluye el domicilio guardado).
  function registrarDonacionPublica(datos) {
    var resultado = App.domain.validacion.validar(esquemas.donacionPublica, datos, {});
    if (!resultado.valido) return { ok: false, errores: resultado.errores };
    var estado = almacen.leer();
    if (!estado.entidad) return { ok: false, errores: { _general: 'La entidad todavía no ha configurado su ficha.' } };
    if (!estado.entidad.acogidaLey49) {
      return { ok: false, errores: { _general: 'La entidad no está acogida a la Ley 49/2002 y no puede emitir certificados.' } };
    }
    var nif = nifUtil.normalizar(datos.nif);
    var normalizar = function (t) { return String(t).trim().toLowerCase().replace(/\s+/g, ' '); };
    var existente = estado.donantes.find(function (d) { return d.nif === nif; });
    var donanteId;
    if (existente) {
      if (normalizar(existente.nombre) !== normalizar(datos.nombre) ||
          normalizar(existente.domicilio) !== normalizar(datos.domicilio)) {
        return { ok: false, errores: { nif: 'Este NIF ya está registrado con otros datos. Contacta con la entidad.' } };
      }
      donanteId = existente.id;
    } else {
      donanteId = almacen.nuevoId();
      estado.donantes.push({
        id: donanteId, nombre: datos.nombre.trim(), nif: nif, domicilio: datos.domicilio.trim(), consentimiento: true,
        versionConsentimiento: App.config.VERSION_TEXTOS_LEGALES
      });
    }
    var donacionId = almacen.nuevoId();
    estado.donaciones.push({
      id: donacionId, donanteId: donanteId, fecha: App.utils.fechas.hoyIso(),
      importeCentimos: dinero.eurosACentimos(datos.importe), formaPago: datos.formaPago,
      periodicidad: datos.periodicidad || 'puntual'
    });
    App.domain.numeracion.asignarNumeros(estado.donaciones);
    almacen.guardar(estado);
    return { ok: true, donacionId: donacionId, donanteId: donanteId };
  }

  // Con servidor, la donación pública la registra el servidor (la persona donante no puede leer los datos de los
  // demás donantes); sin servidor se registra en local. Devuelve el resultado o una promesa con el resultado.
  var CLAVE_DONACION_PUBLICA = 'donacion-publica-';

  function guardarEnSesion(respuesta) {
    try { sessionStorage.setItem(CLAVE_DONACION_PUBLICA + respuesta.donacionId, JSON.stringify(respuesta)); } catch (e) { /* sin almacenamiento */ }
  }

  function leerDeSesion(donacionId) {
    try { return JSON.parse(sessionStorage.getItem(CLAVE_DONACION_PUBLICA + donacionId)); } catch (e) { return null; }
  }

  function donarPublico(datos) {
    var adaptador = almacen.adaptador();
    if (!adaptador.acceso) return registrarDonacionPublica(datos);
    var resultado = App.domain.validacion.validar(esquemas.donacionPublica, datos, {});
    if (!resultado.valido) return Promise.resolve({ ok: false, errores: resultado.errores });
    return adaptador.donar({
      nombre: datos.nombre.trim(), nif: nifUtil.normalizar(datos.nif), domicilio: datos.domicilio.trim(),
      importeCentimos: dinero.eurosACentimos(datos.importe), formaPago: datos.formaPago,
      periodicidad: datos.periodicidad || 'puntual', consentimiento: true,
      versionConsentimiento: App.config.VERSION_TEXTOS_LEGALES
    }).then(function (respuesta) {
      guardarEnSesion(respuesta);
      var refresco = almacen.sincronizar();
      return refresco.then(function () { return { ok: true, donacionId: respuesta.donacionId, donanteId: respuesta.donante.id }; });
    }, function (error) {
      return { ok: false, errores: error.errores || { _general: error.message } };
    });
  }

  // Datos de la pantalla de agradecimiento: certificado, donación y el resto de donaciones de esa persona.
  function datosGracias(donacionId) {
    var estado = almacen.leer();
    var donacion = estado.donaciones.find(function (d) { return d.id === donacionId; });
    if (donacion) {
      var certificado = generarCertificado(donacionId);
      return Object.assign({ donacion: donacion, suyas: App.domain.fiscal.deDonante(estado.donaciones, donacion.donanteId) }, certificado);
    }
    var guardada = leerDeSesion(donacionId);
    var propia = guardada && guardada.donaciones.find(function (d) { return d.id === donacionId; });
    if (!propia) return { ok: false, error: 'No se encuentra la donación.' };
    return Object.assign({ donacion: propia, suyas: guardada.donaciones },
      App.domain.certificado.construir([propia], guardada.donante, guardada.entidad, App.utils.fechas.hoyIso()));
  }

  // Cifras de la página pública: sin sesión llegan agregadas del servidor; con los datos completos se calculan.
  function resumenPublico() {
    var estado = almacen.leer();
    if (estado.resumenPublico) return estado.resumenPublico;
    var impacto = App.domain.impacto.calcular(estado, null);
    return { totalCentimos: impacto.totalCentimos, numDonantes: impacto.numDonantes, numDonaciones: impacto.numDonaciones };
  }

  // Certificado anual: agrupa las donaciones de un donante en un ejercicio.
  function generarCertificadoAnual(donanteId, ejercicio) {
    var estado = almacen.leer();
    var donante = estado.donantes.find(function (d) { return d.id === donanteId; });
    var anio = Number(ejercicio);
    var delAnio = App.domain.fiscal.delEjercicio(App.domain.fiscal.deDonante(estado.donaciones, donanteId), anio);
    if (!delAnio.length) return { ok: false, error: 'Esta persona donante no tiene donaciones en el ejercicio ' + ejercicio + '.' };
    return App.domain.certificado.construir(delAnio, donante, estado.entidad, App.utils.fechas.hoyIso(), anio);
  }

  function historicoDonante(donanteId) {
    var estado = almacen.leer();
    var donante = estado.donantes.find(function (d) { return d.id === donanteId; });
    if (!donante) return null;
    var f = App.domain.fiscal;
    var suyas = f.deDonante(estado.donaciones, donanteId).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var anios = f.ejercicios(suyas).map(function (e) {
      return { ejercicio: e, totalCentimos: f.totalesPorEjercicio(suyas)[e], recurrente: f.esRecurrente(suyas, e) };
    });
    return { donante: donante, donaciones: suyas, ejercicios: anios };
  }

  function csvModelo182(ejercicio) {
    return App.domain.fiscal.csvModelo182(almacen.leer(), Number(ejercicio));
  }

  // Fichero de presentación del modelo 182 (formato AEAT) con los avisos que la entidad debe revisar.
  function ficheroModelo182(ejercicio) {
    return App.domain.modelo182.generar(almacen.leer(), Number(ejercicio));
  }

  function ejerciciosConDonaciones() {
    return App.domain.fiscal.ejercicios(almacen.leer().donaciones);
  }

  function cargarDemo() {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    App.domain.numeracion.asignarNumeros(estado.donaciones);
    almacen.guardar(estado);
  }

  // Da número a las donaciones guardadas antes de existir la numeración (bases de datos antiguas).
  function numerarPendientes() {
    var estado = almacen.leer();
    if (App.domain.numeracion.asignarNumeros(estado.donaciones) > 0) almacen.guardar(estado);
  }

  App.services.entidad = entidad;
  App.services.donantes = donantes;
  App.services.donaciones = donaciones;
  App.services.anularDonacion = anularDonacion;
  App.services.generarCertificado = generarCertificado;
  App.services.generarCertificadoAnual = generarCertificadoAnual;
  App.services.registrarDonacionPublica = registrarDonacionPublica;
  App.services.donarPublico = donarPublico;
  App.services.datosGracias = datosGracias;
  App.services.resumenPublico = resumenPublico;
  App.services.historicoDonante = historicoDonante;
  App.services.csvModelo182 = csvModelo182;
  App.services.ficheroModelo182 = ficheroModelo182;
  App.services.ejerciciosConDonaciones = ejerciciosConDonaciones;
  App.services.datos = {
    cargarDemo: cargarDemo, exportar: almacen.exportar, borrar: almacen.borrar, numerarPendientes: numerarPendientes
  };
})((window.App = window.App || {}));
