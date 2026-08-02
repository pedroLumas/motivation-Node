/* ---------------------------------------------------------------------------
   Liquidstand — arranque.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var U = LS.ui;

  function detectLang() {
    try {
      var saved = localStorage.getItem('ls.uilang');
      if (saved) return saved;
    } catch (e) {}
    var nav = (navigator.language || 'es').toLowerCase();
    if (nav.indexOf('zh') === 0) return 'zh';
    if (nav.indexOf('en') === 0) return 'en';
    return 'es';
  }

  /**
   * Siembra el catalogo de demostracion.
   * Es imprescindible para vender: en una nave no hay tiempo de subir fotos
   * antes de que el tendero pierda el interes. La app tiene que verse
   * espectacular en el primer segundo, no vacia. Las ilustraciones se generan
   * como SVG y pasan por el mismo canal de ingesta que una foto real, asi que
   * la demo ejercita el pipeline completo.
   */
  function seedDemo() {
    var project = LS.model.demoProject();
    var jobs = [];

    project.products.forEach(function (prod) {
      if (!prod.__art) return;
      jobs.push(function () {
        return LS.media.ingestSvg(prod.__art, prod.ref + '.svg', project.assets).then(function (r) {
          if (!project.assets.some(function (x) { return x.id === r.asset.id; })) {
            project.assets.push(r.asset);
          }
          prod.images = [{ assetId: r.asset.id, alt: LS.model.ml(), isPrimary: true, colorId: null }];
          delete prod.__art;
        }).catch(function (e) {
          console.warn('Demo art:', e);
          delete prod.__art;
        });
      });
    });

    var chain = Promise.resolve();
    jobs.forEach(function (job, i) {
      chain = chain.then(function () {
        U.busy(true, 'Preparando catálogo de ejemplo…', i / jobs.length);
        return job();
      });
    });

    return chain.then(function () {
      U.busy(false);
      return project;
    });
  }

  function boot() {
    LS.i18n.set(detectLang());
    LS.i18n.apply(document);
    LS.license.load();

    document.querySelectorAll('[data-uilang]').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-uilang') === LS.i18n.lang);
    });

    LS.media.init().then(function (info) {
      if (!info.persistent) {
        U.toast('Este navegador no guarda las fotos de forma permanente. Descarga la copia del proyecto antes de cerrar.', 'warn');
      }

      var saved = LS.store.restore();
      if (saved) return saved;
      return seedDemo();
    }).then(function (project) {
      LS.store.replace(project, 'boot');

      LS.ui.wireTopBar();
      LS.ui.buildNav();
      LS.ui.buildPreviewLangs();
      LS.ui.refreshLicenceUi();
      LS.ui.goto('products');
      LS.ui.renderPreview();
      LS.ui.trackSpecular();

      // Todo cambio de estado repinta la vista previa. Con antirrebote: mover un
      // deslizador dispara decenas de eventos por segundo.
      LS.store.on(function (p, reason) {
        LS.ui.saveStateLabel();
        if (reason === 'saved') return;
        LS.ui.schedulePreview();
        if (reason === 'products' || reason === 'cats') LS.ui.buildNav();
      });

      try { localStorage.setItem('ls.uilang', LS.i18n.lang); } catch (e) {}

      document.querySelectorAll('[data-uilang]').forEach(function (b) {
        b.addEventListener('click', function () {
          try { localStorage.setItem('ls.uilang', b.getAttribute('data-uilang')); } catch (e) {}
        });
      });

      window.__lsReady = true;
    }).catch(function (e) {
      console.error(e);
      U.busy(false);
      document.getElementById('panel').innerHTML =
        '<div class="ls-empty"><p>No se ha podido arrancar: ' + LS.render.esc(e.message) + '</p></div>';
      window.__lsReady = 'error';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
