// Mini ejecutor de tests para navegador: abre tests/tests.html y mira el resultado.
(function (App) {
  'use strict';

  var salida = [];
  var fallos = 0;

  function test(nombre, fn) {
    try {
      fn();
      salida.push('OK    ' + nombre);
    } catch (e) {
      fallos++;
      salida.push('FALLO ' + nombre + ' -> ' + e.message);
    }
  }

  function igual(real, esperado) {
    if (JSON.stringify(real) !== JSON.stringify(esperado)) {
      throw new Error('esperado ' + JSON.stringify(esperado) + ' y se obtuvo ' + JSON.stringify(real));
    }
  }

  var nif = App.utils.nif;
  var dinero = App.utils.dinero;
  var fechas = App.utils.fechas;
  var esquemas = App.domain.esquemas;
  var validar = App.domain.validacion.validar;

  test('NIF: DNI válido', function () { igual(nif.esNifValido('12345678Z'), true); });
  test('NIF: DNI con letra errónea', function () { igual(nif.esNifValido('12345678A'), false); });
  test('NIF: NIE válido', function () { igual(nif.esNifValido('X1234567L'), true); });
  test('NIF: CIF válido (dígito y letra)', function () {
    igual(nif.esNifValido('B76543214'), true);
    igual(nif.esCifValido('G12345674'), true);
  });
  test('NIF: CIF con control erróneo', function () { igual(nif.esNifValido('B76543215'), false); });
  test('NIF: basura', function () { igual(nif.esNifValido('hola'), false); });
  test('NIF: ocultar', function () { igual(nif.ocultarNif('12345678Z'), '••••••78Z'); });

  test('Dinero: coma y punto', function () {
    igual(dinero.eurosACentimos('12,50'), 1250);
    igual(dinero.eurosACentimos('12.5'), 1250);
    igual(dinero.eurosACentimos('3'), 300);
  });
  test('Dinero: inválidos', function () {
    igual(isNaN(dinero.eurosACentimos('1,234')), true);
    igual(isNaN(dinero.eurosACentimos('abc')), true);
    igual(isNaN(dinero.eurosACentimos('-5')), true);
  });
  test('Dinero: sin errores de coma flotante', function () { igual(dinero.eurosACentimos('0,29'), 29); });
  test('Dinero: a texto', function () { igual(dinero.centimosATexto(1250), '12,50'); });

  test('Fechas: validación', function () {
    igual(fechas.esFechaIsoValida('2026-02-28'), true);
    igual(fechas.esFechaIsoValida('2026-02-30'), false);
    igual(fechas.esFechaIsoValida('15/12/2026'), false);
  });
  test('Fechas: formato', function () { igual(fechas.formatear('2026-12-05'), '05/12/2026'); });

  test('Validación donación correcta', function () {
    var ctx = { donantes: [{ id: 'a', nombre: 'A' }] };
    igual(validar(esquemas.donacion, { donanteId: 'a', fecha: '2026-01-01', importe: '10', formaPago: 'bizum' }, ctx).valido, true);
  });
  test('Validación donación: importe 0, fecha futura, campos vacíos', function () {
    var r = validar(esquemas.donacion, { donanteId: '', fecha: '2999-01-01', importe: '0', formaPago: '' }, { donantes: [] });
    igual(Object.keys(r.errores).sort(), ['donanteId', 'fecha', 'formaPago', 'importe']);
  });
  test('Validación donante exige consentimiento', function () {
    var r = validar(esquemas.donante, { nombre: 'X', nif: '12345678Z', domicilio: 'Y', consentimiento: false });
    igual(Object.keys(r.errores), ['consentimiento']);
  });
  test('Validación entidad: CIF', function () {
    var r = validar(esquemas.entidad, { denominacion: 'X', nif: '12345678Z', domicilio: 'Y', acogidaLey49: true });
    igual(Object.keys(r.errores), ['nif']);
  });

  var entidadOk = { denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true };
  var donante = { id: 'd', nombre: 'Ana', nif: '12345678Z', domicilio: 'C' };
  var donacion = { id: 'x1', donanteId: 'd', fecha: '2026-03-01', importeCentimos: 5000, formaPago: 'bizum' };
  var cert = App.domain.certificado;

  test('Certificado: contenido art. 24', function () {
    var r = cert.construir([donacion], donante, entidadOk, '2026-12-15');
    igual(r.ok, true);
    igual(r.modelo.donante.nif, '12345678Z');
    igual(r.modelo.entidad.nif, 'G12345674');
    igual(r.modelo.totalCentimos, 5000);
    igual(/mecenazgo/.test(r.modelo.textos.mecenazgo), true);
    igual(/irrevocable/.test(r.modelo.textos.irrevocable), true);
  });
  test('Certificado: destino del donativo (art. 24.3.e) con y sin misión', function () {
    var sin = cert.construir([donacion], donante, entidadOk, '2026-12-15').modelo;
    igual(/finalidad específica/.test(sin.destino), true);
    igual(/Misión de la entidad/.test(sin.destino), false);
    var con = cert.construir([donacion], donante, Object.assign({}, entidadOk, { mision: 'Apoyo escolar' }), '2026-12-15').modelo;
    igual(/finalidad específica/.test(con.destino) && /Apoyo escolar/.test(con.destino), true);
  });
  test('Logo: solo admite imágenes incrustadas seguras', function () {
    var ok = App.utils.dom.esImagenDataUri;
    igual(ok('data:image/png;base64,iVBORw0KGgo='), true);
    igual(ok('data:image/svg+xml;base64,AAAA'), false);
    igual(ok('data:image/png;base64,AA") x'), false);
    igual(ok('https://evil.test/x.png'), false);
    igual(ok(''), false);
    igual(ok(null), false);
  });
  test('Certificado: varias donaciones suman', function () {
    var r = cert.construir([donacion, Object.assign({}, donacion, { id: 'x2', importeCentimos: 2500 })], donante, entidadOk, '2026-12-15');
    igual(r.modelo.totalCentimos, 7500);
  });
  test('Certificado: rechaza entidad no acogida o sin ficha', function () {
    igual(cert.construir([donacion], donante, Object.assign({}, entidadOk, { acogidaLey49: false }), 'f').ok, false);
    igual(cert.construir([donacion], donante, null, 'f').ok, false);
  });

  test('Servicios: flujo completo con almacén', function () {
    var S = App.services;
    App.storage.borrar();
    igual(S.entidad.guardar({ denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true }).ok, true);
    var d = { nombre: 'Ana', nif: '12345678z', domicilio: 'C', consentimiento: true };
    igual(S.donantes.guardar(d).ok, true);
    igual(S.donantes.guardar(d).ok, false); // NIF repetido
    var id = S.donantes.listar()[0].id;
    igual(S.donantes.listar()[0].nif, '12345678Z');
    igual(S.donaciones.guardar({ donanteId: id, fecha: '2026-01-01', importe: '25,50', formaPago: 'tarjeta' }).ok, true);
    var don = S.donaciones.listar()[0];
    igual(don.importeCentimos, 2550);
    igual(S.donantes.eliminar(id).ok, false); // tiene donaciones
    igual(S.generarCertificado(don.id).ok, true);
    igual(S.donaciones.eliminar(don.id).ok, false); // las donaciones se anulan, no se borran
    igual(S.donantes.eliminar(id).ok, false);
    App.storage.borrar();
  });
  test('Anulación: se conserva con su número, no cuenta, no se certifica ni se edita', function () {
    var S = App.services;
    App.storage.borrar();
    S.entidad.guardar({ denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true });
    S.donantes.guardar({ nombre: 'Ana', nif: '12345678Z', domicilio: 'C', consentimiento: true });
    var id = S.donantes.listar()[0].id;
    var datos = { donanteId: id, fecha: '2025-01-01', importe: '40', formaPago: 'tarjeta' };
    S.donaciones.guardar(datos);
    S.donaciones.guardar(Object.assign({}, datos, { importe: '10' }));
    var primera = S.donaciones.listar()[0];
    igual(S.anularDonacion(primera.id, { motivo: '  ' }).ok, false);
    igual(S.anularDonacion(primera.id, { motivo: 'Error de importe' }).ok, true);
    igual(S.anularDonacion(primera.id, { motivo: 'Otra vez' }).ok, false);
    var anulada = S.donaciones.obtener(primera.id);
    igual([anulada.anulada, anulada.motivoAnulacion, anulada.numero], [true, 'Error de importe', primera.numero]);
    igual(S.donaciones.listar().length, 2);
    igual(S.generarCertificado(primera.id).ok, false);
    igual(S.donaciones.guardar(datos, primera.id).ok, false);
    igual(App.domain.fiscal.totalesPorEjercicio(S.donaciones.listar()), { 2025: 1000 });
    igual(S.generarCertificadoAnual(id, 2025).modelo.totalCentimos, 1000);
    igual(App.domain.impacto.calcular(App.storage.leer(), 2025).numDonaciones, 1);
    igual(App.domain.fiscal.filasModelo182(App.storage.leer(), 2025)[0].importeCentimos, 1000);
    App.storage.borrar();
  });
  test('Datos demo: incluyen una donación anulada que no computa', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    igual(estado.donaciones.filter(function (d) { return d.anulada; }).length, 1);
    igual(App.domain.impacto.calcular(estado, 2026).numDonaciones, 22);
  });
  test('Datos demo: NIF válidos y ficticios', function () {
    App.datosDemo.donantes.forEach(function (d) { igual(nif.esNifValido(d.nif), true); });
    igual(nif.esCifValido(App.datosDemo.entidad.nif), true);
  });

  // ---- Mejoras y desafío: fiscal ----
  var fiscal = App.domain.fiscal;
  var dd = function (id, fecha, imp) { return { id: id, donanteId: 'd', fecha: fecha, importeCentimos: imp, formaPago: 'bizum' }; };

  test('Fiscal: totales por ejercicio', function () {
    igual(fiscal.totalesPorEjercicio([dd('1', '2025-01-01', 1000), dd('2', '2025-05-01', 500), dd('3', '2026-01-01', 700)]), { 2025: 1500, 2026: 700 });
  });
  test('Fiscal: recurrencia (3 ejercicios, importes iguales o crecientes)', function () {
    var l = [dd('1', '2024-01-01', 5000), dd('2', '2025-01-01', 5000), dd('3', '2026-01-01', 6000)];
    igual(fiscal.esRecurrente(l, 2026), true);
    igual(fiscal.esRecurrente(l, 2025), false); // falta 2023
    igual(fiscal.esRecurrente([dd('1', '2024-01-01', 5000), dd('2', '2025-01-01', 4000), dd('3', '2026-01-01', 6000)], 2026), false);
    igual(fiscal.esRecurrente([dd('2', '2025-01-01', 5000), dd('3', '2026-01-01', 6000)], 2026), false);
  });
  test('Simulador: 50 € → 80 % = 40 €', function () {
    igual(fiscal.simularDeduccion({ importeCentimos: 5000, recurrente: false }).deduccionCentimos, 4000);
  });
  test('Simulador: 1000 € no recurrente = 200 + 40 % de 750 = 500 €', function () {
    igual(fiscal.simularDeduccion({ importeCentimos: 100000, recurrente: false }).deduccionCentimos, 50000);
  });
  test('Simulador: 1000 € recurrente = 200 + 45 % de 750 = 537,50 €', function () {
    igual(fiscal.simularDeduccion({ importeCentimos: 100000, recurrente: true }).deduccionCentimos, 53750);
  });
  test('Simulador: límite del 10 % de la base liquidable', function () {
    var r = fiscal.simularDeduccion({ importeCentimos: 100000, recurrente: false, baseLiquidableCentimos: 500000 });
    igual(r.limitado, true);
    igual(r.baseDeduccionCentimos, 50000);
    igual(r.deduccionCentimos, 20000 + 10000); // 250 € al 80 % + 250 € al 40 %
  });
  test('Certificado anual: agrupa donaciones del ejercicio', function () {
    App.storage.borrar();
    var S = App.services;
    S.entidad.guardar({ denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true });
    S.donantes.guardar({ nombre: 'Ana', nif: '12345678Z', domicilio: 'C', consentimiento: true });
    var id = S.donantes.listar()[0].id;
    S.donaciones.guardar({ donanteId: id, fecha: '2025-02-01', importe: '10', formaPago: 'bizum' });
    S.donaciones.guardar({ donanteId: id, fecha: '2025-08-01', importe: '15,50', formaPago: 'tarjeta', periodicidad: 'trimestral' });
    S.donaciones.guardar({ donanteId: id, fecha: '2026-02-01', importe: '99', formaPago: 'bizum' });
    var r = S.generarCertificadoAnual(id, '2025');
    igual(r.ok, true);
    igual(r.modelo.donaciones.length, 2);
    igual(r.modelo.totalCentimos, 2550);
    igual(r.modelo.ejercicio, 2025);
    igual(S.generarCertificadoAnual(id, '2020').ok, false);
    igual(S.donaciones.listar()[1].periodicidad, 'trimestral');
    igual(S.donaciones.listar()[0].periodicidad, 'puntual');
    var h = S.historicoDonante(id);
    igual(h.ejercicios.map(function (e) { return e.ejercicio; }), [2026, 2025]);
    App.storage.borrar();
  });
  test('Modelo 182: CSV con un registro por donante y naturaleza', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    var filas = fiscal.filasModelo182(estado, 2026);
    igual(filas.length, 14);
    igual(filas.filter(function (f) { return f.naturaleza === 'J'; }).length, 1);
    igual(filas.filter(function (f) { return f.recurrencia === '1'; }).length, 1); // Ana (2024-2026)
    var csv = fiscal.csvModelo182(estado, 2026);
    igual(csv.split("\r\n").length, 16); // cabecera + 14 + línea final vacía
    igual(csv.indexOf('Ana Pérez Ficticia') > 0, true);
  });
  test('Modelo 182: porcentaje de deducción por tramo, recurrencia y naturaleza', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    var extra = { formaPago: 'bizum', periodicidad: 'puntual' };
    estado.donaciones.push(Object.assign({ id: 't1', donanteId: 'dn1', fecha: '2026-11-01', importeCentimos: 20000 }, extra)); // Ana: 325 €
    estado.donaciones.push(Object.assign({ id: 't2', donanteId: 'dn5', fecha: '2026-11-02', importeCentimos: 30000 }, extra)); // 330 €
    var porcentaje = App.domain.fiscal.filasModelo182(estado, 2026).reduce(function (m, f) {
      m[f.nifDonante] = f.porcentaje; return m;
    }, {});
    igual(porcentaje['12345678Z'], 45); // más de 250 € y donante recurrente: el resto al 45 %
    igual(porcentaje['23456789D'], 40); // más de 250 €, no recurrente
    igual(porcentaje['87654321X'], 80); // 225 €: no llega a 250 €, solo primer tramo
    igual(porcentaje['B76543214'], 40); // persona jurídica (Impuesto sobre Sociedades)
  });
  test('Modelo 182: fichero con el diseño de registro de la AEAT', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    estado.entidad.telefono = '900 000 000';
    estado.donaciones.push({ id: 't1', donanteId: 'dn1', fecha: '2026-11-01', importeCentimos: 20000, formaPago: 'bizum', periodicidad: 'puntual' });
    var r = App.domain.modelo182.generar(estado, 2026);
    var lineas = r.texto.split('\r\n');
    igual(lineas.length, 16); // declarante + 14 declarados + salto final
    igual(lineas.slice(0, 15).every(function (l) { return l.length === 250; }), true);
    var cab = lineas[0];
    igual([cab.slice(0, 8), cab.slice(8, 17), cab.slice(57, 58), cab.slice(135, 144), cab.slice(159, 160)],
      ['11822026', 'G12345674', 'T', '000000014', '1']);
    igual(cab.slice(17, 57).trim(), 'ASOCIACION EJEMPLO SOLIDARIA  FICTICIA'); // sin paréntesis ni acentos
    igual(cab.slice(144, 159), '000000000160550'); // suma de los importes: 1.405,50 € + 200 €
    var ana = lineas[1];
    igual([ana.slice(0, 8), ana.slice(8, 17), ana.slice(17, 26), ana.slice(26, 35).trim(), ana.slice(35, 75).trim()],
      ['21822026', 'G12345674', '12345678Z', '', 'ANA PEREZ FICTICIA']);
    igual([ana.slice(75, 77), ana.slice(77, 78), ana.slice(78, 83), ana.slice(83, 96)], ['28', 'A', '04500', '0000000032500']);
    igual([ana.slice(104, 105), ana.slice(131, 132)], ['F', '1']);
    igual(ana.slice(96, 104), ' ' + '00' + '00000'); // especie en blanco; deducción autonómica a ceros
    igual(r.avisos.some(function (a) { return /primer apellido/.test(a); }), true);
    igual(App.domain.modelo182.aBytes('AÑO')[1], 0xD1); // ISO-8859-1
  });
  test('Modelo 182: texto sin acentos y aviso si el domicilio no tiene código postal', function () {
    igual(App.domain.modelo182.texto('Ñandú Peña, S.L. ¡hola!', 30), 'ÑANDU PEÑA, S.L.  HOLA        ');
    igual(App.domain.modelo182.provinciaDe('Calle Falsa 3, 46001 Valencia'), '46');
    igual(App.domain.modelo182.provinciaDe('Calle Falsa 3, Valencia'), null);
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    estado.donantes[0].domicilio = 'Sin código postal';
    var r = App.domain.modelo182.generar(estado, 2026);
    igual(r.avisos.some(function (a) { return /código postal/.test(a); }), true);
    igual(r.texto.split('\r\n')[1].slice(75, 77), '00');
  });
  test('Privacidad: el domicilio se oculta salvo código postal y localidad', function () {
    var p = App.utils.privacidad;
    igual(p.ocultarDomicilio('Calle Inventada 2, 28001 Madrid'), '••••••, 28001 Madrid');
    igual(p.ocultarDomicilio('Calle sin coma'), '••••••');
    igual(p.ocultarDomicilio(''), '');
  });
  test('Almacén: solo se envían los cambios, y borrar todo si faltan donaciones', function () {
    var dif = App.storage.diferencias;
    var vacio = { entidad: null, donantes: [], donaciones: [] };
    var e = { denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true };
    var d1 = { id: 'a', nombre: 'Ana', nif: '12345678Z', domicilio: 'C', consentimiento: true };
    var o1 = { id: 'x', donanteId: 'a', fecha: '2026-01-01', importeCentimos: 100, formaPago: 'bizum', periodicidad: 'puntual' };
    var o2 = Object.assign({}, o1, { id: 'y' });
    var lleno = { entidad: e, donantes: [d1], donaciones: [o1, o2] };
    igual(dif(vacio, lleno).map(function (o) { return o.op; }), ['guardar_entidad', 'guardar_donante', 'guardar_donacion', 'guardar_donacion']);
    igual(dif(lleno, lleno), []);
    var editado = JSON.parse(JSON.stringify(lleno));
    editado.donaciones[1].importeCentimos = 500;
    igual(dif(lleno, editado), [{ op: 'guardar_donacion', datos: editado.donaciones[1] }]);
    var sinDonacion = { entidad: e, donantes: [d1], donaciones: [o1] };
    igual(dif(lleno, sinDonacion).map(function (o) { return o.op; }), ['borrar_todo', 'guardar_entidad', 'guardar_donante', 'guardar_donacion']);
    igual(dif(lleno, vacio), [{ op: 'borrar_todo' }]);
    igual(dif({ entidad: e, donantes: [d1], donaciones: [] }, { entidad: e, donantes: [], donaciones: [] }), [{ op: 'borrar_donante', id: 'a' }]);
  });
  test('Datos demo: el logo de la entidad es el de Campus Digital FP (no el logo ficticio AES)', function () {
    igual(App.datosDemo.entidad.logo.indexOf('data:image/png;base64,') === 0 && App.datosDemo.entidad.logo.length > 10000, true);
  });
  test('Datos demo: periodicidad válida', function () {
    App.datosDemo.donaciones.forEach(function (d) {
      igual(App.config.PERIODICIDADES.some(function (p) { return p.valor === d.periodicidad; }), true);
    });
  });

  // ---- PDF, donación pública e impacto ----
  function textoPdf(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return s; }

  test('PDF: estructura válida (xref y offsets coherentes)', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    var m = cert.construir(estado.donaciones.slice(0, 3), estado.donantes[0], estado.entidad, '2026-12-15', 2026).modelo;
    var s = textoPdf(App.services.certificadoPdf.generar(m));
    igual(s.indexOf('%PDF-1.4'), 0);
    igual(/%%EOF\n$/.test(s), true);
    var inicio = Number(/startxref\n(\d+)\n/.exec(s)[1]);
    igual(s.substr(inicio, 4), 'xref');
    var entradas = s.substr(inicio).split('\n').filter(function (l) { return /^\d{10} 00000 n $/.test(l); });
    entradas.forEach(function (l, i) {
      igual(s.substr(Number(l.slice(0, 10)), String(i + 1).length + 6), (i + 1) + ' 0 obj');
    });
    igual(/irrevocable/.test(s) && /mecenazgo/.test(s) && /Ana P\xe9rez Ficticia/.test(s), true);
    igual(/finalidad espec\xedfica/.test(s), true);
    igual(/\/Length (\d+)/.test(s), true);
  });
  test('PDF: con logotipo incrusta la imagen JPEG y mantiene el xref válido; sin logotipo no hay imagen', function () {
    var estado = JSON.parse(JSON.stringify(App.datosDemo));
    var m = cert.construir(estado.donaciones.slice(0, 1), estado.donantes[0], estado.entidad, '2026-12-15').modelo;
    var logo = { jpeg: '\xff\xd8\xff\xe0FAKEJPEG\xff\xd9', ancho: 200, alto: 100 };
    var s = textoPdf(App.services.certificadoPdf.generar(m, logo));
    igual(/\/Subtype \/Image/.test(s) && /\/Filter \/DCTDecode/.test(s) && /\/Im1 \d+ 0 R/.test(s) && /\/Im1 Do/.test(s), true);
    var inicio = Number(/startxref\n(\d+)\n/.exec(s)[1]);
    var entradas = s.substr(inicio).split('\n').filter(function (l) { return /^\d{10} 00000 n $/.test(l); });
    entradas.forEach(function (l, i) {
      igual(s.substr(Number(l.slice(0, 10)), String(i + 1).length + 6), (i + 1) + ' 0 obj');
    });
    igual(/\/Subtype \/Image/.test(textoPdf(App.services.certificadoPdf.generar(m))), false);
  });
  test('PDF: muchas donaciones generan varias páginas', function () {
    var muchas = [];
    for (var i = 0; i < 80; i++) muchas.push({ id: 'p' + i, donanteId: 'd', fecha: '2026-01-01', importeCentimos: 1000, formaPago: 'bizum' });
    var m = cert.construir(muchas, donante, entidadOk, '2026-12-15', 2026).modelo;
    var s = textoPdf(App.services.certificadoPdf.generar(m));
    igual(/\/Count ([2-9])/.test(s), true);
  });

  test('Donación pública: registra donante y donación; reutiliza NIF; rechaza NIF con otro nombre', function () {
    var S = App.services;
    App.storage.borrar();
    S.entidad.guardar({ denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true });
    var datos = { nombre: 'Ana Ficticia', nif: '12345678z', domicilio: 'C', importe: '30', formaPago: 'tarjeta', periodicidad: '', consentimiento: true };
    var r = S.registrarDonacionPublica(datos);
    igual(r.ok, true);
    igual(S.donantes.listar().length, 1);
    igual(S.generarCertificado(r.donacionId).ok, true);
    igual(S.registrarDonacionPublica(Object.assign({}, datos, { nombre: 'ANA  ficticia' })).ok, true);
    igual(S.donantes.listar().length, 1);
    var mal = S.registrarDonacionPublica(Object.assign({}, datos, { nombre: 'Otra Persona' }));
    igual(mal.ok, false);
    igual(Object.keys(mal.errores), ['nif']);
    igual(S.registrarDonacionPublica(Object.assign({}, datos, { consentimiento: false, formaPago: 'efectivo' })).ok, false);
    App.storage.borrar();
  });
  test('Donación pública: sin ficha de entidad no se puede donar', function () {
    App.storage.borrar();
    var r = App.services.registrarDonacionPublica({ nombre: 'A', nif: '12345678Z', domicilio: 'C', importe: '5', formaPago: 'bizum', consentimiento: true });
    igual(r.ok, false);
  });
  test('Entidad: misión, contacto y logo se validan y se guardan', function () {
    var S = App.services;
    App.storage.borrar();
    var base = { denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true };
    igual(S.entidad.guardar(Object.assign({}, base, { email: 'no-es-correo' })).ok, false);
    igual(S.entidad.guardar(Object.assign({}, base, { logo: 'javascript:alert(1)' })).ok, false);
    igual(S.entidad.guardar(Object.assign({}, base, { mision: 'Ayudar', email: 'a@b.es', telefono: '900 000 000', logo: App.datosDemo.entidad.logo })).ok, true);
    igual(S.entidad.obtener().mision, 'Ayudar');
    App.storage.borrar();
  });
  test('Impacto: totales, mes, forma de pago y recurrentes con datos demo', function () {
    var i = App.domain.impacto.calcular(JSON.parse(JSON.stringify(App.datosDemo)), 2026);
    igual(i.numDonantes, 14);
    igual(i.porMes.reduce(function (s, m) { return s + m.totalCentimos; }, 0), i.totalCentimos);
    igual(i.porPago.reduce(function (s, p) { return s + p.totalCentimos; }, 0), i.totalCentimos);
    igual(i.recurrentes, 1);
    var todos = App.domain.impacto.calcular(JSON.parse(JSON.stringify(App.datosDemo)), null);
    igual(todos.totalCentimos > i.totalCentimos, true);
  });

  test('Numeración: correlativa por ejercicio, estable y sin repetir', function () {
    var lista = [
      { id: 'a', fecha: '2026-05-01' }, { id: 'b', fecha: '2025-12-31' },
      { id: 'c', fecha: '2026-01-10' }, { id: 'd', fecha: '2026-01-10' }
    ];
    igual(App.domain.numeracion.asignarNumeros(lista), 4);
    igual(lista.map(function (d) { return d.numero; }), ['2026-0003', '2025-0001', '2026-0001', '2026-0002']);
    lista.push({ id: 'e', fecha: '2026-07-01' });
    lista.splice(2, 1); // borrar una donación no renumera las demás
    igual(App.domain.numeracion.asignarNumeros(lista), 1);
    igual(lista[lista.length - 1].numero, '2026-0004');
    igual(lista[0].numero, '2026-0003');
    igual(App.domain.numeracion.asignarNumeros(lista), 0);
  });
  test('Numeración: las donaciones nuevas y la demo salen numeradas y el certificado usa el número', function () {
    var S = App.services;
    S.datos.cargarDemo();
    var todas = S.donaciones.listar();
    igual(todas.every(function (d) { return App.domain.numeracion.FORMATO.test(d.numero); }), true);
    igual(new Set(todas.map(function (d) { return d.numero; })).size, todas.length);
    var primera = todas[0];
    igual(S.generarCertificado(primera.id).modelo.numero, primera.numero);
    var r = S.donaciones.guardar({ donanteId: 'dn1', fecha: '2025-12-10', importe: '10', formaPago: 'bizum', periodicidad: '' });
    igual(r.ok, true);
    var nueva = S.donaciones.obtener(r.id);
    igual(App.domain.numeracion.FORMATO.test(nueva.numero), true);
    S.donaciones.guardar({ donanteId: 'dn1', fecha: '2025-12-11', importe: '12', formaPago: 'bizum', periodicidad: '' }, r.id);
    igual(S.donaciones.obtener(r.id).numero, nueva.numero);
    App.storage.borrar();
  });
  test('Donante: guarda la versión de los textos legales aceptada', function () {
    var S = App.services;
    App.storage.borrar();
    var r = S.donantes.guardar({ nombre: 'Ana Ficticia', nif: '12345678Z', domicilio: 'C', consentimiento: true });
    igual(r.ok, true);
    igual(S.donantes.obtener(r.id).versionConsentimiento, App.config.VERSION_TEXTOS_LEGALES);
    App.storage.borrar();
  });
  test('Donación pública: mismo NIF y nombre pero otro domicilio se rechaza', function () {
    var S = App.services;
    App.storage.borrar();
    S.entidad.guardar({ denominacion: 'E', nif: 'G12345674', domicilio: 'D', acogidaLey49: true });
    var datos = { nombre: 'Ana Ficticia', nif: '12345678Z', domicilio: 'Calle Uno 1', importe: '30', formaPago: 'tarjeta', periodicidad: '', consentimiento: true };
    igual(S.registrarDonacionPublica(datos).ok, true);
    var otro = S.registrarDonacionPublica(Object.assign({}, datos, { domicilio: 'Calle Otra 9' }));
    igual(otro.ok, false);
    igual(Object.keys(otro.errores), ['nif']);
    igual(S.donaciones.listar().length, 1);
    App.storage.borrar();
  });

  test('Almacenamiento en navegador: guardar y cargar (modo sin servidor)', function () {
    var ad = App.storage.adaptadores.navegador;
    var previo = localStorage.getItem(ad.clave);
    var estado = { entidad: null, donantes: [{ id: 'x' }], donaciones: [] };
    var resultado = null;
    ad.guardar(estado).then(function () { return ad.cargar(); }).then(function (r) { resultado = r; });
    // Las promesas se resuelven en el mismo ciclo de microtareas; comprobamos de forma síncrona el almacenamiento.
    igual(JSON.parse(localStorage.getItem(ad.clave)).donantes[0].id, 'x');
    if (previo === null) localStorage.removeItem(ad.clave); else localStorage.setItem(ad.clave, previo);
  });

  var texto = salida.join('\n') + '\n\n' + (fallos ? fallos + ' FALLOS' : 'TODOS LOS TESTS OK');
  document.getElementById('resultado').textContent = texto;
  document.title = fallos ? 'FALLOS' : 'OK';
})((window.App = window.App || {}));
