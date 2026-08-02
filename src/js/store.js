/* ---------------------------------------------------------------------------
   Liquidstand — estado, autoguardado y deshacer.

   El proyecto vive en localStorage; las fotos, en IndexedDB. Como el JSON solo
   guarda identificadores de imagen, un catalogo de 200 prendas en tres idiomas
   ronda los 300 kB: entra de sobra en localStorage y el autoguardado es
   instantaneo.

   Deshacer usa instantaneas completas del JSON en vez de parches inversos.
   Con un objeto de este tamano es mas barato en lineas de codigo y no puede
   desincronizarse. Las fotos no entran en el historial: revertir escrituras de
   blobs no compensa.
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  var LS = window.LS || (window.LS = {});

  var KEY = 'ls.project';
  var BAK = 'ls.project.bak';
  var UNDO_MAX = 40;

  var project = null;
  var listeners = [];
  var undoStack = [];
  var redoStack = [];
  var saveTimer = null;
  var dirty = false;
  var saveFailed = false;
  var lastSnapshot = null;

  function snapshot() {
    var clean = {};
    Object.keys(project).forEach(function (k) { clean[k] = project[k]; });
    return JSON.stringify(clean, function (k, v) { return k === '__art' ? undefined : v; });
  }

  function emit(reason) {
    listeners.forEach(function (fn) {
      try { fn(project, reason); } catch (e) { console.error(e); }
    });
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 700);
  }

  function persist() {
    if (!project) return;
    try {
      project.meta.updatedAt = Date.now();
      var next = snapshot();
      /* Antes de sobrescribir se conserva la última versión que sí se pudo
         leer. Si una escritura se corta a medias (pestaña cerrada, cuota
         justa), restore() puede recuperar el trabajo en vez de arrancar con la
         demo y dejar al cliente sin catálogo. */
      var prev = localStorage.getItem(KEY);
      if (prev && prev !== next) {
        try { localStorage.setItem(BAK, prev); } catch (e2) { /* sin sitio para copia */ }
      }
      localStorage.setItem(KEY, next);
      dirty = false;
      saveFailed = false;
      emit('saved');
    } catch (e) {
      saveFailed = true;
      // Cuota agotada o modo incognito. Se avisa una sola vez: repetirlo en cada
      // pulsacion volveria loco al usuario.
      if (!persist.warned) {
        persist.warned = true;
        if (LS.ui && LS.ui.toast) LS.ui.toast('No se ha podido guardar automáticamente. Usa «Guardar» para descargar una copia.', 'warn');
      }
    }
  }

  LS.store = {
    get project() { return project; },
    get dirty() { return dirty; },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },

    on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },

    /** Sustituye el proyecto entero (abrir archivo, sembrar demo, reiniciar). */
    replace: function (next, reason) {
      project = next;
      undoStack.length = 0;
      redoStack.length = 0;
      lastSnapshot = snapshot();
      dirty = true;
      scheduleSave();
      emit(reason || 'replace');
      return project;
    },

    /**
     * Marca cambios. La UI muta el proyecto y llama aqui.
     * `label` agrupa ediciones seguidas del mismo campo en un solo paso de
     * deshacer: teclear un nombre no debe generar veinte pasos.
     */
    touch: function (reason, label) {
      if (!project) return;
      var prev = lastSnapshot;
      var now = snapshot();
      if (prev !== now) {
        var top = undoStack[undoStack.length - 1];
        if (!(top && label && top.label === label && Date.now() - top.at < 900)) {
          undoStack.push({ json: prev, label: label || reason, at: Date.now() });
          if (undoStack.length > UNDO_MAX) undoStack.shift();
        } else {
          top.at = Date.now();
        }
        redoStack.length = 0;
        lastSnapshot = now;
      }
      dirty = true;
      scheduleSave();
      emit(reason || 'change');
    },

    undo: function () {
      if (!undoStack.length) return false;
      var entry = undoStack.pop();
      redoStack.push({ json: snapshot(), label: entry.label, at: Date.now() });
      project = JSON.parse(entry.json);
      lastSnapshot = entry.json;
      dirty = true;
      scheduleSave();
      emit('undo');
      return true;
    },

    redo: function () {
      if (!redoStack.length) return false;
      var entry = redoStack.pop();
      undoStack.push({ json: snapshot(), label: entry.label, at: Date.now() });
      project = JSON.parse(entry.json);
      lastSnapshot = entry.json;
      dirty = true;
      scheduleSave();
      emit('redo');
      return true;
    },

    saveNow: persist,

    get saveFailed() { return saveFailed; },

    /**
     * Devuelve el proyecto guardado. Si el principal está corrupto prueba con la
     * copia: perder el catálogo entero por un JSON truncado sería inaceptable
     * cuando la copia cuesta 300 kB.
     */
    restore: function () {
      var tried = [KEY, BAK];
      for (var i = 0; i < tried.length; i++) {
        try {
          var raw = localStorage.getItem(tried[i]);
          if (!raw) continue;
          var p = JSON.parse(raw);
          LS.model.migrate(p);
          if (i > 0) {
            console.warn('Proyecto principal ilegible; recuperado desde la copia.');
            p.__recovered = true;
          }
          return p;
        } catch (e) {
          console.warn('No se ha podido leer', tried[i], e);
        }
      }
      return null;
    },

    clear: function () {
      try { localStorage.removeItem(KEY); localStorage.removeItem(BAK); } catch (e) {}
    },

    /** Tamano del proyecto en localStorage, para el panel de exportacion. */
    footprint: function () {
      try { return (localStorage.getItem(KEY) || '').length; } catch (e) { return 0; }
    },
  };
})();
