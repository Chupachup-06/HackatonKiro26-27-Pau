// Datos 100 % sintéticos y ficticios. Los NIF tienen formato válido pero son inventados.
(function (App) {
  'use strict';

  App.datosDemo = {
    entidad: {
      denominacion: 'Asociación Ejemplo Solidaria (ficticia)',
      nif: 'G12345674',
      domicilio: 'Calle Ficticia 1, 28000 Madrid',
      acogidaLey49: true,
      mision: 'Acompañamos a familias en situación de vulnerabilidad con apoyo escolar, alimentos y orientación laboral. Cada donación llega íntegra a nuestros programas.',
      email: 'contacto@ejemplo-solidaria.example',
      telefono: '900 000 000',
      logo: 'data:image/png;base64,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'
    },
    donantes: [
      { id: 'dn1', nombre: 'Ana Pérez Ficticia', nif: '12345678Z', domicilio: 'Calle Inventada 2, 28001 Madrid', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn2', nombre: 'Luis García Imaginario', nif: '87654321X', domicilio: 'Avenida Falsa 3, 46001 Valencia', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn3', nombre: 'Taller Ficticio S.L.', nif: 'B76543214', domicilio: 'Polígono Ejemplo 4, 08001 Barcelona', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn4', nombre: 'Carmen Soler Inventada', nif: 'X1234567L', domicilio: 'Plaza Irreal 5, 41001 Sevilla', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn5', nombre: 'Daniel Octavo Ficticio', nif: '23456789D', domicilio: 'Calle Imaginaria 6, 50001 Zaragoza', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn6', nombre: 'Antony Ramos Ficticio', nif: '34567891H', domicilio: 'Avenida Inventada 7, 28002 Madrid', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn7', nombre: 'Darío Vidal Imaginario', nif: '45678912S', domicilio: 'Calle Irreal 8, 46002 Valencia', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn8', nombre: 'Lucía Navarro Inventada', nif: '56789123F', domicilio: 'Plaza Ficticia 9, 08002 Barcelona', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn9', nombre: 'Marcos Ibáñez Falso', nif: '67891234H', domicilio: 'Calle Supuesta 10, 41002 Sevilla', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn10', nombre: 'Elena Cortés Imaginaria', nif: '78912345N', domicilio: 'Paseo Inventado 11, 29001 Málaga', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn11', nombre: 'Sergio Blasco Ficticio', nif: '89123456C', domicilio: 'Calle Irreal 12, 48001 Bilbao', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn12', nombre: 'Paula Moreno Inventada', nif: '91234567F', domicilio: 'Avenida Falsa 13, 15001 A Coruña', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn13', nombre: 'Hugo Castillo Imaginario', nif: '13572468F', domicilio: 'Calle Ficticia 14, 30001 Murcia', consentimiento: true, versionConsentimiento: '2026-12-15' },
      { id: 'dn14', nombre: 'Noa Serrano Ficticia', nif: '24681357B', domicilio: 'Plaza Inventada 15, 33001 Oviedo', consentimiento: true, versionConsentimiento: '2026-12-15' }
    ],
    donaciones: [
      { id: 'do0a', donanteId: 'dn1', fecha: '2024-03-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do0b', donanteId: 'dn1', fecha: '2024-09-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do0c', donanteId: 'dn1', fecha: '2025-03-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do0d', donanteId: 'dn1', fecha: '2025-09-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do1', donanteId: 'dn1', fecha: '2026-01-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do2', donanteId: 'dn1', fecha: '2026-06-15', importeCentimos: 5000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do3a', donanteId: 'dn2', fecha: '2026-01-05', importeCentimos: 4000, formaPago: 'domiciliacion', periodicidad: 'mensual' },
      { id: 'do3b', donanteId: 'dn2', fecha: '2026-02-05', importeCentimos: 4000, formaPago: 'domiciliacion', periodicidad: 'mensual' },
      { id: 'do3c', donanteId: 'dn2', fecha: '2026-03-05', importeCentimos: 4000, formaPago: 'domiciliacion', periodicidad: 'mensual' },
      { id: 'do6a', donanteId: 'dn4', fecha: '2026-04-12', importeCentimos: 1500, formaPago: 'bizum', periodicidad: 'mensual' },
      { id: 'do6b', donanteId: 'dn4', fecha: '2026-05-12', importeCentimos: 1500, formaPago: 'bizum', periodicidad: 'mensual' },
      { id: 'do6c', donanteId: 'dn1', fecha: '2026-10-03', importeCentimos: 2500, formaPago: 'tarjeta', periodicidad: 'puntual' },
      { id: 'do6d', donanteId: 'dn2', fecha: '2026-07-21', importeCentimos: 6000, formaPago: 'tarjeta', periodicidad: 'puntual' },
      { id: 'do6e', donanteId: 'dn2', fecha: '2026-12-02', importeCentimos: 4500, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do4', donanteId: 'dn3', fecha: '2026-09-20', importeCentimos: 60000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do5', donanteId: 'dn4', fecha: '2026-11-30', importeCentimos: 2550, formaPago: 'bizum', periodicidad: 'puntual' },
      { id: 'do7', donanteId: 'dn5', fecha: '2026-02-10', importeCentimos: 3000, formaPago: 'bizum', periodicidad: 'puntual' },
      { id: 'do8', donanteId: 'dn6', fecha: '2026-03-18', importeCentimos: 5000, formaPago: 'tarjeta', periodicidad: 'puntual' },
      { id: 'do9', donanteId: 'dn7', fecha: '2026-04-22', importeCentimos: 2000, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do10', donanteId: 'dn8', fecha: '2026-05-07', importeCentimos: 7500, formaPago: 'transferencia', periodicidad: 'puntual' },
      { id: 'do11', donanteId: 'dn9', fecha: '2026-06-25', importeCentimos: 1000, formaPago: 'bizum', periodicidad: 'puntual' },
      { id: 'do12', donanteId: 'dn10', fecha: '2026-08-14', importeCentimos: 10000, formaPago: 'tarjeta', periodicidad: 'puntual' },
      { id: 'do13', donanteId: 'dn11', fecha: '2026-09-02', importeCentimos: 3500, formaPago: 'efectivo', periodicidad: 'puntual' },
      { id: 'do14', donanteId: 'dn12', fecha: '2026-10-19', importeCentimos: 2500, formaPago: 'domiciliacion', periodicidad: 'puntual' },
      { id: 'do15', donanteId: 'dn13', fecha: '2026-11-11', importeCentimos: 4000, formaPago: 'bizum', periodicidad: 'puntual' },
      { id: 'do17', donanteId: 'dn9', fecha: '2026-06-26', importeCentimos: 1000, formaPago: 'bizum', periodicidad: 'puntual', anulada: true, motivoAnulacion: 'Registrada dos veces por error', fechaAnulacion: '2026-06-27' },
      { id: 'do16', donanteId: 'dn14', fecha: '2026-12-05', importeCentimos: 1500, formaPago: 'tarjeta', periodicidad: 'puntual' }
    ]
  };
})((window.App = window.App || {}));
