(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;

  function alerta(tipo, mensaje) {
    var rol = tipo === 'error' ? 'alert' : 'status';
    return '<p class="alerta alerta-' + tipo + '" role="' + rol + '" tabindex="-1">' + esc(mensaje) + '</p>';
  }

  function opcionesHtml(campo, valor, contexto) {
    var inicial = '<option value="">' + esc(campo.sinSeleccion || 'Selecciona una opción') + '</option>';
    return inicial + campo.opciones(contexto).map(function (o) {
      return '<option value="' + esc(o.valor) + '"' + (o.valor === valor ? ' selected' : '') + '>' + esc(o.etiqueta) + '</option>';
    }).join('');
  }

  function controlHtml(campo, atributos, valor, contexto) {
    var v = valor === undefined || valor === null ? '' : valor;
    if (campo.tipo === 'select') {
      return '<select ' + atributos + '>' + opcionesHtml(campo, v, contexto) + '</select>';
    }
    if (campo.tipo === 'fecha') {
      return '<input type="date" max="' + App.utils.fechas.hoyIso() + '" value="' + esc(v) + '" ' + atributos + '>';
    }
    if (campo.tipo === 'clave') {
      return '<input type="password" autocomplete="' + (campo.autocompletar || 'off') + '" ' + atributos + '>';
    }
    if (campo.tipo === 'textarea') {
      return '<textarea rows="4" ' + atributos + '>' + esc(v) + '</textarea>';
    }
    var extra = campo.tipo === 'importe' ? ' inputmode="decimal"' : '';
    var auto = campo.autocompletar ? ' autocomplete="' + campo.autocompletar + '"' : ' autocomplete="off"';
    return '<input type="text" value="' + esc(v) + '"' + extra + auto + ' ' + atributos + '>';
  }

  // Un único componente para todos los campos de todos los formularios.
  function campoHtml(formId, campo, valor, error, contexto) {
    var id = formId + '-' + campo.nombre;
    var errId = id + '-error';
    var ayudaId = id + '-ayuda';
    var describedby = [];
    if (campo.ayuda) describedby.push(ayudaId);
    if (error) describedby.push(errId);
    var atributos = 'id="' + id + '" name="' + campo.nombre + '"' +
      (campo.obligatorio ? ' aria-required="true"' : '') +
      (error ? ' aria-invalid="true"' : '') +
      (describedby.length ? ' aria-describedby="' + describedby.join(' ') + '"' : '');
    var textoError = error ? '<p class="error" id="' + errId + '">' + esc(error) + '</p>' : '';
    var ayuda = campo.ayuda ? '<p class="ayuda" id="' + ayudaId + '">' + esc(campo.ayuda) + '</p>' : '';
    var marca = campo.obligatorio ? ' <span class="obligatorio">(obligatorio)</span>' : '';

    if (campo.tipo === 'logo') {
      var previa = valor && /^data:image\//.test(valor)
        ? '<img class="logo-previa" src="' + esc(valor) + '" alt="Vista previa del logotipo actual">' : '';
      return '<div class="campo"><label for="' + id + '-archivo">' + esc(campo.etiqueta) + '</label>' + ayuda +
        '<div class="logo-zona" data-logo-zona>' + previa + '</div>' +
        '<input type="hidden" id="' + id + '" name="' + campo.nombre + '" value="' + esc(valor || '') + '">' +
        '<input type="file" id="' + id + '-archivo" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-logo-archivo' +
        (describedby.length ? ' aria-describedby="' + describedby.join(' ') + '"' : '') + '>' +
        (previa ? ' <button type="button" class="boton boton-secundario" data-quitar-logo>Quitar logotipo</button>' : '') +
        textoError + '</div>';
    }

    if (campo.tipo === 'checkbox') {
      return '<div class="campo campo-check">' +
        '<input type="checkbox" ' + atributos + (valor ? ' checked' : '') + '>' +
        '<label for="' + id + '">' + esc(campo.etiqueta) + marca + '</label>' + ayuda + textoError + '</div>';
    }
    return '<div class="campo"><label for="' + id + '">' + esc(campo.etiqueta) + marca + '</label>' +
      ayuda + controlHtml(campo, atributos, valor, contexto) + textoError + '</div>';
  }

  function formularioHtml(o) {
    var errores = o.errores || {};
    var valores = o.valores || {};
    var campos = o.esquema.campos.map(function (campo) {
      return campoHtml(o.id, campo, valores[campo.nombre], errores[campo.nombre], o.contexto || {});
    }).join('');
    var resumen = Object.keys(errores).length
      ? alerta('error', 'Hay ' + Object.keys(errores).length + ' campo(s) con errores. Revísalos antes de continuar.')
      : '';
    return '<form id="' + o.id + '" novalidate>' + resumen + (o.avisoHtml || '') + campos +
      '<div class="acciones"><button type="submit" class="boton">' + esc(o.textoGuardar || 'Guardar') + '</button>' +
      (o.alCancelar ? '<button type="button" class="boton boton-secundario" data-cancelar>' + esc(o.textoCancelar || 'Cancelar') + '</button>' : '') +
      '</div></form>';
  }

  function leerValores(form, esquema) {
    var valores = {};
    esquema.campos.forEach(function (campo) {
      var el = form.elements[campo.nombre];
      valores[campo.nombre] = campo.tipo === 'checkbox' ? el.checked : el.value;
    });
    return valores;
  }

  // Logotipo: se lee el archivo, se reduce a 256 px como máximo y se guarda como PNG en base64.
  function reducirImagen(archivo, alTerminar, alFallar) {
    var lector = new FileReader();
    lector.onerror = alFallar;
    lector.onload = function () {
      var img = new Image();
      img.onerror = alFallar;
      img.onload = function () {
        var escala = Math.min(1, 256 / Math.max(img.width, img.height, 1));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * escala));
        canvas.height = Math.max(1, Math.round(img.height * escala));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        alTerminar(canvas.toDataURL('image/png'));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  function enlazarLogo(form) {
    var archivo = form.querySelector('[data-logo-archivo]');
    if (!archivo) return;
    var oculto = form.elements.logo;
    var zona = form.querySelector('[data-logo-zona]');
    archivo.addEventListener('change', function () {
      if (!archivo.files[0]) return;
      reducirImagen(archivo.files[0], function (url) {
        oculto.value = url;
        zona.innerHTML = '<img class="logo-previa" src="' + url + '" alt="Vista previa del logotipo nuevo">';
      }, function () {
        zona.innerHTML = '<p class="error" role="alert">No se pudo leer la imagen. Prueba con otro archivo.</p>';
      });
    });
    var quitar = form.querySelector('[data-quitar-logo]');
    if (quitar) {
      quitar.addEventListener('click', function () {
        oculto.value = '';
        zona.innerHTML = '';
        quitar.remove();
        archivo.focus();
      });
    }
  }

  // Pinta un formulario en `contenedor` y gestiona envío, errores y foco.
  // o: { id, esquema, valores, contexto, textoGuardar, avisoHtml, alEnviar(valores)→{ok,errores} o promesa de lo mismo,
  //      alExito(), alCancelar() }
  function montarFormulario(contenedor, o) {
    function pintar(valores, errores) {
      contenedor.innerHTML = formularioHtml(Object.assign({}, o, { valores: valores, errores: errores }));
      var form = contenedor.querySelector('form');
      enlazarLogo(form);
      function resolver(leidos, resultado) {
        if (resultado.ok) return o.alExito(leidos);
        pintar(leidos, resultado.errores);
        var primero = o.esquema.campos.find(function (c) { return resultado.errores[c.nombre]; });
        var el = primero && contenedor.querySelector('[name="' + primero.nombre + '"]');
        if (el) el.focus();
      }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var leidos = leerValores(form, o.esquema);
        var resultado = o.alEnviar(leidos);
        if (resultado && typeof resultado.then === 'function') { // envío al servidor: se espera la respuesta
          var boton = form.querySelector('button[type="submit"]');
          boton.disabled = true;
          boton.setAttribute('aria-busy', 'true');
          resultado.then(function (r) { resolver(leidos, r); }, function () {
            boton.disabled = false;
            boton.removeAttribute('aria-busy');
          });
        } else {
          resolver(leidos, resultado);
        }
      });
      var cancelar = form.querySelector('[data-cancelar]');
      if (cancelar) cancelar.addEventListener('click', o.alCancelar);
    }
    pintar(o.valores || {}, {});
  }

  // Tabla reutilizable. columnas: [{ titulo, texto(item, ctx) | html(item, ctx) }]
  function tablaHtml(o) {
    if (!o.filas.length) return '<p class="vacio">' + esc(o.vacio) + '</p>';
    var cabecera = o.columnas.map(function (c) { return '<th scope="col">' + esc(c.titulo) + '</th>'; }).join('');
    var filas = o.filas.map(function (item) {
      var celdas = o.columnas.map(function (c) {
        var contenido = c.html ? c.html(item, o.contexto) : esc(c.texto(item, o.contexto));
        return '<td data-label="' + esc(c.titulo) + '">' + contenido + '</td>';
      }).join('');
      return '<tr>' + celdas + '</tr>';
    }).join('');
    return '<div class="tabla-contenedor"><table class="tabla"><caption class="solo-lectores">' + esc(o.caption) +
      '</caption><thead><tr>' + cabecera + '</tr></thead><tbody>' + filas + '</tbody></table></div>';
  }

  var avisoDonanteHtml =
    '<div class="aviso-rgpd"><p><strong>Información básica de protección de datos.</strong> ' +
    'Responsable: la entidad (ficha de la entidad). Finalidad: registrar donaciones y emitir certificados ' +
    'fiscales. Base jurídica: consentimiento y obligación legal. Destinatarios: Agencia Tributaria cuando proceda. ' +
    'Derechos: acceso, rectificación, supresión y otros. Más información en la ' +
    '<a href="#/privacidad">política de privacidad</a>.</p></div>';

  App.ui = App.ui || {};
  App.ui.componentes = {
    avisoDonanteHtml: avisoDonanteHtml,
    alerta: alerta,
    montarFormulario: montarFormulario,
    tablaHtml: tablaHtml
  };
})((window.App = window.App || {}));
