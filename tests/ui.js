// Prueba de integración del asistente por pasos (almacén en memoria, sin servidor).
(function (App) {
  'use strict';

  var salida = [];
  var fallos = 0;

  function test(nombre, fn) {
    try { fn(); salida.push('OK    ' + nombre); } catch (e) { fallos++; salida.push('FALLO ' + nombre + ' -> ' + e.message); }
  }
  function afirmar(cond, msg) { if (!cond) throw new Error(msg); }

  var cont = document.createElement('div');
  document.getElementById('contenido').appendChild(cont);

  function titulo() { return cont.querySelector('#titulo-paso').textContent; }
  function rellenar(form, valores) {
    Object.keys(valores).forEach(function (n) {
      var el = form.elements[n];
      if (el.type === 'checkbox') el.checked = valores[n]; else el.value = valores[n];
    });
  }
  function enviar(idForm, valores) {
    var form = cont.querySelector('#' + idForm);
    afirmar(form, 'no existe el formulario ' + idForm);
    rellenar(form, valores);
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }

  App.storage.usar(App.storage.adaptadores.memoria);
  App.storage.borrar();
  App.ui.asistente.montar(cont);

  test('Empieza en el paso 1 (entidad) si no hay ficha', function () {
    afirmar(/Paso 1 de 4: Entidad/.test(titulo()), titulo());
  });
  test('Entidad inválida no avanza y muestra error', function () {
    enviar('form-entidad', { denominacion: 'X', nif: 'ZZZ', domicilio: 'Y', acogidaLey49: true });
    afirmar(/Paso 1/.test(titulo()), 'avanzó');
    afirmar(cont.querySelector('.error'), 'sin error');
  });
  test('Guardar la entidad avanza solo al paso 2', function () {
    enviar('form-entidad', { denominacion: 'Asociación Prueba', nif: 'G12345674', domicilio: 'Calle 1', acogidaLey49: true });
    afirmar(/Paso 2 de 4: Donante/.test(titulo()), titulo());
    afirmar(App.services.entidad.obtener().nif === 'G12345674', 'no guardada');
  });
  test('Donante sin consentimiento no avanza', function () {
    enviar('form-donante', { nombre: 'Ana', nif: '12345678Z', domicilio: 'C', consentimiento: false });
    afirmar(/Paso 2/.test(titulo()), 'avanzó');
  });
  test('Guardar el donante avanza solo al paso 3', function () {
    enviar('form-donante', { nombre: 'Ana Prueba', nif: '12345678Z', domicilio: 'C', consentimiento: true });
    afirmar(/Paso 3 de 4: Donación/.test(titulo()), titulo());
    afirmar(App.services.donantes.listar().length === 1, 'donante no guardado');
    afirmar(/Ana Prueba/.test(cont.querySelector('.resumen').textContent), 'sin resumen del donante');
  });
  test('Guardar la donación avanza al certificado', function () {
    enviar('form-donacion', { importe: '50,00', formaPago: 'bizum' });
    afirmar(/Paso 4 de 4: Certificado/.test(titulo()), titulo());
    var texto = cont.querySelector('.certificado').textContent;
    afirmar(/12345678Z/.test(texto) && /G12345674/.test(texto), 'faltan NIF');
    afirmar(/50,00/.test(texto) && /irrevocable/.test(texto) && /mecenazgo/.test(texto), 'faltan importe/menciones');
    afirmar(App.services.donaciones.listar().length === 1, 'donación no guardada');
  });
  test('Otro donante: vuelve al paso 2 con el donante en la lista', function () {
    cont.querySelector('[data-nuevo-donante]').click();
    afirmar(/Paso 2/.test(titulo()), titulo());
    afirmar(cont.querySelectorAll('#sel-donante option').length === 2, 'falta el donante en el selector');
  });
  test('Elegir donante existente lleva al paso 3', function () {
    var sel = cont.querySelector('#sel-donante');
    sel.value = sel.options[1].value;
    cont.querySelector('[data-usar-donante]').click();
    afirmar(/Paso 3/.test(titulo()), titulo());
  });
  test('Se puede volver atrás desde el indicador de pasos', function () {
    cont.querySelector('.paso-enlace[data-ir="entidad"]').click();
    afirmar(/Paso 1/.test(titulo()), titulo());
  });

  // ---- Informes fiscales, histórico y certificado anual ----
  var V = App.ui.vistasFiscales;
  function montarVista(vista, params) {
    var div = document.createElement('div');
    document.getElementById('contenido').appendChild(div);
    vista.montar(div, params || []);
    return div;
  }

  test('Informes: sin donaciones muestra aviso', function () {
    App.storage.borrar();
    afirmar(/Todavía no hay donaciones/.test(montarVista(V.informes).textContent), 'sin aviso');
  });
  test('Informes: tabla del modelo 182 y simulador con recurrencia', function () {
    App.services.datos.cargarDemo();
    var v = montarVista(V.informes);
    afirmar(v.querySelectorAll('#tabla-182 tbody tr').length === 14, 'filas 182: ' + v.querySelectorAll('#tabla-182 tbody tr').length);
    var f = v.querySelector('#form-simulador');
    f.elements.donanteId.value = 'dn1';
    f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    var txt = v.querySelector('#resultado-simulador').textContent;
    afirmar(/donante recurrente/.test(txt), 'sin recurrencia: ' + txt);
    afirmar(/125,00/.test(txt), 'sin total: ' + txt);
  });
  test('Informes: descarga del fichero oficial y de la hoja CSV', function () {
    App.services.datos.cargarDemo();
    var v = montarVista(V.informes);
    afirmar(v.querySelector('[data-descargar-182-oficial]') && v.querySelector('[data-descargar-182]'), 'faltan botones');
    afirmar(/diseño de registro/.test(v.querySelector('#h-182').parentNode.textContent), 'sin explicación');
  });
  test('Donaciones: se anulan con motivo (sin botón Eliminar) y la anulada queda sin acciones', function () {
    App.services.datos.cargarDemo();
    var v = montarVista(App.ui.vistas ? App.ui.vistas.donaciones : App.ui.crearVistaCrud({
      titulo: 'Donaciones', descripcion: 'x', singular: 'Donación', servicio: App.services.donaciones,
      anular: { esquema: App.domain.esquemas.anulacion, aplicar: App.services.anularDonacion, estaAnulado: function (d) { return Boolean(d.anulada); } },
      etiquetaItem: function (d) { return d.id; },
      columnas: [{ titulo: 'Id', texto: function (d) { return d.id; } }]
    }));
    afirmar(!v.querySelector('[data-eliminar]'), 'hay botón Eliminar');
    afirmar(v.querySelectorAll('[data-anular]').length === App.services.donaciones.listar().length - 1, 'botones Anular');
    afirmar(/Sin acciones: anulada/.test(v.textContent), 'la anulada tiene acciones');
    v.querySelector('[data-anular]').click();
    var form = v.querySelector('#form-anular');
    afirmar(form, 'no aparece el formulario de anulación');
    form.elements.motivo.value = '';
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(v.querySelector('#form-anular .error'), 'permite anular sin motivo');
    var antes = App.services.donaciones.listar().filter(function (d) { return d.anulada; }).length;
    v.querySelector('#form-anular').elements.motivo.value = 'Importe equivocado';
    v.querySelector('#form-anular').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(App.services.donaciones.listar().filter(function (d) { return d.anulada; }).length === antes + 1, 'no se anuló');
  });
  test('Acceso: crear contraseña pide repetirla y valida la longitud antes de llamar al servidor', function () {
    App.storage.claveConfigurada = false;
    var v = montarVista(App.ui.vistaAcceso);
    afirmar(v.querySelector('input[type=password][autocomplete=new-password]'), 'sin campo de contraseña nueva');
    afirmar(v.querySelectorAll('input[type=password]').length === 2, 'falta repetir');
    var f = v.querySelector('#form-acceso');
    f.elements.clave.value = 'corta';
    f.elements.repetir.value = 'otra';
    f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(v.querySelectorAll('.error').length === 2, 'errores: ' + v.querySelectorAll('.error').length);
    App.storage.claveConfigurada = true;
    var w = montarVista(App.ui.vistaAcceso);
    afirmar(w.querySelectorAll('input[type=password]').length === 1 && w.querySelector('[autocomplete=current-password]'), 'login');
    delete App.storage.claveConfigurada;
  });
  test('Simulador: persona jurídica muestra aviso y sin donante pide selección', function () {
    var v = montarVista(V.informes);
    var f = v.querySelector('#form-simulador');
    f.elements.donanteId.value = 'dn3';
    f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(/Impuesto sobre Sociedades/.test(v.querySelector('#resultado-simulador').textContent), 'sin aviso');
    f.elements.donanteId.value = '';
    f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(/Selecciona una persona/.test(v.querySelector('#resultado-simulador').textContent), 'sin error');
  });
  test('Histórico y certificado anual se renderizan', function () {
    var h = montarVista(V.historial, ['dn1']);
    afirmar(h.querySelectorAll('a[href^="#/certificado-anual/dn1/"]').length === 3, 'enlaces anuales');
    var a = montarVista(V['certificado-anual'], ['dn1', '2025']);
    afirmar(/Certificado anual de donaciones · Ejercicio 2025/.test(a.textContent), 'título');
    afirmar(/irrevocable/.test(a.textContent) && /mecenazgo/.test(a.textContent), 'texto legal');
    afirmar(/100,00/.test(a.querySelector('tfoot').textContent), 'total');
    afirmar(/Descargar PDF/.test(a.textContent), 'botón PDF');
    afirmar(/no tiene donaciones/.test(montarVista(V['certificado-anual'], ['dn1', '2020']).textContent), 'ejercicio vacío');
  });

  // ---- Página pública, donación de la persona donante y cuadro de mando ----
  var P = App.ui.vistasPublicas;
  test('Inicio: sin ficha avisa; con ficha muestra logo, misión, contacto e impacto', function () {
    App.storage.borrar();
    afirmar(/todavía no ha completado su ficha/.test(montarVista(P.inicio).textContent), 'sin aviso');
    App.services.datos.cargarDemo();
    var v = montarVista(P.inicio);
    afirmar(v.querySelectorAll('h1').length === 1, 'h1 único');
    afirmar(v.querySelector('img.hero-logo').getAttribute('alt') === 'Logotipo de Asociación Ejemplo Solidaria (ficticia)', 'alt del logo');
    afirmar(/familias en situación de vulnerabilidad/.test(v.textContent), 'misión');
    afirmar(v.querySelector('a[href^="mailto:"]'), 'contacto');
    afirmar(v.querySelector('a[href="#/donar"]'), 'botón donar');
    afirmar(/recaudados/.test(v.textContent), 'impacto');
  });
  test('Donar: validación, consentimiento sin marcar y flujo hasta el certificado', function () {
    var v = montarVista(P.donar);
    var form = v.querySelector('#form-donar');
    afirmar(form, 'sin formulario');
    afirmar(form.elements.consentimiento.checked === false, 'consentimiento marcado por defecto');
    afirmar(!Array.prototype.some.call(form.elements.formaPago.options, function (o) { return o.value === 'efectivo'; }), 'efectivo en pago online');
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(v.querySelector('.error'), 'sin errores al enviar vacío');
    var f2 = v.querySelector('#form-donar');
    rellenar(f2, { nombre: 'Marta Prueba Ficticia', nif: '11111111H', domicilio: 'Calle Falsa 1', importe: '20', formaPago: 'bizum', consentimiento: true });
    afirmar(true, '');
    var antes = App.services.donaciones.listar().length;
    location.hash = '#/previo';
    f2.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(/^#\/gracias\//.test(location.hash) || App.services.donaciones.listar().length === antes + 1, 'no se registró');
    afirmar(App.services.donaciones.listar().length === antes + 1, 'donación no guardada');
  });
  test('Donar con NIF ya registrado a otro nombre muestra error en el NIF', function () {
    var v = montarVista(P.donar);
    var f = v.querySelector('#form-donar');
    rellenar(f, { nombre: 'Impostor', nif: '12345678Z', domicilio: 'X', importe: '5', formaPago: 'tarjeta', consentimiento: true });
    f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    afirmar(/otros datos/.test(v.querySelector('#form-donar-nif-error').textContent), 'sin error de NIF');
  });
  test('Gracias: certificado con botón de PDF y estimación de deducción', function () {
    var id = App.services.donaciones.listar().slice(-1)[0].id;
    var g = montarVista(P.gracias, [id]);
    afirmar(/Gracias por tu donación/.test(g.textContent), 'sin título');
    afirmar(g.querySelector('[data-pdf]'), 'sin PDF');
    afirmar(/irrevocable/.test(g.textContent), 'sin texto legal');
    afirmar(/estimación orientativa/i.test(g.textContent), 'sin estimación');
  });
  test('Logotipos: los organizadores salen en el certificado y en la página de donar, con texto alternativo', function () {
    var id = App.services.donaciones.listar().slice(-1)[0].id;
    var logos = montarVista(P.gracias, [id]).querySelectorAll('.certificado-logos img');
    afirmar(logos.length === 3, 'logos de organizadores en el certificado: ' + logos.length);
    afirmar([].map.call(logos, function (i) { return i.getAttribute('alt'); }).join(',') === 'Campus Digital FP,AWS,Apser', 'alt de los logos');
    afirmar(montarVista(P.donar).querySelectorAll('.logos-donar img').length === 3, 'logos de organizadores en donar');
  });
  test('Panel: cifras, gráfico accesible y tabla equivalente', function () {
    App.services.datos.cargarDemo();
    var v = montarVista(App.ui.vistasPanel.panel);
    afirmar(v.querySelectorAll('.cifra').length === 6, 'cifras');
    var svg = v.querySelector('svg.grafico');
    afirmar(svg && svg.getAttribute('role') === 'img' && svg.getAttribute('aria-label'), 'gráfico sin texto alternativo');
    afirmar(v.querySelector('details table'), 'sin tabla equivalente');
    afirmar(v.querySelectorAll('.barras-h li').length >= 3, 'formas de pago');
    v.querySelector('#panel-ejercicio').value = '2025';
    v.querySelector('#panel-ejercicio').dispatchEvent(new Event('change'));
    afirmar(/^100,00/.test(v.querySelector('.cifra-valor').textContent), 'cambio de ejercicio: ' + v.querySelector('.cifra-valor').textContent);
  });

  test('Marca de agua: el logotipo de la entidad se aplica y se quita; rechaza valores no válidos', function () {
    var raiz = document.documentElement;
    var png = 'data:image/png;base64,iVBORw0KGgo=';
    var ent = App.services.entidad.obtener();
    App.services.entidad.guardar(Object.assign({}, ent, { logo: png }));
    App.ui.layout.actualizar('entidad');
    afirmar(raiz.style.getPropertyValue('--logo-ong') === 'url("' + png + '")', 'sin marca de agua');
    App.services.entidad.guardar(Object.assign({}, ent, { logo: '' }));
    App.ui.layout.actualizar('entidad');
    afirmar(raiz.style.getPropertyValue('--logo-ong') === '', 'no se quitó');
  });
  test('Tema: el botón alterna entre claro y oscuro y se recuerda', function () {
    var raiz = document.documentElement;
    var previo = localStorage.getItem('tema');
    localStorage.setItem('tema', 'claro');
    App.ui.tema.aplicar();
    afirmar(!raiz.classList.contains('tema-oscuro'), 'claro no aplicado');
    var barra = document.createElement('div');
    barra.innerHTML = App.ui.tema.botonHtml();
    document.body.appendChild(barra);
    var boton = barra.querySelector('[data-tema]');
    afirmar(boton.textContent === 'Modo oscuro', 'etiqueta: ' + boton.textContent);
    boton.click();
    afirmar(raiz.classList.contains('tema-oscuro') && localStorage.getItem('tema') === 'oscuro', 'no pasó a oscuro');
    afirmar(boton.textContent === 'Modo claro', 'etiqueta tras alternar: ' + boton.textContent);
    boton.click();
    afirmar(!raiz.classList.contains('tema-oscuro') && localStorage.getItem('tema') === 'claro', 'no volvió a claro');
    barra.remove();
    if (previo === null) localStorage.removeItem('tema'); else localStorage.setItem('tema', previo);
    App.ui.tema.aplicar();
  });

  document.getElementById('resultado').textContent = salida.join('\n') + '\n\n' + (fallos ? fallos + ' FALLOS' : 'TODOS LOS TESTS DE INTERFAZ OK');
})((window.App = window.App || {}));

