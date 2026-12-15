(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var fechas = App.utils.fechas;
  var dinero = App.utils.dinero;
  var nifUtil = App.utils.nif;
  var c = App.ui.componentes;
  var S = App.services;

  function nombreDonante(ctx, id) {
    var d = ctx.donantes.find(function (x) { return x.id === id; });
    return d ? d.nombre : '(donante eliminado)';
  }

  // ---------- Entidad ----------
  var entidad = {
    titulo: 'Ficha de la entidad',
    montar: function (cont) {
      cont.innerHTML = '<h1 tabindex="-1">Ficha de la entidad</h1>' +
        '<p>Datos de la ONG que aparecerán en los certificados y en la página pública de donaciones.</p><div id="mensajes"></div><div id="zona-form" class="tarjeta"></div>';
      var mensajes = cont.querySelector('#mensajes');
      c.montarFormulario(cont.querySelector('#zona-form'), {
        id: 'form-entidad',
        esquema: S.entidad.esquema,
        valores: S.entidad.obtener() || {},
        textoGuardar: 'Guardar ficha',
        alEnviar: S.entidad.guardar,
        alExito: function () {
          App.ui.layout.actualizar('entidad');
          mensajes.innerHTML = c.alerta('ok', 'Ficha de la entidad guardada.');
          mensajes.querySelector('p').focus();
        }
      });
    }
  };

  // ---------- Donantes y donaciones (vista genérica) ----------
  var donantes = App.ui.crearVistaCrud({
    titulo: 'Donantes',
    descripcion: 'Personas físicas o jurídicas que realizan donaciones.',
    singular: 'Donante',
    servicio: S.donantes,
    avisoHtml: c.avisoDonanteHtml,
    accionesExtra: function (d, nombre) {
      return '<a class="boton boton-secundario" href="#/historial/' + esc(d.id) + '" aria-label="Histórico de ' + nombre + '">Histórico</a>';
    },
    etiquetaItem: function (d) { return d.nombre; },
    columnas: [
      { titulo: 'Nombre o razón social', texto: function (d) { return d.nombre; } },
      { titulo: 'NIF', texto: function (d) { return nifUtil.ocultarNif(d.nif); } },
      { titulo: 'Domicilio fiscal', texto: function (d) { return App.utils.privacidad.ocultarDomicilio(d.domicilio); } }
    ]
  });

  var donaciones = App.ui.crearVistaCrud({
    titulo: 'Donaciones',
    descripcion: 'Donaciones en dinero recibidas por la entidad.',
    singular: 'Donación',
    servicio: S.donaciones,
    valoresIniciales: function () { return { fecha: fechas.hoyIso() }; },
    anular: {
      esquema: App.domain.esquemas.anulacion,
      aplicar: S.anularDonacion,
      estaAnulado: function (d) { return Boolean(d.anulada); }
    },
    requisito: function (ctx) {
      return ctx.donantes.length ? null : 'Primero debes dar de alta al menos un donante.';
    },
    etiquetaItem: function (d, ctx) { return 'donación de ' + nombreDonante(ctx, d.donanteId) + ' del ' + fechas.formatear(d.fecha); },
    accionesExtra: function (d, nombre) {
      return '<a class="boton boton-secundario" href="#/certificado/' + esc(d.id) + '" aria-label="Certificado de ' + nombre + '">Certificado</a>';
    },
    columnas: [
      { titulo: 'Fecha', texto: function (d) { return fechas.formatear(d.fecha); } },
      { titulo: 'Donante', texto: function (d, ctx) { return nombreDonante(ctx, d.donanteId); } },
      { titulo: 'Importe', texto: function (d) { return dinero.formatear(d.importeCentimos); } },
      { titulo: 'Forma de pago', texto: function (d) { return App.config.etiquetaPago(d.formaPago); } },
      { titulo: 'Nº certificado', texto: function (d) { return d.numero || ''; } },
      {
        titulo: 'Estado',
        texto: function (d) {
          return d.anulada ? 'Anulada el ' + fechas.formatear(d.fechaAnulacion) + ': ' + d.motivoAnulacion : 'Vigente';
        }
      }
    ]
  });

  // ---------- Certificado ----------
  var certificado = {
    titulo: 'Certificado de donación',
    montar: function (cont, params) {
      var r = S.generarCertificado(params[0]);
      if (!r.ok) {
        cont.innerHTML = '<h1 tabindex="-1">Certificado de donación</h1>' + c.alerta('error', r.error) +
          '<p><a href="#/donaciones">Volver a donaciones</a></p>';
        return;
      }
      cont.innerHTML = '<h1 class="no-imprimir" tabindex="-1">Certificado de donación</h1>' +
        App.ui.accionesImpresionHtml('#/donaciones', 'Volver a donaciones') +
        App.ui.certificadoHtml(r.modelo);
      App.ui.enlazarImpresion(cont, r.modelo);
    }
  };

  // ---------- Datos (RGPD y demo) ----------
  var datos = {
    titulo: 'Mis datos',
    montar: function (cont) {
      cont.innerHTML = '<h1 tabindex="-1">Mis datos</h1>' +
        '<p>' + (App.storage.modo === 'navegador'
          ? 'Los datos se guardan solo en este navegador (modo sin servidor).'
          : 'Los datos se guardan en una base de datos SQLite en el equipo donde se ejecuta la aplicación.') +
        ' Puedes exportarlos o borrarlos cuando quieras.</p>' +
        '<div id="mensajes"></div><div class="acciones tarjeta">' +
        '<button type="button" class="boton" data-exportar>Exportar mis datos (JSON)</button>' +
        '<button type="button" class="boton boton-secundario" data-demo>Cargar datos de demostración (ficticios)</button>' +
        '<button type="button" class="boton boton-peligro" data-borrar>Borrar todos los datos</button></div>';
      var mensajes = cont.querySelector('#mensajes');
      function avisar(tipo, texto) {
        App.ui.layout.actualizar('datos');
        mensajes.innerHTML = c.alerta(tipo, texto);
        mensajes.querySelector('p').focus();
      }
      cont.querySelector('[data-exportar]').addEventListener('click', function () {
        App.utils.dom.descargarTexto('datos-donaciones.json', S.datos.exportar(), 'application/json');
        avisar('ok', 'Exportación generada.');
      });
      cont.querySelector('[data-demo]').addEventListener('click', function () {
        if (!window.confirm('Se sustituirán los datos actuales por datos de demostración. ¿Continuar?')) return;
        S.datos.cargarDemo();
        avisar('ok', 'Datos de demostración cargados.');
      });
      cont.querySelector('[data-borrar]').addEventListener('click', function () {
        if (!window.confirm('Se borrarán todos los datos guardados. ¿Continuar?')) return;
        S.datos.borrar();
        avisar('ok', 'Todos los datos han sido borrados.');
      });
    }
  };

  // ---------- Páginas legales (texto orientativo) ----------
  function paginaLegal(titulo, secciones) {
    return {
      titulo: titulo,
      montar: function (cont) {
        cont.innerHTML = '<h1 tabindex="-1">' + esc(titulo) + '</h1>' + c.alerta('aviso', App.config.AVISO_ORIENTATIVO) +
          secciones.map(function (s) { return '<h2>' + esc(s[0]) + '</h2><p>' + esc(s[1]) + '</p>'; }).join('');
      }
    };
  }

  var avisoLegal = paginaLegal('Aviso legal', [
    ['Titular', 'Aplicación de demostración desarrollada en un hackathon. Los datos de la entidad titular son los de su ficha.'],
    ['Objeto', 'Herramienta para registrar donaciones y emitir certificados para la deducción fiscal.'],
    ['Responsabilidad', 'Los certificados deben ser revisados por la entidad antes de su uso oficial. Los datos de demostración son ficticios.'],
    ['Legislación', 'Ley 34/2002 (LSSI-CE) y Ley 49/2002 de régimen fiscal de las entidades sin fines lucrativos.']
  ]);

  var privacidad = paginaLegal('Política de privacidad', [
    ['Responsable', 'La entidad indicada en su ficha.'],
    ['Datos y finalidad', 'Nombre, NIF, domicilio fiscal e importe de las donaciones, solo para registrar donaciones y emitir certificados.'],
    ['Base jurídica', 'Consentimiento de la persona donante y cumplimiento de obligaciones legales (Ley 49/2002, modelo 182).'],
    ['Conservación', 'Los datos se guardan en este equipo, en una base de datos SQLite local o, si no hay servidor, en el almacenamiento del navegador, hasta que se borren desde "Mis datos". No se envían a terceros.'],
    ['Derechos', 'Acceso, rectificación, supresión, oposición, limitación y portabilidad (RGPD y LOPDGDD). Puedes ejercerlos ante la entidad y reclamar ante la AEPD.']
  ]);

  App.ui.vistas = {
    asistente: App.ui.asistente,
    entidad: entidad,
    donantes: donantes,
    donaciones: donaciones,
    certificado: certificado,
    datos: datos,
    'aviso-legal': avisoLegal,
    privacidad: privacidad
  };
  Object.assign(App.ui.vistas, App.ui.vistasFiscales);
  Object.assign(App.ui.vistas, App.ui.vistasPublicas, App.ui.vistasPanel, { acceso: App.ui.vistaAcceso });
})((window.App = window.App || {}));
