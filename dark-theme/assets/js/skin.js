/* LIMFA skin switches. Change a word here to restyle every page.
   corners : 'square' | 'soft' | 'round'
   heads   : 'serif'  | 'sans' | 'condensed'
   scale   : 's' | 'm' | 'l'
   density : 'compact' | 'regular' | 'airy'
   buttons : 'solid' | 'outline'
   theme   : 'light' | 'dark'
             light = the brand palette as used so far. dark = black, red and grey.
   cta     : 'glow' | 'volt' | 'amber' | 'classic'
             The colour of the Schedule a Demo button. glow = Pulse Red, lit (in use).
             volt = signal blue. amber = amber with black text. classic = the flat V3 red.
   Finer control (exact radius, font sizes, button height) lives in assets/css/skin.css. */
window.LIMFA_SKIN = {
  corners: 'square',
  heads: 'sans',
  scale: 'm',
  density: 'regular',
  buttons: 'solid',
  cta: 'glow',
  theme: 'dark'
};

/* Applies the switches before the page paints. A switch in the URL wins, so
   index.html?cta=volt&corners=round previews a skin without editing anything. */
(function () {
  var s = window.LIMFA_SKIN, r = document.documentElement, q;
  try { q = new URLSearchParams(location.search); } catch (e) { q = { get: function () { return null; } }; }
  ['corners', 'heads', 'scale', 'density', 'buttons', 'cta', 'theme'].forEach(function (k) {
    var v = q.get(k) || s[k];
    if (/^[a-z]+$/.test(v || '')) r.setAttribute('data-' + k, v);
  });
})();
