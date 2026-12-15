(function (App) {
  'use strict';

  var nif = App.utils.nif;
  var dinero = App.utils.dinero;
  var fechas = App.utils.fechas;

  function validarNif(valor) {
    return nif.esNifValido(valor) ? null : 'El NIF/NIE/CIF no es válido.';
  }

  var entidad = {
    campos: [
      { nombre: 'denominacion', etiqueta: 'Denominación de la entidad', tipo: 'texto', obligatorio: true, autocompletar: 'organization' },
      {
        nombre: 'nif', etiqueta: 'NIF (CIF) de la entidad', tipo: 'texto', obligatorio: true,
        validar: function (v) { return nif.esCifValido(v) ? null : 'El CIF de la entidad no es válido.'; }
      },
      { nombre: 'domicilio', etiqueta: 'Domicilio', tipo: 'texto', obligatorio: true, autocompletar: 'street-address' },
      {
        nombre: 'mision', etiqueta: 'Misión de la entidad', tipo: 'textarea',
        ayuda: 'Opcional. Se muestra en la página pública de donaciones.'
      },
      {
        nombre: 'email', etiqueta: 'Correo electrónico de contacto', tipo: 'texto', autocompletar: 'email',
        ayuda: 'Opcional.',
        validar: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim()) ? null : 'El correo electrónico no es válido.'; }
      },
      {
        nombre: 'telefono', etiqueta: 'Teléfono de contacto', tipo: 'texto', autocompletar: 'tel', ayuda: 'Opcional.',
        validar: function (v) { return /^[0-9 +().-]{9,20}$/.test(String(v).trim()) ? null : 'El teléfono no es válido.'; }
      },
      {
        nombre: 'logo', etiqueta: 'Logotipo de la entidad', tipo: 'logo',
        ayuda: 'Opcional. Imagen PNG, JPG o SVG; se reduce automáticamente.',
        validar: function (v) {
          return App.utils.dom.esImagenDataUri(v) && v.length < 400000 ? null : 'El logotipo no es una imagen válida.';
        }
      },
      {
        nombre: 'acogidaLey49', etiqueta: 'La entidad está acogida al régimen fiscal de la Ley 49/2002',
        tipo: 'checkbox'
      }
    ]
  };

  var donante = {
    campos: [
      { nombre: 'nombre', etiqueta: 'Nombre y apellidos o razón social', tipo: 'texto', obligatorio: true },
      { nombre: 'nif', etiqueta: 'NIF / NIE / CIF', tipo: 'texto', obligatorio: true, validar: validarNif },
      { nombre: 'domicilio', etiqueta: 'Domicilio fiscal', tipo: 'texto', obligatorio: true },
      {
        nombre: 'consentimiento',
        etiqueta: 'He leído la información sobre protección de datos y consiento el tratamiento de los datos de la persona donante',
        tipo: 'checkbox', obligatorio: true,
        mensajeObligatorio: 'Debes aceptar el tratamiento de datos para guardar.'
      }
    ]
  };

  var donacion = {
    campos: [
      {
        nombre: 'donanteId', etiqueta: 'Donante', tipo: 'select', obligatorio: true,
        opciones: function (contexto) {
          return (contexto.donantes || []).map(function (d) {
            return { valor: d.id, etiqueta: d.nombre };
          });
        },
        sinSeleccion: 'Selecciona una persona donante'
      },
      {
        nombre: 'fecha', etiqueta: 'Fecha de la donación', tipo: 'fecha', obligatorio: true,
        validar: function (v) {
          if (!fechas.esFechaIsoValida(v)) return 'La fecha no es válida.';
          return v > fechas.hoyIso() ? 'La fecha no puede ser futura.' : null;
        }
      },
      {
        nombre: 'importe', etiqueta: 'Importe (€)', tipo: 'importe', obligatorio: true,
        ayuda: 'Ejemplo: 50,00',
        validar: function (v) {
          var c = dinero.eurosACentimos(v);
          if (isNaN(c)) return 'Introduce un importe válido (máximo 2 decimales).';
          return c > 0 ? null : 'El importe debe ser mayor que 0.';
        }
      },
      {
        nombre: 'formaPago', etiqueta: 'Forma de pago', tipo: 'select', obligatorio: true,
        opciones: function () { return App.config.FORMAS_PAGO; },
        sinSeleccion: 'Selecciona la forma de pago'
      },
      {
        nombre: 'periodicidad', etiqueta: 'Periodicidad', tipo: 'select',
        ayuda: 'Opcional. Indica si es una donación periódica (por ejemplo, una cuota mensual).',
        opciones: function () {
          return App.config.PERIODICIDADES.filter(function (p) { return p.valor !== 'puntual'; });
        },
        sinSeleccion: 'Puntual (una sola vez)',
        validar: function (v) {
          return App.config.PERIODICIDADES.some(function (p) { return p.valor === v; }) ? null : 'Periodicidad no válida.';
        }
      }
    ]
  };

  var MAX_MOTIVO = 200;
  var anulacion = {
    campos: [{
      nombre: 'motivo', etiqueta: 'Motivo de la anulación', tipo: 'textarea', obligatorio: true,
      ayuda: 'La donación se conserva con su número, pero deja de contar en los totales y en el modelo 182, ' +
        'y ya no se puede emitir su certificado. Esta acción no se puede deshacer.',
      validar: function (v) {
        return String(v).trim().length <= MAX_MOTIVO ? null : 'El motivo no puede superar los ' + MAX_MOTIVO + ' caracteres.';
      }
    }]
  };

  // Formulario público: la persona se registra y dona en un solo paso (pago simulado, sin efectivo).
  function campoDe(esquema, nombre) {
    return esquema.campos.find(function (c) { return c.nombre === nombre; });
  }
  var formaPagoOnline = Object.assign({}, campoDe(donacion, 'formaPago'), {
    opciones: function () {
      return App.config.FORMAS_PAGO.filter(function (p) { return p.valor !== 'efectivo'; });
    }
  });
  var donacionPublica = {
    campos: [
      campoDe(donante, 'nombre'), campoDe(donante, 'nif'), campoDe(donante, 'domicilio'),
      campoDe(donacion, 'importe'), formaPagoOnline, campoDe(donacion, 'periodicidad'),
      campoDe(donante, 'consentimiento')
    ]
  };

  App.domain = App.domain || {};
  App.domain.esquemas = { entidad: entidad, donante: donante, donacion: donacion, donacionPublica: donacionPublica, anulacion: anulacion };
})((window.App = window.App || {}));
