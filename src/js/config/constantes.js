(function (App) {
  'use strict';

  App.config = {
    VERSION_TEXTOS_LEGALES: '2026-12-15',

    FORMAS_PAGO: [
      { valor: 'transferencia', etiqueta: 'Transferencia bancaria' },
      { valor: 'tarjeta', etiqueta: 'Tarjeta' },
      { valor: 'domiciliacion', etiqueta: 'Domiciliación bancaria' },
      { valor: 'bizum', etiqueta: 'Bizum' },
      { valor: 'efectivo', etiqueta: 'Efectivo' }
    ],

    PERIODICIDADES: [
      { valor: 'puntual', etiqueta: 'Puntual (una sola vez)' },
      { valor: 'mensual', etiqueta: 'Periódica mensual' },
      { valor: 'trimestral', etiqueta: 'Periódica trimestral' },
      { valor: 'anual', etiqueta: 'Periódica anual' }
    ],

    // Deducción en IRPF por donativos a entidades de la Ley 49/2002 (valores orientativos; revisar cada ejercicio).
    DEDUCCION_IRPF: {
      tramoInicialCentimos: 25000,
      porcentajeInicial: 0.80,
      porcentajeResto: 0.40,
      porcentajeRecurrente: 0.45,
      limiteBaseLiquidable: 0.10
    },

    // Deducción en el Impuesto sobre Sociedades (art. 20 Ley 49/2002, redacción de RDL 6/2023): 40 % y 50 % si hay recurrencia.
    DEDUCCION_SOCIEDADES: { porcentaje: 0.40, porcentajeRecurrente: 0.50 },

    // Contenido exigido por el art. 24 de la Ley 49/2002 para el certificado.
    TEXTOS_CERTIFICADO: {
      titulo: 'Certificado de donación',
      tituloAnual: 'Certificado anual de donaciones',
      mecenazgo:
        'La entidad está incluida entre las entidades beneficiarias del mecenazgo reguladas en el ' +
        'Título III de la Ley 49/2002, de 23 de diciembre, de régimen fiscal de las entidades sin fines ' +
        'lucrativos y de los incentivos fiscales al mecenazgo.',
      irrevocable: 'La donación tiene carácter irrevocable.',
      destino:
        'La entidad donataria destinará el donativo al cumplimiento de su finalidad específica, ' +
        'de acuerdo con sus fines de interés general.',
      efectos:
        'Este certificado se expide a efectos de la deducción en el Impuesto sobre la Renta de las ' +
        'Personas Físicas o en el Impuesto sobre Sociedades, conforme a la normativa vigente.'
    },

    // Menú principal y enlaces del pie: se inyectan desde ui/layout.js en todas las páginas.
    // Área pública (personas donantes) y área de la ONG (gestión). No hay inicio de sesión: es un prototipo local.
    RUTAS_PUBLICAS: ['inicio', 'donar', 'gracias', 'aviso-legal', 'privacidad'],
    NAVEGACION_PUBLICA: [
      { ruta: 'inicio', etiqueta: 'Inicio', icono: 'casa' },
      { ruta: 'donar', etiqueta: 'Donar', icono: 'corazon' }
    ],
    // Barra superior fija: siempre visible, en la zona pública y en la de la ONG.
    BARRA_MODO: [
      { ruta: 'inicio', etiqueta: 'Inicio', icono: 'casa', zona: 'publica' },
      { ruta: 'panel', etiqueta: 'Área de la ONG', icono: 'entidad', zona: 'ong' }
    ],
    NAVEGACION: [
      { ruta: 'panel', etiqueta: 'Panel', icono: 'panel' },
      { ruta: 'asistente', etiqueta: 'Nueva donación', icono: 'corazon' },
      { ruta: 'entidad', etiqueta: 'Entidad', icono: 'entidad' },
      { ruta: 'donantes', etiqueta: 'Donantes', icono: 'donantes' },
      { ruta: 'donaciones', etiqueta: 'Donaciones', icono: 'donaciones' },
      { ruta: 'informes', etiqueta: 'Informes fiscales', icono: 'informe' },
      { ruta: 'datos', etiqueta: 'Mis datos', icono: 'escudo' }
    ],
    ENLACES_LEGALES: [
      { ruta: 'aviso-legal', etiqueta: 'Aviso legal' },
      { ruta: 'privacidad', etiqueta: 'Política de privacidad' }
    ],
    ORGANIZADORES: [
      { nombre: 'Campus Digital FP', logo: '../images/cfp-logo.png' },
      { nombre: 'AWS', logo: '../images/aws-logo.png' },
      { nombre: 'Apser', logo: '../images/apser-logo.png' }
    ],
    EVENTO: 'Hackathon Kiro · AWS × Campus Digital FP',

    AVISO_ORIENTATIVO:
      'Texto orientativo generado como borrador. Debe ser revisado por la entidad antes de su uso real.'
  };

  App.config.etiquetaPeriodicidad = function (valor) {
    var p = App.config.PERIODICIDADES.find(function (x) { return x.valor === valor; });
    return p ? p.etiqueta : 'Puntual (una sola vez)';
  };

  App.config.etiquetaPago = function (valor) {
    var forma = App.config.FORMAS_PAGO.find(function (p) { return p.valor === valor; });
    return forma ? forma.etiqueta : valor;
  };
})((window.App = window.App || {}));
