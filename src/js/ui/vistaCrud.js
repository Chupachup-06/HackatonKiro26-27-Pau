(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var c = App.ui.componentes;

  // Vista genérica "formulario + listado" reutilizada por donantes y donaciones.
  // o: { titulo, descripcion, servicio, columnas, singular, etiquetaItem(item, ctx),
  //      valoresIniciales(), avisoHtml, requisito(ctx)→mensaje|null, accionesExtra(item)→html,
  //      anular: { esquema, aplicar(id, valores)→{ok,errores}, estaAnulado(item) } }
  // Con `anular` los registros no se eliminan: se anulan indicando el motivo y quedan en el listado.
  function crearVistaCrud(o) {
    function montar(contenedor) {
      var editandoId = null;
      var anulandoId = null;
      var mensaje = '';

      function pintar() {
        var ctx = o.servicio.contexto(editandoId);
        var bloqueo = o.requisito ? o.requisito(ctx) : null;
        var items = o.servicio.listar();

        contenedor.innerHTML =
          '<h1 tabindex="-1">' + esc(o.titulo) + '</h1><p>' + esc(o.descripcion) + '</p>' +
          '<div id="mensajes">' + mensaje + '</div>' +
          '<section class="tarjeta" aria-labelledby="titulo-form"><h2 id="titulo-form">' +
          (anulandoId ? 'Anular ' : editandoId ? 'Editar ' : 'Nuevo/a ') + esc(o.singular) + '</h2>' +
          (bloqueo ? c.alerta('aviso', bloqueo) : '<div id="zona-form"></div>') + '</section>' +
          '<section class="tarjeta" aria-labelledby="titulo-lista"><h2 id="titulo-lista">Listado</h2>' +
          c.tablaHtml({
            caption: o.titulo, filas: items, contexto: ctx, vacio: 'Todavía no hay registros.',
            columnas: o.columnas.concat([{
              titulo: 'Acciones',
              html: function (item) {
                if (o.anular && o.anular.estaAnulado(item)) return '<span class="estado-anulada">Sin acciones: anulada</span>';
                var nombre = esc(o.etiquetaItem(item, ctx));
                var ultimo = o.anular
                  ? '<button type="button" class="boton boton-peligro" data-anular="' + esc(item.id) + '" aria-label="Anular ' + nombre + '">Anular</button>'
                  : '<button type="button" class="boton boton-peligro" data-eliminar="' + esc(item.id) + '" aria-label="Eliminar ' + nombre + '">Eliminar</button>';
                return '<div class="acciones-fila">' +
                  '<button type="button" class="boton boton-secundario" data-editar="' + esc(item.id) + '" aria-label="Editar ' + nombre + '">Editar</button>' +
                  (o.accionesExtra ? o.accionesExtra(item, nombre) : '') + ultimo + '</div>';
              }
            }])
          }) + '</section>';

        var zona = contenedor.querySelector('#zona-form');
        if (zona && anulandoId) {
          c.montarFormulario(zona, {
            id: 'form-anular', esquema: o.anular.esquema, valores: {}, textoGuardar: 'Confirmar anulación',
            alCancelar: function () { anulandoId = null; pintar(); },
            alEnviar: function (valores) { return o.anular.aplicar(anulandoId, valores); },
            alExito: function () {
              mensaje = c.alerta('ok', o.singular + ' anulado/a. Se conserva en el listado con su número.');
              anulandoId = null;
              pintar();
              contenedor.querySelector('#mensajes p').focus();
            }
          });
        } else if (zona) {
          var existente = editandoId ? o.servicio.aFormulario(o.servicio.obtener(editandoId)) : null;
          c.montarFormulario(zona, {
            id: 'form-' + o.singular.toLowerCase(),
            esquema: o.servicio.esquema,
            valores: existente || (o.valoresIniciales ? o.valoresIniciales() : {}),
            contexto: ctx,
            avisoHtml: o.avisoHtml,
            textoGuardar: editandoId ? 'Guardar cambios' : 'Añadir',
            alCancelar: editandoId ? function () { editandoId = null; pintar(); } : null,
            alEnviar: function (valores) { return o.servicio.guardar(valores, editandoId); },
            alExito: function () {
              mensaje = c.alerta('ok', o.singular + ' guardado/a correctamente.');
              editandoId = null;
              pintar();
              contenedor.querySelector('#mensajes p').focus();
            }
          });
        }
      }

      contenedor.addEventListener('click', function (e) {
        var botonEditar = e.target.closest('[data-editar]');
        var botonEliminar = e.target.closest('[data-eliminar]');
        var botonAnular = e.target.closest('[data-anular]');
        if (botonAnular) {
          anulandoId = botonAnular.getAttribute('data-anular');
          editandoId = null;
          mensaje = '';
          pintar();
          contenedor.querySelector('form [name]').focus();
        } else if (botonEditar) {
          editandoId = botonEditar.getAttribute('data-editar');
          anulandoId = null;
          mensaje = '';
          pintar();
          contenedor.querySelector('form [name]').focus();
        } else if (botonEliminar) {
          if (!window.confirm('¿Seguro que quieres eliminar este registro?')) return;
          var r = o.servicio.eliminar(botonEliminar.getAttribute('data-eliminar'));
          mensaje = r.ok ? c.alerta('ok', 'Registro eliminado.') : c.alerta('error', r.error);
          editandoId = null;
          pintar();
          contenedor.querySelector('#mensajes p').focus();
        }
      });

      pintar();
    }
    return { titulo: o.titulo, montar: montar };
  }

  App.ui.crearVistaCrud = crearVistaCrud;
})((window.App = window.App || {}));
