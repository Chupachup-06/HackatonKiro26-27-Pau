(function (App) {
  'use strict';

  var esc = App.utils.dom.escapeHtml;
  var fechas = App.utils.fechas;
  var dinero = App.utils.dinero;

  function filaDato(etiqueta, valor) {
    return '<div class="dato"><dt>' + esc(etiqueta) + '</dt><dd>' + esc(valor) + '</dd></div>';
  }

  function bloqueParte(titulo, p) {
    return '<section class="parte"><h3>' + esc(titulo) + '</h3><dl>' +
      filaDato('Nombre / denominación', p.nombre || p.denominacion) + filaDato('NIF', p.nif) +
      filaDato('Domicilio', p.domicilio) + '</dl></section>';
  }

  // Logotipos de los organizadores (CFP, AWS y Apser). Por defecto, la cabecera del certificado;
  // con otra clase (p. ej. "logos", tarjetas blancas del pie) sirve para cualquier otra pantalla.
  function logosOrganizadoresHtml(clase) {
    return '<ul class="' + (clase || 'certificado-logos') + '" aria-label="Organizan">' + App.config.ORGANIZADORES.map(function (o) {
      return '<li><img src="' + esc(o.logo) + '" alt="' + esc(o.nombre) + '"></li>';
    }).join('') + '</ul>';
  }

  // Certificado imprimible a partir del modelo de domain/certificado. Sirve para el certificado
  // individual (una donación) y para el anual (varias donaciones de un ejercicio).
  function certificadoHtml(m) {
    var anual = Boolean(m.ejercicio);
    var filas = m.donaciones.map(function (d) {
      return '<tr><td data-label="Fecha">' + esc(fechas.formatear(d.fecha)) + '</td>' +
        '<td data-label="Forma de pago">' + esc(App.config.etiquetaPago(d.formaPago)) + '</td>' +
        '<td data-label="Importe">' + esc(dinero.formatear(d.importeCentimos)) + '</td></tr>';
    }).join('');
    var pie = anual
      ? '<tfoot><tr><th scope="row" colspan="2">Total del ejercicio ' + esc(m.ejercicio) + '</th>' +
        '<td data-label="Total">' + esc(dinero.formatear(m.totalCentimos)) + '</td></tr></tfoot>'
      : '';
    var titulo = anual
      ? m.textos.tituloAnual + ' · Ejercicio ' + m.ejercicio
      : m.textos.titulo + (m.numero ? ' nº ' + m.numero.toUpperCase() : '');
    var frase = anual
      ? ', certifica que ha recibido de ' + m.donante.nombre + ', con NIF ' + m.donante.nif +
        ', las siguientes donaciones durante el ejercicio ' + m.ejercicio + ':'
      : ', certifica que ha recibido de ' + m.donante.nombre + ', con NIF ' + m.donante.nif + ', la siguiente donación:';
    return '<article class="certificado" aria-labelledby="titulo-cert">' + logosOrganizadoresHtml() +
      '<h2 id="titulo-cert" class="certificado-titulo">' + esc(titulo) + '</h2>' +
      '<p>' + esc(m.entidad.denominacion) + ', con NIF ' + esc(m.entidad.nif) + esc(frase) + '</p>' +
      '<table class="tabla"><caption class="solo-lectores">' + (anual ? 'Donaciones certificadas' : 'Donación certificada') +
      '</caption><thead><tr><th scope="col">Fecha</th>' +
      '<th scope="col">Forma de pago</th><th scope="col">Importe</th></tr></thead><tbody>' + filas + '</tbody>' + pie + '</table>' +
      bloqueParte('Entidad donataria', m.entidad) + bloqueParte('Persona donante', m.donante) +
      '<p>' + esc(m.textos.mecenazgo) + '</p><p><strong>' + esc(m.textos.irrevocable) + '</strong></p>' +
      '<p>' + esc(m.destino) + '</p><p>' + esc(m.textos.efectos) + '</p>' +
      '<p class="fecha-emision">Emitido el ' + esc(fechas.formatear(m.fechaEmision)) + '.</p></article>';
  }

  // Botones comunes: imprimir y descargar el PDF (generado en el navegador, sin servicios externos).
  function accionesImpresionHtml(volverHref, volverTexto) {
    return '<div class="no-imprimir acciones">' +
      '<button type="button" class="boton" data-imprimir>Imprimir certificado</button>' +
      '<button type="button" class="boton boton-secundario" data-pdf>Descargar PDF</button>' +
      '<a class="boton boton-secundario" href="' + esc(volverHref) + '">' + esc(volverTexto) + '</a></div>';
  }

  function enlazarImpresion(contenedor, modelo) {
    contenedor.querySelectorAll('[data-imprimir]').forEach(function (boton) {
      boton.addEventListener('click', function () { window.print(); });
    });
    contenedor.querySelectorAll('[data-pdf]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        // Los logotipos se juntan en un JPEG antes de generar el PDF; si falla, el PDF sale sin ellos.
        App.utils.dom.logosParaPdf(App.config.ORGANIZADORES.map(function (o) { return o.logoDatos; })).then(function (logo) {
          App.utils.dom.descargarBytes(App.services.certificadoPdf.nombreArchivo(modelo),
            App.services.certificadoPdf.generar(modelo, logo), 'application/pdf');
        });
      });
    });
  }

  App.ui.certificadoHtml = certificadoHtml;
  App.ui.logosOrganizadoresHtml = logosOrganizadoresHtml;
  App.ui.accionesImpresionHtml = accionesImpresionHtml;
  App.ui.enlazarImpresion = enlazarImpresion;
})((window.App = window.App || {}));
