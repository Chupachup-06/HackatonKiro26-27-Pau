(function (App) {
  'use strict';

  var almacen = App.storage;
  var validar = App.domain.validacion.validar;

  // Servicio CRUD genérico sobre una colección del almacén. Lo reutilizan donantes y donaciones.
  // opciones: { coleccion, esquema, contexto(estado), aItem(datos), aFormulario(item),
  //             validarExtra(datos, estado, idActual), puedeEliminar(item, estado) }
  function crearCrud(opciones) {
    var esquema = opciones.esquema;

    function listar() {
      return almacen.leer()[opciones.coleccion];
    }

    function obtener(id) {
      return listar().find(function (i) { return i.id === id; }) || null;
    }

    function contexto(idActual) {
      var estado = almacen.leer();
      return Object.assign({ idActual: idActual }, opciones.contexto ? opciones.contexto(estado) : {});
    }

    function aFormulario(item) {
      return opciones.aFormulario ? opciones.aFormulario(item) : item;
    }

    function guardar(datos, id) {
      var estado = almacen.leer();
      var resultado = validar(esquema, datos, contexto(id));
      var errores = Object.assign({}, resultado.errores);
      if (opciones.validarExtra) Object.assign(errores, opciones.validarExtra(datos, estado, id));
      if (Object.keys(errores).length > 0) return { ok: false, errores: errores };

      var lista = estado[opciones.coleccion];
      var nuevo = opciones.aItem(datos);
      var indice = lista.findIndex(function (i) { return i.id === id; });
      var bloqueo = indice >= 0 && opciones.puedeEditar ? opciones.puedeEditar(lista[indice]) : null;
      if (bloqueo) return { ok: false, errores: { _general: bloqueo } };
      var idFinal = id;
      if (indice >= 0) {
        lista[indice] = Object.assign({}, lista[indice], nuevo);
      } else {
        idFinal = almacen.nuevoId();
        lista.push(Object.assign({ id: idFinal }, nuevo));
      }
      if (opciones.preparar) opciones.preparar(estado);
      almacen.guardar(estado);
      return { ok: true, id: idFinal };
    }

    function eliminar(id) {
      var estado = almacen.leer();
      var item = estado[opciones.coleccion].find(function (i) { return i.id === id; });
      if (!item) return { ok: false, error: 'No se encuentra el elemento.' };
      var motivo = opciones.puedeEliminar ? opciones.puedeEliminar(item, estado) : null;
      if (motivo) return { ok: false, error: motivo };
      estado[opciones.coleccion] = estado[opciones.coleccion].filter(function (i) { return i.id !== id; });
      almacen.guardar(estado);
      return { ok: true };
    }

    return {
      esquema: esquema,
      listar: listar,
      obtener: obtener,
      contexto: contexto,
      aFormulario: aFormulario,
      guardar: guardar,
      eliminar: eliminar
    };
  }

  App.services = App.services || {};
  App.services.crearCrud = crearCrud;
})((window.App = window.App || {}));
