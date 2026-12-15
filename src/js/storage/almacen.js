(function (App) {
  'use strict';

  // Estado en memoria (lectura síncrona para el resto de la app) con persistencia "write-through" en el adaptador.
  // Con el servidor solo se envían los cambios (operaciones por registro), no el estado completo: así dos
  // sesiones abiertas a la vez no se pisan los datos. Las escrituras se encolan para conservar el orden.
  var adaptador = App.storage.adaptadores.memoria;
  var cache = estadoVacio();
  var base = estadoVacio(); // último estado conocido del servidor, para calcular los cambios
  var cola = Promise.resolve();
  var pendientes = 0;
  var alFallar = function () {};

  function estadoVacio() {
    return { entidad: null, donantes: [], donaciones: [] };
  }

  function clonar(estado) {
    return JSON.parse(JSON.stringify(estado));
  }

  function igual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function porId(lista) {
    var mapa = {};
    lista.forEach(function (item) { mapa[item.id] = item; });
    return mapa;
  }

  // Cambios necesarios para pasar del estado `anterior` al `nuevo` (ver backend/db.py: aplicar_operaciones).
  function diferencias(anterior, nuevo) {
    var ops = [];
    var donacionesNuevas = porId(nuevo.donaciones);
    var donantesNuevos = porId(nuevo.donantes);
    var donacionesPrevias = porId(anterior.donaciones);
    var donantesPrevios = porId(anterior.donantes);

    function guardarDonante(d) { ops.push({ op: 'guardar_donante', datos: d }); }
    function guardarDonacion(d) { ops.push({ op: 'guardar_donacion', datos: d }); }

    // Las donaciones no se borran una a una (se anulan): que falte alguna solo ocurre al borrar todos los datos
    // o al cargar la demo, que sustituyen todo el contenido.
    if (anterior.donaciones.some(function (d) { return !donacionesNuevas[d.id]; })) {
      ops.push({ op: 'borrar_todo' });
      if (nuevo.entidad) ops.push({ op: 'guardar_entidad', datos: nuevo.entidad });
      nuevo.donantes.forEach(guardarDonante);
      nuevo.donaciones.forEach(guardarDonacion);
      return ops;
    }
    anterior.donantes.filter(function (d) { return !donantesNuevos[d.id]; }).forEach(function (d) {
      ops.push({ op: 'borrar_donante', id: d.id });
    });
    if (anterior.entidad && !nuevo.entidad) ops.push({ op: 'borrar_entidad' });
    else if (nuevo.entidad && !igual(anterior.entidad, nuevo.entidad)) ops.push({ op: 'guardar_entidad', datos: nuevo.entidad });
    nuevo.donantes.filter(function (d) { return !igual(donantesPrevios[d.id], d); }).forEach(guardarDonante);
    nuevo.donaciones.filter(function (d) { return !igual(donacionesPrevias[d.id], d); }).forEach(guardarDonacion);
    return ops;
  }

  function usar(nuevoAdaptador) {
    adaptador = nuevoAdaptador;
  }

  function cargar() {
    return adaptador.cargar().then(function (estado) {
      cache = Object.assign(estadoVacio(), estado || {});
      base = clonar(cache);
    });
  }

  // Sin sesión: solo la ficha de la entidad y cifras agregadas (sin datos personales).
  function cargarPublico() {
    return adaptador.cargarPublico().then(function (publico) {
      cache = Object.assign(estadoVacio(), { entidad: publico.entidad, resumenPublico: publico.resumen });
      base = clonar(cache);
    });
  }

  // Vuelve a leer del servidor para ver lo que hayan cambiado otras sesiones (si no hay escrituras en curso).
  function sincronizar() {
    if (!adaptador.acceso || !App.storage.autenticado || pendientes > 0) return Promise.resolve();
    return cargar().catch(function () {});
  }

  function leer() {
    return clonar(cache);
  }

  // El servidor puede corregir el número de certificado de una donación (p. ej. si otra sesión usó el mismo).
  function aplicarNumeros(respuesta) {
    var numeros = (respuesta && respuesta.numeros) || {};
    [cache, base].forEach(function (estado) {
      estado.donaciones.forEach(function (d) { if (numeros[d.id]) d.numero = numeros[d.id]; });
    });
  }

  function guardar(estado) {
    var instantanea = clonar(estado);
    var cambios = adaptador.acceso ? diferencias(base, instantanea) : null;
    cache = instantanea;
    base = clonar(instantanea);
    pendientes++;
    cola = cola.then(function () { return adaptador.guardar(clonar(instantanea), cambios); })
      .then(aplicarNumeros)
      .catch(function (error) {
        alFallar(error);
        // Tras un fallo se vuelve a leer del servidor: el estado local ya no es fiable.
        if (adaptador.acceso && error.status !== 401) return cargar().catch(function () {});
      })
      .then(function () { pendientes--; });
    return cola;
  }

  function borrar() {
    return guardar(estadoVacio());
  }

  function exportar() {
    var datos = clonar(cache);
    delete datos.resumenPublico;
    return JSON.stringify(datos, null, 2);
  }

  function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function alFallarGuardado(fn) {
    alFallar = fn;
  }

  Object.assign(App.storage, {
    usar: usar, cargar: cargar, cargarPublico: cargarPublico, sincronizar: sincronizar, leer: leer, guardar: guardar,
    borrar: borrar, exportar: exportar, nuevoId: nuevoId, alFallarGuardado: alFallarGuardado,
    diferencias: diferencias,
    adaptador: function () { return adaptador; }
  });
})((window.App = window.App || {}));
