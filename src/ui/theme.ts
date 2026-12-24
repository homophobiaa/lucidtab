import { effect } from '@preact/signals';
import { settings } from '../core/state';
import { climate } from '../features/background/Horizon';
import { installMotion, motionLevel } from './motion';

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** Reflects settings onto the root element. All styling keys off these attributes. */
export function installTheme(surface: 'page' | 'popup'): void {
  const root = document.documentElement;
  root.dataset.surface = surface;
  installMotion(root);
  const apply = () => {
    const s = settings.value;
    const d = root.dataset;
    d.preset = s.preset;
    d.mode = s.mode === 'auto' ? (systemDark.matches ? 'dark' : 'light') : s.mode;
    d.palette = s.palette;
    d.climate = climate.value;
    d.motion = motionLevel();
    d.ui = s.uiFont;
    d.display = s.displayFont === 'auto' ? (s.preset === 'editorial' ? 'serif' : 'sans') : s.displayFont;
    d.contrast = s.contrastMore ? 'more' : '';
    d.solid = String(s.solidPanels);
    root.style.setProperty('--scale', String(s.textScale));
    if (s.accent) root.style.setProperty('--accent', s.accent);
    else root.style.removeProperty('--accent');
  };
  effect(apply);
  systemDark.addEventListener('change', apply);
  reduced.addEventListener('change', apply);
}
