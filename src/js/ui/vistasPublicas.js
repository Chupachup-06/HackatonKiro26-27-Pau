(function (App) {
  'use strict';

  // Página pública de donaciones, generada con los datos de la ficha de la ONG:
  // la persona conoce a la entidad (inicio), se registra y dona (donar) y descarga su certificado (gracias).
  var esc = App.utils.dom.escapeHtml;
  var dinero = App.utils.dinero;
  var fechas = App.utils.fechas;
  var icono = App.ui.iconos.icono;
  var c = App.ui.componentes;
  var S = App.services;

  function sinFicha(titulo) {
    return '<h1 tabindex="-1">' + esc(titulo) + '</h1>' +
      c.alerta('aviso', 'La entidad todavía no ha completado su ficha. Mientras tanto no se pueden aceptar donaciones.') +
      '<p><a href="#/entidad">Completar la ficha de la entidad (área de la ONG)</a></p>';
  }

  function tarjetaCifra(valor, etiqueta) {
    return '<li class="cifra"><span class="cifra-valor">' + esc(valor) + '</span><span class="cifra-etiqueta">' + esc(etiqueta) + '</span></li>';
  }

  function contactoHtml(e) {
    var items = [];
    if (e.email) items.push('<li><a href="mailto:' + esc(e.email) + '">' + esc(e.email) + '</a></li>');
    if (e.telefono) items.push('<li><a href="tel:' + esc(String(e.telefono).replace(/[^0-9+]/g, '')) + '">' + esc(e.telefono) + '</a></li>');
    items.push('<li>' + esc(e.domicilio) + '</li>');
    return '<ul class="contacto" aria-label="Contacto">' + items.join('') + '</ul>';
  }

  // ---------- 1. La ONG se da a conocer ----------
  var inicio = {
    titulo: 'Página de donaciones',
    montar: function (cont) {
      var e = S.entidad.obtener();
      if (!e) { cont.innerHTML = sinFicha('Página de donaciones'); return; }
      var imp = S.resumenPublico();
      var logo = e.logo
        ? '<img class="hero-logo" src="' + esc(e.logo) + '" alt="Logotipo de ' + esc(e.denominacion) + '">'
        : '<span class="hero-logo hero-logo-vacio">' + icono('corazon') + '</span>';
      cont.innerHTML =
        '<section class="hero" aria-labelledby="titulo-hero">' + logo +
        '<div class="hero-texto"><h1 id="titulo-hero" tabindex="-1">' + esc(e.denominacion) + '</h1>' +
        (e.mision ? '<p class="mision">' + esc(e.mision) + '</p>' : '') +
        (e.acogidaLey49 ? '<p class="sello-claro">' + icono('verificado') + 'Tu donación desgrava en el IRPF (Ley 49/2002)</p>' : '') +
        '<div class="acciones"><a class="boton boton-grande" href="#/donar">Donar ahora</a></div></div></section>' +
        '<section class="tarjeta" aria-labelledby="h-impacto"><h2 id="h-impacto">Nuestro impacto gracias a ti</h2>' +
        '<ul class="cifras">' + tarjetaCifra(dinero.formatear(imp.totalCentimos), 'recaudados') +
        tarjetaCifra(String(imp.numDonantes), imp.numDonantes === 1 ? 'persona donante' : 'personas donantes') +
        tarjetaCifra(String(imp.numDonaciones), imp.numDonaciones === 1 ? 'donación' : 'donaciones') + '</ul></section>' +
        '<section class="tarjeta" aria-labelledby="h-pasos"><h2 id="h-pasos">Cómo funciona</h2><ol class="pasos-simples">' +
        '<li><strong>Dona.</strong> Indica tus datos y el importe. Tarda un minuto.</li>' +
        '<li><strong>Descarga tu certificado.</strong> En pantalla y en PDF, con los datos que exige el artículo 24 de la Ley 49/2002.</li>' +
        '<li><strong>Deduce en tu renta.</strong> Presenta el certificado o deja que la entidad informe a la Agencia Tributaria (modelo 182).</li></ol></section>' +
        '<section class="tarjeta" aria-labelledby="h-contacto"><h2 id="h-contacto">Contacto</h2>' + contactoHtml(e) + '</section>';
    }
  };

  // ---------- 2. La persona se registra y dona ----------
  var donar = {
    titulo: 'Donar',
    montar: function (cont) {
      var e = S.entidad.obtener();
      if (!e) { cont.innerHTML = sinFicha('Donar'); return; }
      if (!e.acogidaLey49) {
        cont.innerHTML = '<h1 tabindex="-1">Donar a ' + esc(e.denominacion) + '</h1>' +
          c.alerta('aviso', 'Esta entidad no está acogida al régimen fiscal de la Ley 49/2002, por lo que no puede emitir certificados de donación.');
        return;
      }
      cont.innerHTML = App.ui.logosOrganizadoresHtml('logos logos-donar') + '<h1 tabindex="-1">Donar a ' + esc(e.denominacion) + '</h1>' +
        '<p>Rellena tus datos y el importe. Al terminar podrás descargar tu certificado para el IRPF.</p>' +
        c.alerta('aviso', 'Prototipo de demostración: el pago es simulado y no se realiza ningún cargo.') +
        '<div id="mensajes"></div><div id="zona-form" class="tarjeta"></div>';
      var mensajes = cont.querySelector('#mensajes');
      var idDonacion = null;
      c.montarFormulario(cont.querySelector('#zona-form'), {
        id: 'form-donar',
        esquema: App.domain.esquemas.donacionPublica,
        valores: {},
        avisoHtml: c.avisoDonanteHtml,
        textoGuardar: 'Donar y obtener mi certificado',
        alEnviar: function (valores) {
          function atender(r) {
            if (r.ok) { idDonacion = r.donacionId; return r; }
            if (r.errores._general) {
              mensajes.innerHTML = c.alerta('error', r.errores._general);
              return { ok: false, errores: {} };
            }
            mensajes.innerHTML = '';
            return r;
          }
          var r = S.donarPublico(valores);
          return r && typeof r.then === 'function' ? r.then(atender) : atender(r);
        },
        alExito: function () { location.hash = '#/gracias/' + idDonacion; }
      });
    }
  };

  // ---------- 3. La persona descarga su certificado ----------
  var gracias = {
    titulo: 'Gracias por tu donación',
    montar: function (cont, params) {
      var r = S.datosGracias(params[0]);
      if (!r.ok) {
        cont.innerHTML = '<h1 tabindex="-1">Gracias</h1>' + c.alerta('error', r.error) + '<p><a href="#/inicio">Volver al inicio</a></p>';
        return;
      }
      var m = r.modelo;
      var donacion = r.donacion;
      var suyas = r.suyas;
      var anio = fechas.ejercicio(donacion.fecha);
      var totalAnio = App.domain.fiscal.totalesPorEjercicio(suyas)[anio] || 0;
      var sim = App.domain.fiscal.simularDeduccion({
        importeCentimos: totalAnio, recurrente: App.domain.fiscal.esRecurrente(suyas, anio)
      });
      cont.innerHTML = '<h1 class="no-imprimir" tabindex="-1">¡Gracias por tu donación!</h1>' +
        '<div class="no-imprimir">' + c.alerta('ok', 'Hemos registrado tu donación de ' + dinero.formatear(donacion.importeCentimos) +
          '. Aquí tienes tu certificado.') +
        '<p>Con tus donaciones de ' + anio + ' (' + esc(dinero.formatear(totalAnio)) + ') podrías deducirte unos <strong>' +
        esc(dinero.formatear(sim.deduccionCentimos)) + '</strong> en la cuota del IRPF. Es una estimación orientativa.</p></div>' +
        App.ui.accionesImpresionHtml('#/inicio', 'Volver al inicio') +
        '<div class="no-imprimir acciones"><a class="boton boton-secundario" href="#/donar">Hacer otra donación</a></div>' +
        App.ui.certificadoHtml(m);
      App.ui.enlazarImpresion(cont, m);
    }
  };

  App.ui.vistasPublicas = { inicio: inicio, donar: donar, gracias: gracias };
})((window.App = window.App || {}));
