(function (App) {
  'use strict';

  // Tema claro u oscuro. Por defecto sigue al sistema; el botón de la barra de accesibilidad permite
  // forzar uno de los dos y la elección se guarda en localStorage (no es un dato personal).
  // Se carga en <head> para aplicar la clase antes de pintar y evitar un destello.
  var CLAVE = 'tema';

  function guardado() {
    try {
      var valor = localStorage.getItem(CLAVE);
      return valor === 'claro' || valor === 'oscuro' ? valor : null;
    } catch (e) { return null; }
  }

  function sistemaOscuro() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function actual() {
    return guardado() || (sistemaOscuro() ? 'oscuro' : 'claro');
  }

  // El botón muestra el modo al que se cambia al pulsarlo.
  function etiquetaBoton() {
    return actual() === 'oscuro' ? 'Modo claro' : 'Modo oscuro';
  }

  function botonHtml() {
    return '<button type="button" class="pref" data-tema>' + etiquetaBoton() + '</button>';
  }

  function aplicar() {
    document.documentElement.classList.toggle('tema-oscuro', actual() === 'oscuro');
    document.querySelectorAll('[data-tema]').forEach(function (b) { b.textContent = etiquetaBoton(); });
  }

  function alternar() {
    try { localStorage.setItem(CLAVE, actual() === 'oscuro' ? 'claro' : 'oscuro'); } catch (e) { /* solo en esta sesión */ }
    aplicar();
  }

  function iniciar() {
    aplicar();
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-tema]')) alternar();
    });
    if (window.matchMedia) {
      var consulta = window.matchMedia('(prefers-color-scheme: dark)');
      var alCambiar = function () { if (!guardado()) aplicar(); };
      if (consulta.addEventListener) consulta.addEventListener('change', alCambiar);
    }
  }

  App.ui = App.ui || {};
  App.ui.tema = { actual: actual, botonHtml: botonHtml, alternar: alternar, aplicar: aplicar };
  iniciar();
})((window.App = window.App || {}));
