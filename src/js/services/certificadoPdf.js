(function (App) {
  'use strict';

  var fechas = App.utils.fechas;
  var dinero = App.utils.dinero;

  // Convierte el modelo de certificado (domain/certificado) en un PDF descargable.
  // `logo` es opcional: { jpeg, ancho, alto } (ver App.utils.dom.logosParaPdf): franja con los logos de los organizadores, arriba a la izquierda.
  function certificadoPdf(m, logo) {
    var anual = Boolean(m.ejercicio);
    var titulo = anual
      ? m.textos.tituloAnual + ' - Ejercicio ' + m.ejercicio
      : m.textos.titulo + (m.numero ? ' n.º ' + m.numero.toUpperCase() : '');
    var intro = m.entidad.denominacion + ', con NIF ' + m.entidad.nif + ', certifica que ha recibido de ' +
      m.donante.nombre + ', con NIF ' + m.donante.nif + (anual
        ? ', las siguientes donaciones durante el ejercicio ' + m.ejercicio + ':'
        : ', la siguiente donación:');
    var filas = m.donaciones.map(function (d) {
      return [fechas.formatear(d.fecha), App.config.etiquetaPago(d.formaPago), dinero.formatear(d.importeCentimos)];
    });
    var elementos = [];
    if (logo && logo.jpeg && logo.ancho > 0 && logo.alto > 0) {
      var alto = 40, ancho = alto * logo.ancho / logo.alto;
      if (ancho > 300) { ancho = 300; alto = ancho * logo.alto / logo.ancho; }
      elementos.push({ t: 'imagen', jpeg: logo.jpeg, pxAncho: logo.ancho, pxAlto: logo.alto, ancho: ancho, alto: alto });
    }
    elementos = elementos.concat([
      { t: 'titulo', texto: titulo },
      { t: 'linea' },
      { t: 'p', texto: intro },
      {
        t: 'tabla', columnas: ['Fecha', 'Forma de pago', 'Importe'], filas: filas,
        pie: anual ? ['Total ' + m.ejercicio, '', dinero.formatear(m.totalCentimos)] : null
      },
      { t: 'sub', texto: 'Entidad donataria' },
      { t: 'kv', k: 'Denominación', v: m.entidad.denominacion },
      { t: 'kv', k: 'NIF', v: m.entidad.nif },
      { t: 'kv', k: 'Domicilio', v: m.entidad.domicilio },
      { t: 'sub', texto: 'Persona donante' },
      { t: 'kv', k: 'Nombre / razón social', v: m.donante.nombre },
      { t: 'kv', k: 'NIF', v: m.donante.nif },
      { t: 'kv', k: 'Domicilio fiscal', v: m.donante.domicilio },
      { t: 'espacio', h: 12 },
      { t: 'p', texto: m.textos.mecenazgo },
      { t: 'p', texto: m.textos.irrevocable, negrita: true },
      { t: 'p', texto: m.destino },
      { t: 'p', texto: m.textos.efectos },
      { t: 'espacio', h: 10 },
      { t: 'p', texto: 'Emitido el ' + fechas.formatear(m.fechaEmision) + '.' }
    ]);
    return App.utils.pdf.crear({ titulo: titulo, elementos: elementos, pie: m.entidad.denominacion });
  }

  function nombreArchivo(m) {
    var base = m.ejercicio ? 'certificado-anual-' + m.ejercicio : 'certificado-' + (m.numero || 'donacion');
    return base + '-' + String(m.donante.nif).toLowerCase() + '.pdf';
  }

  App.services.certificadoPdf = { generar: certificadoPdf, nombreArchivo: nombreArchivo };
})((window.App = window.App || {}));
