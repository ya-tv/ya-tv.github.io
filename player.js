// Reproductor de menús para las teles. Escrito en JS viejo a propósito: muchos
// navegadores de smart TV no soportan sintaxis moderna.
// giro (en locales.json): 0 = tele horizontal, 90 o 270 = tele colgada en vertical.
(function () {
  var REVISAR_CADA = 5 * 60 * 1000;
  var local = document.body.getAttribute('data-local');
  var giroUrl = /[?&]giro=(0|90|180|270)\b/.exec(location.search);
  var giro = 0, actual = null, activo = null, cargando = null, aviso = null;

  function avisar(texto) {
    if (!aviso) { aviso = document.createElement('div'); aviso.id = 'aviso'; document.body.appendChild(aviso); }
    aviso.textContent = texto;
    aviso.style.display = texto ? 'block' : 'none';
  }

  function acomodar(v) {
    if (!v) return;
    var W = window.innerWidth, H = window.innerHeight;
    var deCostado = giro === 90 || giro === 270;
    var w = deCostado ? H : W, h = deCostado ? W : H;
    v.style.width = w + 'px';
    v.style.height = h + 'px';
    v.style.left = (W - w) / 2 + 'px';
    v.style.top = (H - h) / 2 + 'px';
    v.style.webkitTransform = v.style.transform = 'rotate(' + giro + 'deg)';
  }

  function reproducir(v) {
    var p = v.play();
    if (p && p['catch']) p['catch'](function () {});
  }

  function quitar(v) {
    v.pause();
    v.removeAttribute('src');
    v.load();
    if (v.parentNode) v.parentNode.removeChild(v);
  }

  // El video nuevo se carga oculto; el anterior sigue en pantalla hasta que esté listo.
  function cargar(nombre) {
    if (cargando) { if (cargando.nombre === nombre) return; quitar(cargando.v); }
    var v = document.createElement('video');
    var carga = cargando = { nombre: nombre, v: v };
    v.muted = true;
    v.loop = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.style.visibility = 'hidden';
    acomodar(v);
    v.addEventListener('canplay', function () {
      if (cargando !== carga) return;
      var viejo = activo;
      cargando = null;
      activo = v;
      actual = nombre;
      v.style.visibility = 'visible';
      reproducir(v);
      avisar('');
      if (viejo) quitar(viejo);
    });
    v.addEventListener('error', function () {
      if (cargando === carga) {
        cargando = null;
        quitar(v);
        if (!activo) avisar('No se pudo cargar el video. Reintentando...');
      } else if (activo === v) {
        activo = null;
        actual = null;
        quitar(v);
        avisar('Se cortó el video. Reintentando...');
      } else return;
      setTimeout(revisar, 15000);
    });
    document.body.appendChild(v);
    v.src = '../videos/' + encodeURIComponent(nombre);
    v.load();
  }

  function revisar() {
    var x = new XMLHttpRequest();
    x.open('GET', '../locales.json?t=' + new Date().getTime());
    x.onload = function () {
      var c;
      try { c = JSON.parse(x.responseText)[local]; } catch (e) {}
      if (x.status !== 200 || !c) { sinConfig(); return; }
      giro = giroUrl ? +giroUrl[1] : (c.giro || 0);
      acomodar(activo);
      if (c.video !== actual) cargar(c.video);
    };
    x.onerror = sinConfig;
    x.send();
  }

  function sinConfig() {
    if (activo) return;
    avisar('Sin conexión. Reintentando...');
    setTimeout(revisar, 15000);
  }

  // OK del control remoto (o clic): pantalla completa.
  function pantallaCompleta() {
    var d = document.documentElement;
    var f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (f && !document.fullscreenElement && !document.webkitFullscreenElement) {
      var p = f.call(d);
      if (p && p['catch']) p['catch'](function () {});
    }
    if (activo) reproducir(activo);
  }

  document.addEventListener('click', pantallaCompleta);
  document.addEventListener('keydown', function (e) { if (e.keyCode === 13) pantallaCompleta(); });
  window.addEventListener('resize', function () { acomodar(activo); if (cargando) acomodar(cargando.v); });
  setInterval(function () { if (activo && activo.paused) reproducir(activo); }, 10000);
  setInterval(revisar, REVISAR_CADA);
  avisar('Cargando...');
  revisar();
})();
