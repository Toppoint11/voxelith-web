// A small stand-in for the design canvas runtime, so the Voxelith home page runs as a plain static page.
// It binds {{ name }} in text, attributes and styles to the values Component.renderVals() returns,
// wires on* attributes to event listeners and ref="{{ fn }}" to element callbacks, and shows or hides <sc-if>.
(function () {
  'use strict';
  var RX = /\{\{\s*([\w$]+)\s*\}\}/g;
  var EVENTS = { onclick: 'click', onchange: 'input', oninput: 'input', onpointermove: 'pointermove', onpointerleave: 'pointerleave' };
  var pending = false, inst = null, mounted = false;
  var texts = [], attrs = [], ifs = [], events = [], refs = [];

  window.DCLogic = function DCLogic(props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (patch) {
    this.state = Object.assign({}, this.state, patch);
    if (!pending) { pending = true; requestAnimationFrame(render); }
  };

  function fmt(v) { return v == null ? '' : String(v); }
  function fill(tpl, v) { return tpl.replace(RX, function (m, k) { return fmt(v[k]); }); }
  function single(tpl) { var m = tpl.match(/^\s*\{\{\s*([\w$]+)\s*\}\}\s*$/); return m && m[1]; }

  function collect(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (var n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        if (RX.test(n.nodeValue)) texts.push({ node: n, tpl: n.nodeValue });
        RX.lastIndex = 0;
        continue;
      }
      if (n.hasAttribute('hint-placeholder-val')) n.removeAttribute('hint-placeholder-val');
      for (var a of Array.from(n.attributes)) {
        if (!RX.test(a.value)) { RX.lastIndex = 0; continue; }
        RX.lastIndex = 0;
        var name = a.name.toLowerCase(), key = single(a.value);
        if (EVENTS[name] && key) { n.removeAttribute(a.name); events.push({ el: n, type: EVENTS[name], key: key }); }
        else if (name === 'ref' && key) { n.removeAttribute(a.name); refs.push({ el: n, key: key }); }
        else if (n.localName === 'sc-if' && name === 'value' && key) { ifs.push({ el: n, key: key }); }
        else attrs.push({ el: n, name: a.name.indexOf('data-dc-') === 0 ? a.name.slice(8) : a.name, tpl: a.value });
      }
    }
    events.forEach(function (b) {
      b.el.addEventListener(b.type, function (e) { var h = b.el['__dc_' + b.type]; if (typeof h === 'function') h(e); });
    });
  }

  function render() {
    pending = false;
    var v = inst.renderVals();
    texts.forEach(function (b) { var s = fill(b.tpl, v); if (b.node.nodeValue !== s) b.node.nodeValue = s; });
    // SVG attributes are written as data-dc-NAME in the page so the browser never parses a {{ }} as a length.
    attrs.forEach(function (b) {
      var s = fill(b.tpl, v), el = b.el;
      if (b.name === 'value' && 'value' in el) { if (document.activeElement !== el && el.value !== s) el.value = s; return; }
      if (el.getAttribute(b.name) !== s) el.setAttribute(b.name, s);
    });
    ifs.forEach(function (b) { b.el.style.display = v[b.key] ? 'contents' : 'none'; });
    events.forEach(function (b) { b.el['__dc_' + b.type] = v[b.key]; });
    if (!mounted) {
      mounted = true;
      refs.forEach(function (b) { if (typeof v[b.key] === 'function') v[b.key](b.el); });
      if (inst.componentDidMount) inst.componentDidMount();
    }
  }

  window.dcStart = function (Component, root, props) {
    collect(root);
    inst = new Component(props);
    render();
  };
})();
