/** "Ctrl+K" style shortcuts, matched by produced key so that they follow the keyboard layout. */
export function comboOf(e: KeyboardEvent): string {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return '';
  let k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  // On a non-Latin layout use the physical key, so Ctrl+K works in Cyrillic too.
  if (/[^\x20-\x7e]/.test(k) && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
  const shifted = e.shiftKey && (e.key.length > 1 || /[A-Z0-9]/.test(k));
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.metaKey && 'Meta', shifted && 'Shift', k]
    .filter(Boolean)
    .join('+');
}
/** Keys the browser owns or that people rely on everywhere. */
export const RESERVED = new Set(
  'Ctrl+T Ctrl+W Ctrl+N Ctrl+L Ctrl+E Ctrl+F Ctrl+D Ctrl+H Ctrl+J Ctrl+R Ctrl+P Ctrl+S Ctrl+C Ctrl+V Ctrl+X Ctrl+Z Ctrl+A Ctrl+Tab Alt+D Alt+F4 Alt+ArrowLeft Alt+ArrowRight Ctrl+Shift+T Ctrl+Shift+N Ctrl+Shift+W F5 F6 F11 F12 Tab Enter Escape Space Backspace Delete'.split(
    ' ',
  ),
);
export const editable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
