(function (App) {
  'use strict';

  // Preferencias de accesibilidad (extras WCAG): alto contraste, texto grande, lectura fácil,
  // reducción del movimiento y lectura en voz alta con la voz del navegador.
  // Solo se guardan preferencias de interfaz en localStorage (no son datos personales).
  var CLAVE = 'prefs-accesibilidad';
  var OPCIONES = [
    { id: 'alto-contraste', etiqueta: 'Alto contraste' },
    { id: 'texto-grande', etiqueta: 'Texto grande' },
    { id: 'lectura-facil', etiqueta: 'Lectura fácil' },
    { id: 'sin-movimiento', etiqueta: 'Reducir movimiento' }
  ];

  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }

  function guardar(prefs) {
    try { localStorage.setItem(CLAVE, JSON.stringify(prefs)); } catch (e) { /* sin almacenamiento: se aplica solo en esta sesión */ }
  }

  function aplicar(prefs) {
    OPCIONES.forEach(function (o) {
      document.documentElement.classList.toggle(o.id, Boolean(prefs[o.id]));
    });
  }

  function vozDisponible() {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  function detenerLectura() {
    if (vozDisponible()) window.speechSynthesis.cancel();
    document.querySelectorAll('[data-leer]').forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.textContent = 'Leer en voz alta';
    });
  }

  function leerContenido(boton) {
    var main = document.getElementById('contenido');
    var voz = new window.SpeechSynthesisUtterance(main.innerText);
    voz.lang = 'es-ES';
    voz.onend = detenerLectura;
    voz.onerror = detenerLectura;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voz);
    boton.setAttribute('aria-pressed', 'true');
    boton.textContent = 'Detener lectura';
  }

  // HTML de la barra, para la cabecera. El estado se lee de las preferencias guardadas.
  function barraHtml() {
    var prefs = leer();
    var botones = OPCIONES.map(function (o) {
      return '<button type="button" class="pref" data-pref="' + o.id + '" aria-pressed="' + (prefs[o.id] ? 'true' : 'false') + '">' +
        o.etiqueta + '</button>';
    }).join('');
    var leer_ = vozDisponible()
      ? '<button type="button" class="pref" data-leer aria-pressed="false">Leer en voz alta</button>' : '';
    var tema = App.ui.tema ? App.ui.tema.botonHtml() : '';
    return '<div class="barra-accesibilidad envoltorio" role="group" aria-label="Opciones de accesibilidad">' + tema + botones + leer_ + '</div>';
  }

  function iniciar() {
    aplicar(leer());
    document.addEventListener('click', function (e) {
      var pref = e.target.closest('[data-pref]');
      var leerBtn = e.target.closest('[data-leer]');
      if (pref) {
        var prefs = leer();
        prefs[pref.getAttribute('data-pref')] = pref.getAttribute('aria-pressed') !== 'true';
        guardar(prefs);
        aplicar(prefs);
        pref.setAttribute('aria-pressed', prefs[pref.getAttribute('data-pref')] ? 'true' : 'false');
      } else if (leerBtn) {
        if (leerBtn.getAttribute('aria-pressed') === 'true') detenerLectura(); else leerContenido(leerBtn);
      }
    });
    window.addEventListener('hashchange', detenerLectura);
  }

  App.ui = App.ui || {};
  App.ui.accesibilidad = { barraHtml: barraHtml, iniciar: iniciar, leer: leer, aplicar: aplicar };
  iniciar();
})((window.App = window.App || {}));
