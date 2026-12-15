(function (App) {
  'use strict';

  var c = App.ui.componentes;
  var LONGITUD_MINIMA = 8; // el servidor aplica la misma regla (backend/sesion.py)

  // Acceso al área de la ONG con el servidor local: la primera vez se crea la contraseña; después se inicia sesión.
  var acceso = {
    titulo: 'Acceso al área de la ONG',
    montar: function (cont) {
      var configurada = App.storage.claveConfigurada;
      var campos = [{
        nombre: 'clave', etiqueta: configurada ? 'Contraseña' : 'Crea una contraseña', tipo: 'clave', obligatorio: true,
        autocompletar: configurada ? 'current-password' : 'new-password',
        ayuda: configurada ? '' : 'Mínimo ' + LONGITUD_MINIMA + ' caracteres. Se guarda cifrada en la base de datos local.',
        validar: function (v) {
          return configurada || v.length >= LONGITUD_MINIMA ? null : 'La contraseña debe tener al menos ' + LONGITUD_MINIMA + ' caracteres.';
        }
      }];
      if (!configurada) {
        campos.push({
          nombre: 'repetir', etiqueta: 'Repite la contraseña', tipo: 'clave', obligatorio: true, autocompletar: 'new-password',
          validar: function (v, datos) { return v === datos.clave ? null : 'Las contraseñas no coinciden.'; }
        });
      }
      cont.innerHTML = '<h1 tabindex="-1">' + (configurada ? 'Acceso al área de la ONG' : 'Crea la contraseña del área de la ONG') + '</h1>' +
        '<p>' + (configurada
          ? 'Esta zona contiene los datos personales de las personas donantes. Introduce la contraseña para continuar.'
          : 'Es la primera vez que se abre el área de la ONG con la base de datos local: elige una contraseña para protegerla. ' +
            'Si la olvidas, se restablece con «python backend/servidor.py --restablecer-clave».') + '</p>' +
        '<div id="zona-form" class="tarjeta"></div>' +
        '<p><a href="#/inicio">Volver a la página pública</a></p>';
      var api = App.storage.adaptador();
      c.montarFormulario(cont.querySelector('#zona-form'), {
        id: 'form-acceso', esquema: { campos: campos }, valores: {}, textoGuardar: configurada ? 'Entrar' : 'Crear contraseña y entrar',
        alEnviar: function (valores) {
          // Primero la validación local; solo si es correcta se consulta al servidor.
          var local = App.domain.validacion.validar({ campos: campos }, valores);
          if (!local.valido) return { ok: false, errores: local.errores };
          return (configurada ? api.entrar(valores.clave) : api.crearClave(valores.clave)).then(function () {
            App.storage.autenticado = true;
            App.storage.claveConfigurada = true;
            return App.storage.cargar();
          }).then(function () {
            App.services.datos.numerarPendientes();
            return { ok: true };
          }, function (error) {
            return { ok: false, errores: { clave: error.message } };
          });
        },
        alExito: function () { App.ui.router.refrescar(); }
      });
    }
  };

  App.ui.vistaAcceso = acceso;
})((window.App = window.App || {}));
