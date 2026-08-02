/* ---------------------------------------------------------------------------
   Liquidstand — piezas sueltas de la interfaz del editor.
   Sin framework: DOM directo. El editor tiene que caber en un HTML suelto y
   arrancar al instante en el portatil de una nave.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});
  var t = function (k, v) { return LS.i18n.t(k, v); };

  /** h('div.clase', {attrs}, [hijos]) */
  function h(spec, attrs, kids) {
    var parts = String(spec).split('.');
    var tag = parts.shift() || 'div';
    var el = document.createElement(tag);
    if (parts.length) el.className = parts.join(' ');

    if (attrs && (attrs.nodeType || Array.isArray(attrs) || typeof attrs === 'string')) {
      kids = attrs;
      attrs = null;
    }
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      });
    }
    append(el, kids);
    return el;
  }

  function append(el, kids) {
    if (kids == null) return;
    if (Array.isArray(kids)) return kids.forEach(function (k) { append(el, k); });
    if (kids.nodeType) return void el.appendChild(kids);
    el.appendChild(document.createTextNode(String(kids)));
  }

  function label(text, hint) {
    return h('span.ls-label', [text, hint ? h('span.ls-hint', hint) : null]);
  }

  function field(labelText, control, hint) {
    return h('label.ls-field', [label(labelText, hint), control]);
  }

  function input(opts) {
    opts = opts || {};
    var el = h('input.ls-input', {
      type: opts.type || 'text',
      value: opts.value != null ? opts.value : '',
      placeholder: opts.placeholder || '',
      min: opts.min, max: opts.max, step: opts.step,
      spellcheck: opts.spellcheck === false ? 'false' : null,
      inputmode: opts.inputmode,
    });
    if (opts.onInput) el.addEventListener('input', function () { opts.onInput(el.value, el); });
    if (opts.onChange) el.addEventListener('change', function () { opts.onChange(el.value, el); });
    return el;
  }

  function textarea(opts) {
    opts = opts || {};
    var el = h('textarea.ls-textarea', {
      placeholder: opts.placeholder || '',
      rows: opts.rows || 3,
    });
    el.value = opts.value != null ? opts.value : '';
    if (opts.onInput) el.addEventListener('input', function () { opts.onInput(el.value, el); });
    return el;
  }

  function select(opts) {
    var el = h('select.ls-select');
    (opts.options || []).forEach(function (o) {
      el.appendChild(h('option', { value: o.value, selected: String(o.value) === String(opts.value) }, o.label));
    });
    if (opts.onChange) el.addEventListener('change', function () { opts.onChange(el.value, el); });
    return el;
  }

  function switchBox(opts) {
    var inp = h('input', { type: 'checkbox', checked: !!opts.value });
    inp.addEventListener('change', function () { opts.onChange(inp.checked); });
    return h('label.ls-switch', [
      h('span', [
        h('span', { style: { display: 'block', fontSize: '13px', fontWeight: '560' } }, opts.label),
        opts.hint ? h('span', { style: { display: 'block', color: 'var(--ls-fg-faint)', fontSize: '11.5px', marginTop: '2px' } }, opts.hint) : null,
      ]),
      h('span', [inp, h('span.ls-switch-track')]),
    ]);
  }

  function slider(opts) {
    var out = h('output', String(opts.value) + (opts.suffix || ''));
    var inp = h('input', {
      type: 'range',
      min: opts.min, max: opts.max, step: opts.step || 1,
      value: opts.value,
    });
    function paint() {
      var pct = ((inp.value - opts.min) / (opts.max - opts.min)) * 100;
      inp.style.setProperty('--pct', pct + '%');
      out.textContent = (opts.format ? opts.format(inp.value) : inp.value) + (opts.suffix || '');
    }
    paint();
    inp.addEventListener('input', function () { paint(); opts.onInput(Number(inp.value)); });
    return field(opts.label, h('span.ls-slider', [inp, out]), opts.hint);
  }

  function colorPicker(opts) {
    var hex = h('input.ls-input', { value: opts.value, spellcheck: 'false' });
    var sw = h('input', { type: 'color', value: opts.value });
    function set(v, from) {
      if (!/^#[0-9a-f]{6}$/i.test(v)) return;
      if (from !== 'hex') hex.value = v.toUpperCase();
      if (from !== 'sw') sw.value = v;
      opts.onChange(v);
    }
    sw.addEventListener('input', function () { set(sw.value, 'sw'); });
    hex.addEventListener('input', function () {
      var v = hex.value.trim();
      if (v[0] !== '#') v = '#' + v;
      set(v, 'hex');
    });
    return field(opts.label, h('span.ls-color', [sw, hex]), opts.hint);
  }

  /**
   * Campo multiidioma con pestanas ES/ZH/EN.
   * Pestanas y no tres cajas apiladas: con seis campos por producto, apilarlos
   * daria un formulario de scroll infinito.
   */
  function mlField(opts) {
    var langs = opts.langs || ['es'];
    var obj = opts.value || {};
    var active = langs.indexOf(LS.i18n.lang) >= 0 ? LS.i18n.lang : langs[0];

    var control = opts.multiline
      ? textarea({ value: obj[active] || '', rows: opts.rows || 3, placeholder: opts.placeholder })
      : input({ value: obj[active] || '', placeholder: opts.placeholder });

    control.addEventListener('input', function () {
      obj[active] = control.value;
      opts.onChange(obj, active);
      if (counter) paintCount();
    });

    var counter = null;
    function paintCount() {
      counter.textContent = t('seo.chars', { n: control.value.length });
      counter.style.color = opts.ideal && (control.value.length < opts.ideal[0] || control.value.length > opts.ideal[1])
        ? 'var(--ls-warn)' : 'var(--ls-fg-faint)';
    }

    var tabs = null;
    if (langs.length > 1) {
      tabs = h('span.ls-seg', langs.map(function (l) {
        var b = h('button.ls-seg-btn' + (l === active ? '.is-on' : ''), {
          type: 'button',
          text: { es: 'ES', zh: '中文', en: 'EN' }[l] || l.toUpperCase(),
        });
        b.addEventListener('click', function () {
          active = l;
          control.value = obj[l] || '';
          tabs.querySelectorAll('.ls-seg-btn').forEach(function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          if (counter) paintCount();
          control.focus();
        });
        return b;
      }));
    }

    if (opts.ideal) { counter = h('span.ls-hint'); paintCount(); }

    var head = h('span.ls-label', { style: { justifyContent: 'space-between' } }, [
      h('span', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, [
        opts.label, opts.hint ? h('span.ls-hint', opts.hint) : null,
      ]),
      h('span', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [counter, tabs]),
    ]);

    return h('div.ls-field', [head, control]);
  }

  function section(title, desc, kids) {
    return h('section.ls-sec', [
      h('header.ls-sec-head', [
        h('div', [h('h2.ls-sec-title', title), desc ? h('p.ls-sec-desc', desc) : null]),
      ]),
      h('div.ls-card.glass', kids),
    ]);
  }

  // ── Avisos ──────────────────────────────────────────────────────────────

  function toast(msg, kind, action) {
    var host = document.getElementById('toasts');
    var el = h('div.ls-toast.glass.ls-toast--' + (kind || 'ok'), [
      h('span', { style: { flex: '1' } }, msg),
    ]);
    if (action) {
      el.appendChild(h('button.ls-btn.ls-btn--sm', {
        onclick: function () { action.fn(); el.remove(); },
      }, action.label));
    }
    host.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(function () { el.remove(); }, 320);
    }, action ? 7000 : 3800);
    return el;
  }

  // ── Modales ─────────────────────────────────────────────────────────────

  function modal(opts) {
    var root = document.getElementById('modalRoot');
    var body = h('div.ls-modal-body', opts.body);
    var foot = h('div.ls-modal-foot', (opts.actions || []).map(function (a) {
      return h('button.ls-btn' + (a.primary ? '.ls-btn--primary' : '') + (a.danger ? '.ls-btn--danger' : ''), {
        onclick: function () {
          if (a.fn && a.fn(box) === false) return;
          if (a.keepOpen) return;
          close();
        },
      }, a.label);
    }));

    var box = h('div.ls-modal.glass' + (opts.wide ? '.ls-modal--wide' : ''), [
      h('div.ls-modal-head', [
        h('h2.ls-modal-title', opts.title),
        h('button.ls-btn.ls-btn--icon.ls-btn--ghost', { onclick: function () { close(); }, 'aria-label': t('act.close') }, '✕'),
      ]),
      body,
      (opts.actions || []).length ? foot : null,
    ]);

    var back = h('div.ls-modal-back', { onclick: function (e) { if (e.target === back) close(); } }, box);

    function close() {
      back.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }

    document.addEventListener('keydown', onKey);
    root.appendChild(back);
    setTimeout(function () {
      var f = box.querySelector('input,textarea,select,button');
      if (f && opts.autofocus !== false) f.focus();
    }, 30);

    return { el: box, close: close, body: body };
  }

  function confirm(title, detail, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      modal({
        title: title,
        body: detail ? h('p', { style: { margin: '0', color: 'var(--ls-fg-dim)' } }, detail) : null,
        actions: [
          { label: t('act.cancel'), fn: function () { resolve(false); } },
          { label: opts.confirmLabel || t('act.confirm'), primary: !opts.danger, danger: opts.danger, fn: function () { resolve(true); } },
        ],
        onClose: function () { resolve(false); },
      });
    });
  }

  // ── Ocupado ─────────────────────────────────────────────────────────────

  var busyEl = null, busyText = null, busyBar = null;

  function busy(show, text, pct) {
    if (!busyEl) {
      busyEl = document.getElementById('busy');
      busyText = document.getElementById('busyText');
      busyBar = document.getElementById('busyBar');
    }
    busyEl.hidden = !show;
    if (text != null) busyText.textContent = text;
    busyBar.style.width = pct != null ? Math.round(pct * 100) + '%' : '0%';
  }

  // ── Reordenar arrastrando ───────────────────────────────────────────────

  /**
   * Reordenacion nativa con HTML5 drag & drop.
   * Se usa el DOM como fuente de la posicion y se reconstruye el array al
   * soltar: con listas cortas es exacto y ahorra toda la contabilidad de
   * indices.
   */
  function sortable(container, itemSelector, onReorder) {
    var dragging = null;

    container.addEventListener('dragstart', function (e) {
      var item = e.target.closest(itemSelector);
      if (!item) return;
      dragging = item;
      item.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', item.dataset.id || ''); } catch (err) {}
    });

    container.addEventListener('dragend', function () {
      if (dragging) dragging.classList.remove('is-dragging');
      container.querySelectorAll('.is-over').forEach(function (x) { x.classList.remove('is-over'); });
      dragging = null;
    });

    container.addEventListener('dragover', function (e) {
      if (!dragging) return;
      e.preventDefault();
      var over = e.target.closest(itemSelector);
      if (!over || over === dragging) return;
      container.querySelectorAll('.is-over').forEach(function (x) { x.classList.remove('is-over'); });
      over.classList.add('is-over');

      var rect = over.getBoundingClientRect();
      var horizontal = rect.width > rect.height * 1.4 ? false : true;
      var after = horizontal
        ? (e.clientY - rect.top) > rect.height / 2
        : (e.clientX - rect.left) > rect.width / 2;
      container.insertBefore(dragging, after ? over.nextSibling : over);
    });

    container.addEventListener('drop', function (e) {
      if (!dragging) return;
      e.preventDefault();
      container.querySelectorAll('.is-over').forEach(function (x) { x.classList.remove('is-over'); });
      var ids = Array.prototype.slice.call(container.querySelectorAll(itemSelector))
        .map(function (el) { return el.dataset.id; });
      onReorder(ids);
    });
  }

  // ── Miniaturas con IntersectionObserver ─────────────────────────────────

  /* Las URLs de objeto se piden al entrar en pantalla y se sueltan al salir.
     Con 200 productos y 4 fotos son 800 URLs vivas si no se hace: Chrome no
     devuelve esa memoria y el portatil se arrastra. */
  var io = null;
  function lazyThumb(el, assetId) {
    if (!io) {
      io = new IntersectionObserver(function (rows) {
        rows.forEach(function (row) {
          var target = row.target;
          var id = target.dataset.asset;
          if (!id) return;
          if (row.isIntersecting) {
            if (target.dataset.loaded === '1') return;
            target.dataset.loaded = '1';
            LS.media.acquire(id, 'thumb').then(function (url) {
              if (url && target.dataset.loaded === '1') target.style.backgroundImage = 'url("' + url + '")';
            });
          } else if (target.dataset.loaded === '1') {
            target.dataset.loaded = '0';
            target.style.backgroundImage = '';
            LS.media.release(id, 'thumb');
          }
        });
      }, { rootMargin: '250px' });
    }
    el.dataset.asset = assetId;
    io.observe(el);
    return el;
  }

  /**
   * El reflejo de las superficies del editor sigue al puntero.
   * Una sola escucha delegada, un elemento iluminado a la vez y escritura
   * agrupada en rAF: colgar un listener por panel sería trabajo y memoria
   * tirados, y escribir el estilo en cada pointermove repinta de más.
   */
  function trackSpecular() {
    if (!window.matchMedia || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;

    var current = null, pending = null, frame = 0;

    function paint() {
      frame = 0;
      if (!pending) return;
      var r = pending.rect;
      pending.el.style.setProperty('--mx', (((pending.x - r.left) / r.width) * 100).toFixed(1) + '%');
      pending.el.style.setProperty('--my', (((pending.y - r.top) / r.height) * 100).toFixed(1) + '%');
    }

    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest ? e.target.closest('.glass') : null;
      if (el !== current) {
        if (current) { current.style.removeProperty('--mx'); current.style.removeProperty('--my'); }
        current = el;
      }
      if (!el) return;
      pending = { el: el, rect: el.getBoundingClientRect(), x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    }, { passive: true });
  }

  LS.ui = LS.ui || {};
  Object.assign(LS.ui, {
    trackSpecular: trackSpecular,
    h: h,
    field: field,
    label: label,
    input: input,
    textarea: textarea,
    select: select,
    switchBox: switchBox,
    slider: slider,
    colorPicker: colorPicker,
    mlField: mlField,
    section: section,
    toast: toast,
    modal: modal,
    confirm: confirm,
    busy: busy,
    sortable: sortable,
    lazyThumb: lazyThumb,
  });
})();
