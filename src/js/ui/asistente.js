(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var c = App.ui.componentes;
  var S = App.services;

  var PASOS = [
    { id: 'entidad', titulo: 'Entidad' },
    { id: 'donante', titulo: 'Donante' },
    { id: 'donacion', titulo: 'Donación' },
    { id: 'certificado', titulo: 'Certificado' }
  ];

  // Mismo esquema sin un campo (en el asistente el donante ya está elegido).
  function sinCampo(esquema, nombre) {
    return { campos: esquema.campos.filter(function (campo) { return campo.nombre !== nombre; }) };
  }

  function indicadorHtml(actual) {
    var indiceActual = PASOS.findIndex(function (p) { return p.id === actual; });
    var items = PASOS.map(function (p, i) {
      var estado = i < indiceActual ? 'hecho' : i === indiceActual ? 'actual' : 'pendiente';
      var interior = '<span class="paso-num" aria-hidden="true">' + (estado === 'hecho' ? '✓' : i + 1) + '</span>' +
        '<span class="paso-titulo">' + esc(p.titulo) + '</span>';
      var contenido = estado === 'hecho' && p.id !== 'certificado'
        ? '<button type="button" class="paso-enlace" data-ir="' + p.id + '">' + interior +
          '<span class="solo-lectores"> (completado; volver a este paso)</span></button>'
        : '<span class="paso-fijo">' + interior + (estado === 'actual' ? '<span class="solo-lectores"> (paso actual)</span>' : '') + '</span>';
      return '<li class="paso paso-' + estado + '"' + (estado === 'actual' ? ' aria-current="step"' : '') + '>' + contenido + '</li>';
    }).join('');
    return '<ol class="pasos no-imprimir" aria-label="Progreso">' + items + '</ol>';
  }

  function montar(cont) {
    var estado = { paso: S.entidad.obtener() ? 'donante' : 'entidad', donanteId: null, donacionId: null };
    var idGuardado = null;

    // Cada paso pinta su contenido en `zona`.
    var pasos = {
      entidad: function (zona) {
        c.montarFormulario(zona, {
          id: 'form-entidad',
          esquema: S.entidad.esquema,
          valores: S.entidad.obtener() || {},
          textoGuardar: 'Guardar y continuar',
          alEnviar: S.entidad.guardar,
          alExito: function () { App.ui.layout.actualizar('asistente'); ir('donante'); }
        });
      },

      donante: function (zona) {
        var donantes = S.donantes.listar();
        var opciones = donantes.map(function (d) {
          return '<option value="' + esc(d.id) + '"' + (d.id === estado.donanteId ? ' selected' : '') + '>' +
            esc(d.nombre + ' · ' + App.utils.nif.ocultarNif(d.nif)) + '</option>';
        }).join('');
        zona.innerHTML = (donantes.length
          ? '<div class="bloque"><h3>Elegir un donante registrado</h3><div class="campo"><label for="sel-donante">Donante</label>' +
            '<select id="sel-donante"><option value="">Selecciona una persona donante</option>' + opciones + '</select>' +
            '<p class="error" id="err-donante" hidden>Selecciona un donante para continuar.</p></div>' +
            '<button type="button" class="boton" data-usar-donante>Continuar con este donante</button></div>' +
            '<p class="separador"><span>o registra uno nuevo</span></p>'
          : '') +
          '<h3>Nuevo donante</h3><div id="zona-donante"></div>' +
          '<div class="acciones"><button type="button" class="boton boton-secundario" data-ir="entidad">Atrás</button></div>';

        var usar = zona.querySelector('[data-usar-donante]');
        if (usar) {
          usar.addEventListener('click', function () {
            var select = zona.querySelector('#sel-donante');
            var error = zona.querySelector('#err-donante');
            error.hidden = !!select.value;
            select.setAttribute('aria-describedby', 'err-donante');
            if (!select.value) return select.focus();
            estado.donanteId = select.value;
            ir('donacion');
          });
        }

        c.montarFormulario(zona.querySelector('#zona-donante'), {
          id: 'form-donante',
          esquema: S.donantes.esquema,
          valores: {},
          contexto: S.donantes.contexto(),
          avisoHtml: c.avisoDonanteHtml,
          textoGuardar: 'Guardar y continuar',
          alEnviar: function (valores) {
            var r = S.donantes.guardar(valores);
            if (r.ok) idGuardado = r.id;
            return r;
          },
          alExito: function () { estado.donanteId = idGuardado; ir('donacion'); }
        });
      },

      donacion: function (zona) {
        var donante = S.donantes.obtener(estado.donanteId);
        if (!donante) return ir('donante');
        zona.innerHTML = '<p class="resumen">Donante: <strong>' + esc(donante.nombre) + '</strong> · NIF ' +
          esc(App.utils.nif.ocultarNif(donante.nif)) + ' <button type="button" class="enlace" data-ir="donante">Cambiar</button></p>' +
          '<div id="zona-donacion"></div>';
        c.montarFormulario(zona.querySelector('#zona-donacion'), {
          id: 'form-donacion',
          esquema: sinCampo(S.donaciones.esquema, 'donanteId'),
          valores: { fecha: App.utils.fechas.hoyIso() },
          textoGuardar: 'Guardar y generar certificado',
          textoCancelar: 'Atrás',
          alCancelar: function () { ir('donante'); },
          alEnviar: function (valores) {
            var r = S.donaciones.guardar(Object.assign({ donanteId: estado.donanteId }, valores));
            if (r.ok) idGuardado = r.id;
            return r;
          },
          alExito: function () { estado.donacionId = idGuardado; ir('certificado'); }
        });
      },

      certificado: function (zona) {
        var r = S.generarCertificado(estado.donacionId);
        if (!r.ok) {
          zona.innerHTML = c.alerta('error', r.error) +
            '<div class="acciones"><button type="button" class="boton" data-ir="entidad">Revisar la ficha de la entidad</button></div>';
          return;
        }
        zona.innerHTML = c.alerta('ok', 'Donación guardada en la base de datos. El certificado está listo.') +
          '<div class="no-imprimir acciones">' +
          '<button type="button" class="boton" data-imprimir>Imprimir certificado</button>' +
          '<button type="button" class="boton boton-secundario" data-pdf>Descargar PDF</button>' +
          '<button type="button" class="boton boton-secundario" data-ir="donacion">Otra donación de este donante</button>' +
          '<button type="button" class="boton boton-secundario" data-nuevo-donante>Donación de otro donante</button>' +
          '<a class="boton boton-secundario" href="#/donaciones">Ver todas las donaciones</a></div>' +
          App.ui.certificadoHtml(r.modelo);
        App.ui.enlazarImpresion(zona, r.modelo);
        zona.querySelector('[data-nuevo-donante]').addEventListener('click', function () {
          estado.donanteId = null;
          ir('donante');
        });
      }
    };

    function pintar() {
      var indice = PASOS.findIndex(function (p) { return p.id === estado.paso; });
      cont.innerHTML =
        '<h1 class="no-imprimir" tabindex="-1">Nueva donación</h1>' +
        '<p class="no-imprimir">Sigue los pasos: al guardar cada uno se avanza automáticamente.</p>' +
        indicadorHtml(estado.paso) +
        '<section class="tarjeta" aria-labelledby="titulo-paso">' +
        '<h2 id="titulo-paso" class="no-imprimir" tabindex="-1">Paso ' + (indice + 1) + ' de ' + PASOS.length + ': ' +
        esc(PASOS[indice].titulo) + '</h2><div id="zona-paso"></div></section>';
      pasos[estado.paso](cont.querySelector('#zona-paso'));
    }

    function ir(paso) {
      estado.paso = paso;
      pintar();
      var titulo = cont.querySelector('#titulo-paso');
      if (titulo) titulo.focus();
      window.scrollTo(0, 0);
    }

    cont.addEventListener('click', function (e) {
      var destino = e.target.closest('[data-ir]');
      if (destino) ir(destino.getAttribute('data-ir'));
    });

    pintar();
  }

  App.ui.asistente = { titulo: 'Nueva donación', montar: montar };
})((window.App = window.App || {}));
