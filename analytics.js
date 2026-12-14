/* Macuto Music — analítica con consentimiento (RGPD)
 * Los IDs se rellenan aquí; si están vacíos, no se muestra banner ni se carga nada. */
(function () {
  var IDS = {
    metaPixel: '887538674392441',   // Macuto Music Web (Events Manager)
    ga4: 'G-NTM5R44S0Q'             // Macuto Music Web · flujo "Web principal"
  };
  if (!IDS.metaPixel && !IDS.ga4) return;

  var KEY = 'mm_consent';
  // Formularios de Tally cuyo envío NO es un lead de venta (RWoaRQ = candidaturas de empleo).
  var FORMS_NO_LEAD = ['RWoaRQ'];

  function cargarMeta() {
    if (!IDS.metaPixel) return;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', IDS.metaPixel);
    fbq('track', 'PageView');
  }

  function cargarGA() {
    if (!IDS.ga4) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + IDS.ga4;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', IDS.ga4, { anonymize_ip: true });
  }

  /* ---- Eventos de conversión ----
     Sin esto la analítica solo ve visitas sueltas y no el embudo real.
     Se registran SOLO tras el consentimiento (se llaman desde activar()). */
  function ev(nombre, params, metaEvento, metaEstandar) {
    try { if (window.gtag) gtag('event', nombre, params || {}); } catch (e) {}
    try {
      if (window.fbq && metaEvento) {
        fbq(metaEstandar ? 'track' : 'trackCustom', metaEvento, params || {});
      }
    } catch (e) {}
  }

  function eventos() {
    // 1) Clics en las CTA principales (dónde hace clic la gente antes de convertir)
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      var cta = null;
      if (href.indexOf('solicitud') > -1) cta = 'solicita_acceso';
      else if (href.indexOf('ig.me/m/macutomusic') > -1) cta = 'dm_instagram';  // 23-nov-2026: el botón público lleva al DM
      // 29-nov-2026 (Macuto: «que cuente en los 2 lados»): los botones de contacto llevan al PERFIL de Instagram
      // (instagram.com/macutomusic/). Solo la cuenta propia: otros perfiles de instagram.com no cuentan.
      else if (/instagram\.com\/macutomusic\/?([?#]|$)/i.test(href)) cta = 'perfil_instagram';
      else if (href.indexOf('envia-tu-cancion') > -1) cta = 'envia_tu_cancion';
      else if (href.indexOf('radar') > -1) cta = 'radar';
      else if (href.indexOf('sube-tu-musica') > -1) cta = 'sube_tu_musica';
      if (!cta) return;
      // 29-nov-2026 (paso 0 de medición): hasta hoy todos los botones del DM salían como `dm_instagram` y no se
      // distinguía el de la cabecera fija de los de la página. Ahora el DM lleva su UBICACIÓN en el propio cta_id
      // (`dm_instagram_cabecera`, `dm_instagram_servicios`, `dm_instagram_cierre`…), porque `cta_id` ya está registrado
      // como dimensión en GA4 y un parámetro nuevo no saldría en los informes sin registrarlo a mano.
      // Para comparar con lo anterior al 29-nov se suman todos los que empiezan por `dm_instagram`.
      // El resto de botones mantiene su id de siempre; la ubicación va además en `ubicacion` (sin registrar).
      var lugar = ubicacion(a);
      var esPerfil = cta === 'perfil_instagram';
      if (cta === 'dm_instagram' || esPerfil) cta = cta + '_' + lugar;
      ev('cta_click', { cta_id: cta, ubicacion: lugar, texto: (a.textContent || '').trim().slice(0, 40) }, 'CTAClick');
      // 24-nov-2026 (Macuto: «sí, añádelo»): desde el 23-nov el contacto de la web es el DM de Instagram, no un formulario,
      // así que su clic es la CONVERSIÓN de la web. Evento propio para marcarlo como evento clave en GA4 («contacto_instagram»)
      // y «Contact» (evento estándar) en Meta, para optimizar anuncios a contactos. La página sale sola en GA4 (pagePath).
      // El nombre del evento NO cambia (es el evento clave): la ubicación va en un parámetro.
      // 29-nov-2026: el clic al PERFIL también es conversión, con el MISMO evento clave (`contacto_instagram` / `Contact`)
      // y `destino` = perfil | dm. Para comparar con lo anterior se suman los cta_id `dm_instagram*` y `perfil_instagram*`.
      if (cta.indexOf('dm_instagram') === 0 || esPerfil) ev('contacto_instagram', { ubicacion: lugar, destino: esPerfil ? 'perfil' : 'dm' }, 'Contact', true);
    }, true);

    // 2) Formularios Tally: cargado y ENVIADO (la conversión de verdad)
    window.addEventListener('message', function (e) {
      if (typeof e.data !== 'string' || e.data.indexOf('Tally.') === -1) return;
      // Origen EXACTO de Tally. Comparar por subcadena dejaría pasar dominios
      // tipo https://tally.so.atacante.com y permitiría inyectar conversiones falsas.
      var org = String(e.origin || '');
      if (org !== 'https://tally.so' && !/^https:\/\/[a-z0-9-]+\.tally\.so$/.test(org)) return;
      var d;
      try { d = JSON.parse(e.data); } catch (err) { return; }
      if (!d || !d.event) return;
      var form = (d.payload && d.payload.formId) || '';
      // Una candidatura de empleo NO es un lead: sin «Lead» en
      // Meta ni generate_lead en GA4, o ensucia la optimización de los anuncios.
      if (d.event === 'Tally.FormSubmitted' && FORMS_NO_LEAD.indexOf(form) > -1) {
        ev('candidatura_enviada', { form_id: form, pagina: location.pathname });
      } else if (d.event === 'Tally.FormSubmitted') {
        ev('generate_lead', { form_id: form, pagina: location.pathname }, 'Lead', true);
      } else if (d.event === 'Tally.FormLoaded') {
        ev('form_loaded', { form_id: form, pagina: location.pathname });
      }
    });

    // 3) Secciones de la PORTADA a las que llega cada visita (24-nov-2026, encargo de Macuto:
    //    «mira en qué sección se paran en el móvil»; GA4 solo marcaba el 90 % de scroll).
    //    Un `seccion_vista` por sección y página vista, cuando su borde de arriba pasa la mitad
    //    de la pantalla (vale también para secciones más altas que la pantalla). Solo GA4, no Meta.
    //    Para leerlo en GA4 hay que registrar `seccion` como dimensión personalizada (ámbito Evento).
    secciones();
  }

  // Nombres de las secciones sin id (los mismos para `seccion_vista` y para la ubicación de los botones).
  var NOMBRES_SEC = { 'stats-band': 'cifras', 'final': 'cierre', 'hero': 'arriba', 'mq-cta': 'invitacion' };  // mq-cta: invitación final de la maqueta (29-nov-2026)

  // Dónde está un enlace dentro de la página, subiendo por sus contenedores:
  // cabecera fija · pie · arriba (héroe) · cta_articulo (caja final del RADAR) · texto (dentro del artículo) ·
  // faq (de un artículo) · cierre (caja final de las páginas de ciudad) · la sección (su id, o su nombre de
  // NOMBRES_SEC) · contenido (dentro de <main>, sin sección con nombre) · otro.
  function ubicacion(a) {
    for (var el = a; el && el !== document.body; el = el.parentElement) {
      var cl = el.classList;
      if (!cl) continue;
      if (el.tagName === 'NAV' && cl.contains('site')) return 'cabecera';
      if (el.tagName === 'FOOTER') return 'pie';
      if (cl.contains('mq-barra')) return 'barra_fija';   // 29-nov-2026: barra fija del móvil (maqueta de portada)
      if (cl.contains('rx-cta')) return 'cta_articulo';
      if (cl.contains('article-body')) return 'texto';
      if (cl.contains('faq-art')) return 'faq';
      if (cl.contains('caso-cierre')) return 'cierre';   // caja final de /mexico/ y /miami/
      if (el.tagName === 'SECTION' || el.tagName === 'HEADER') {
        if (el.id) return el.id;
        for (var c in NOMBRES_SEC) { if (cl.contains(c)) return NOMBRES_SEC[c]; }
      }
      if (el.tagName === 'MAIN') return 'contenido';    // cuerpo de una página sin secciones con nombre
    }
    return 'otro';
  }

  function secciones() {
    var p = location.pathname;
    if (p !== '/' && p !== '/index.html') return;
    if (!('IntersectionObserver' in window)) return;
    var nombres = NOMBRES_SEC;
    var els = document.querySelectorAll('header.hero, section');
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        obs.unobserve(en.target);
        ev('seccion_vista', { seccion: en.target._mmSec, seccion_n: en.target._mmN });
      });
    }, { rootMargin: '0px 0px -50% 0px', threshold: 0 });
    for (var i = 0; i < els.length; i++) {
      var el = els[i], nom = el.id;
      if (!nom) {
        for (var c in nombres) { if (el.classList.contains(c)) { nom = nombres[c]; break; } }
      }
      el._mmSec = nom || ('seccion_' + (i + 1));
      el._mmN = i + 1;
      obs.observe(el);
    }
  }

  function activar() { cargarMeta(); cargarGA(); eventos(); }

  var estado = null;
  try { estado = localStorage.getItem(KEY); } catch (e) {}
  if (estado === 'si') { activar(); return; }
  if (estado === 'no') return;

  function banner() {
    var b = document.createElement('div');
    b.id = 'mm-cookies';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Aviso de cookies');
    b.innerHTML =
      '<style>' +
      /* Escritorio (10-oct-2026): en la esquina inferior derecha, para no pisar los botones de la izquierda del héroe. */
      '#mm-cookies{position:fixed;left:auto;right:16px;bottom:16px;z-index:9999;background:#17102e;color:#fff;' +
      'border-radius:16px;padding:16px 18px;box-shadow:0 20px 60px -15px rgba(23,16,46,.55);display:flex;' +
      'gap:12px 16px;align-items:center;flex-wrap:wrap;font-size:.88rem;line-height:1.5;max-width:420px;margin:0}' +
      '#mm-cookies p{margin:0;flex:1;min-width:230px}' +
      '#mm-cookies a{color:#c9b8f5;text-decoration:underline}' +
      '#mm-cookies .mmc-b{display:flex;gap:10px}' +
      /* 28-nov-2026: misma escala que los botones de la web (Poppins, .92rem, esquina 12px, sombra suave en el morado). */
      "#mm-cookies button{font-family:'Poppins','Poppins Reserva',sans-serif;font-weight:600;font-size:.92rem;line-height:1.2;border-radius:12px;padding:11px 22px;cursor:pointer;border:0}" +
      '#mm-cookies .mmc-si{background:#5E17EB;color:#fff;box-shadow:0 8px 20px -10px rgba(94,23,235,.5)}' +
      '#mm-cookies .mmc-no{background:transparent;color:#cdc3ea;border:1.5px solid rgba(255,255,255,.3)}' +
      /* Móvil (10-oct-2026): compacto y pegado abajo para no tapar el botón principal del héroe. Misma lógica de consentimiento. */
      /* 14-dic-2026: márgenes más finos (2 líneas desde 360 px: 105 px de alto en vez de 128), «Más info» con zona táctil de 44 px sin mover el texto,
         y por encima de la barra fija de la portada (#mq-barra) en vez de taparla. */
      '@media(max-width:600px){#mm-cookies{left:6px;right:6px;bottom:calc(6px + env(safe-area-inset-bottom));padding:9px 11px;gap:8px;font-size:.78rem;line-height:1.42;border-radius:14px;transition:bottom .3s ease}' +
      '#mm-cookies p{flex-basis:100%;min-width:0}#mm-cookies .mmc-b{flex:1}#mm-cookies button{flex:1;padding:8px 12px;min-height:44px;font-size:.85rem}' +
      '#mm-cookies a{padding:15px 6px;margin:0 -6px}}' +
      '@media(prefers-reduced-motion:reduce){#mm-cookies{transition:none}}' +
      '</style>' +
      '<p>Usamos cookies para mejorar tu experiencia y analizar el uso del sitio. Solo se activan si aceptas. ' +
      '<a href="/privacidad.html">Más info</a></p>' +
      '<div class="mmc-b"><button class="mmc-no" type="button">Rechazar</button>' +
      '<button class="mmc-si" type="button">Aceptar</button></div>';
    document.body.appendChild(b);
    /* 14-dic-2026: mientras se ve el aviso, el final de la página puede subir por encima de él (hueco abajo en el body),
       y si la barra fija de la portada (#mq-barra) está a la vista, el aviso se coloca encima de ella. */
    var barra = document.getElementById('mq-barra'), padPrevio = document.body.style.paddingBottom, mo = null;
    var padBase = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
    var abajo0 = parseFloat(getComputedStyle(b).bottom) || 0;   // separación propia del aviso (CSS), leída antes de moverlo
    function enBarra() { return barra && barra.classList.contains('on') && getComputedStyle(barra).display !== 'none'; }
    function coloca() {
      if (!b.isConnected) return;
      var abajo = abajo0;
      if (enBarra()) { abajo = parseFloat(getComputedStyle(barra).bottom) + barra.offsetHeight + 8; b.style.bottom = abajo + 'px'; }
      else b.style.bottom = '';
      // el hueco se calcula con la posición de destino, no con la de la transición en curso
      document.body.style.paddingBottom = Math.round(padBase + abajo + b.offsetHeight + 8) + 'px';
    }
    function medida() { if (!enBarra()) { b.style.bottom = ''; abajo0 = parseFloat(getComputedStyle(b).bottom) || 0; } coloca(); }
    function quita() {
      b.remove(); document.body.style.paddingBottom = padPrevio;
      if (mo) mo.disconnect(); removeEventListener('resize', medida);
    }
    if (barra && window.MutationObserver) { mo = new MutationObserver(coloca); mo.observe(barra, { attributes: true, attributeFilter: ['class'] }); }
    addEventListener('resize', medida);
    coloca();
    b.querySelector('.mmc-si').addEventListener('click', function () {
      try { localStorage.setItem(KEY, 'si'); } catch (e) {}
      quita(); activar();
    });
    b.querySelector('.mmc-no').addEventListener('click', function () {
      try { localStorage.setItem(KEY, 'no'); } catch (e) {}
      quita();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', banner);
  } else { banner(); }
})();
