export const LOADER_METHODS = [
  'init',
  'track',
  'trackPageView',
  'identify',
  'setConsent',
  'reset',
  'flush',
] as const;

export const buildLoaderSnippet = (scriptSrc: string): string =>
  `
(function (w, d) {
  var existing = w.attribution && w.attribution.q ? w.attribution.q : [];
  var stub = function () {
    stub.q.push(arguments);
  };
  stub.q = existing;
  var methods = ${JSON.stringify(LOADER_METHODS)};
  for (var i = 0; i < methods.length; i += 1) {
    (function (name) {
      stub[name] = function () {
        stub.q.push([name].concat(Array.prototype.slice.call(arguments)));
      };
    })(methods[i]);
  }
  w.attribution = stub;
  var script = d.createElement('script');
  script.async = true;
  script.src = ${JSON.stringify(scriptSrc)};
  var first = d.getElementsByTagName('script')[0];
  first.parentNode.insertBefore(script, first);
})(window, document);
`.trim();
