// Runs before the first paint: colours and the background preview from the last visit, so a new tab never
// flashes. Plain script because extension pages cannot use inline code.
(() => {
  try {
    const b = JSON.parse(localStorage.getItem('lt.boot') || '{}');
    const r = document.documentElement;
    const doc = JSON.parse(localStorage.getItem('lt.doc') || '{}').doc || {};
    const get = (k) => doc[`s.${k}`]?.v;
    const mode = get('mode') || 'auto';
    r.dataset.mode = mode === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : mode;
    r.dataset.preset = b.preset || 'lucid';
    r.dataset.palette = get('palette') || 'cobalt';
    if (b.preset === 'atmosphere' && (b.color || b.css)) r.style.setProperty('--boot', b.css || b.color);
  } catch {
    // First run: the stylesheet defaults apply.
  }
})();
