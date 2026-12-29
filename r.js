// reporter.js — served from the user's own machine, loaded by the TizenTube
// Cobalt app through the URL slot that normally points at jsDelivr.
//
// v2: reporter only. The TizenTube userscript is deliberately NOT loaded here:
// its fetch/XHR hook rewrites every request to http://localhost:8099, which
// only exists in the Tizen/webOS builds, so loading it on this APK kills all
// network access in the page.
//
// Lines it emits, one per console.log, greppable by tag:
//   TT_BOOT                      always, before anything else
//   TT_FETCHFAIL <error>         the userscript could not be fetched or run
//   TT_MAP [..]                  visible focusable elements, on set change only
//   TT_FOCUS label="" id=""      one per focus move (id is the href when there is one)
//   TT_ERR <error>               reporter failure
(function () {
  'use strict';

  var USERSCRIPT = window.__TT_US || 'https://cdn.jsdelivr.net/npm/@foxreis/tizentube/dist/userScript.js';

  function log(line) {
    try { console.log(line); } catch (e) { /* console gone: nothing to do */ }
  }

  // ---- TizenTube userscript, loaded the way the app used to load it ----------
  function evalScript(code) {
    // require-trusted-types-for 'script' makes eval() demand a TrustedScript.
    try {
      var tt = window.trustedTypes;
      if (tt && tt.createPolicy) {
        var policy = tt.createPolicy('tizentube-reporter', {
          createScript: function (s) { return s; }
        });
        (0, eval)(policy.createScript(code));
        return;
      }
    } catch (e) { /* no policy allowed: fall through to plain eval */ }
    (0, eval)(code);
  }

  function loadUserScript() {
    fetch(USERSCRIPT, { mode: 'cors', credentials: 'omit' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(evalScript)
      .catch(function (e) { log('TT_FETCHFAIL ' + e); });
  }

  // ---- reporter -------------------------------------------------------------
  var lastMap = null;
  var lastEl = null;

  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/["\\]/g, '\\$&')
      .replace(/\s+/g, ' ')
      .slice(0, 60);
  }

  function labelOf(el) {
    return clean(el.getAttribute('aria-label') || el.textContent);
  }

  function idOf(el) {
    return clean(el.getAttribute('href') || labelOf(el));
  }

  function onFocus(ev) {
    try {
      var el = ev.target;
      if (!el || el === lastEl) return;
      lastEl = el;

      var nodes = document.querySelectorAll('[tabindex],a[href],[focused],.zylon-focus');
      var map = [];
      var i, n, r;
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        r = n.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        map.push([labelOf(n), Math.round(r.left), Math.round(r.top),
                  Math.round(r.width), Math.round(r.height)]);
      }
      var encoded = JSON.stringify(map);
      if (encoded !== lastMap) {
        lastMap = encoded;
        log('TT_MAP ' + encoded);
      }

      log('TT_FOCUS label="' + labelOf(el) + '" id="' + idOf(el) + '"');
    } catch (e) {
      log('TT_ERR ' + e);
    }
  }

  log('TT_BOOT');
  document.addEventListener('focusin', onFocus, true);
})();
