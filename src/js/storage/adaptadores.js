(function (App) {
  'use strict';

  // Un adaptador persiste el estado. Contrato:
  //   cargar(): Promise<estado>
  //   guardar(estado, operaciones): Promise<{ numeros? }>   (operaciones = cambios desde el último guardado)
  // Los adaptadores con `acceso: true` (el servidor) además exponen sesión, datos públicos y donación pública.

  function errorHttp(respuesta, cuerpo) {
    var error = new Error((cuerpo && cuerpo.error) || 'El servidor respondió ' + respuesta.status);
    error.status = respuesta.status;
    error.errores = cuerpo && cuerpo.errores;
    return error;
  }

  function pedir(metodo, ruta, datos) {
    var opciones = { method: metodo, cache: 'no-store', credentials: 'same-origin' };
    if (datos !== undefined) {
      opciones.headers = { 'Content-Type': 'application/json' };
      opciones.body = JSON.stringify(datos);
    }
    return fetch(ruta, opciones).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (cuerpo) {
        if (!r.ok) throw errorHttp(r, cuerpo);
        return cuerpo;
      });
    });
  }

  // Base de datos SQLite a través del servidor local (backend/servidor.py).
  var api = {
    acceso: true,
    cargar: function () { return pedir('GET', '/api/estado'); },
    guardar: function (estado, operaciones) { return pedir('POST', '/api/operaciones', { operaciones: operaciones }); },
    cargarPublico: function () { return pedir('GET', '/api/publico'); },
    donar: function (datos) { return pedir('POST', '/api/donar', datos); },
    sesion: function () { return pedir('GET', '/api/sesion'); },
    entrar: function (clave) { return pedir('POST', '/api/sesion', { clave: clave }); },
    crearClave: function (clave) { return pedir('POST', '/api/sesion/crear', { clave: clave }); },
    salir: function () { return pedir('DELETE', '/api/sesion'); }
  };

  // Modo sin servidor: los datos se guardan en el navegador (localStorage), solo en este equipo y navegador.
  var CLAVE_NAVEGADOR = 'donaciones-estado-v1';
  var navegador = {
    cargar: function () {
      return new Promise(function (resolver) {
        try { resolver(JSON.parse(localStorage.getItem(CLAVE_NAVEGADOR))); } catch (e) { resolver(null); }
      });
    },
    guardar: function (estado) {
      return new Promise(function (resolver, rechazar) {
        try { localStorage.setItem(CLAVE_NAVEGADOR, JSON.stringify(estado)); resolver({}); } catch (e) { rechazar(e); }
      });
    },
    clave: CLAVE_NAVEGADOR
  };

  // Solo para tests: no persiste nada.
  var memoria = {
    cargar: function () { return Promise.resolve(null); },
    guardar: function () { return Promise.resolve({}); }
  };

  App.storage = App.storage || {};
  App.storage.adaptadores = { api: api, navegador: navegador, memoria: memoria };
})((window.App = window.App || {}));
