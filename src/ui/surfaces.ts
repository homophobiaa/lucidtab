/** Which overlay is open, and short messages with undo. */
import { signal } from '@preact/signals';

export const paletteOpen = signal(false);
export const settingsOpen = signal<string | null>(null);
export const welcomeOpen = signal(false);
export const openWelcome = () => {
  paletteOpen.value = false;
  settingsOpen.value = null;
  welcomeOpen.value = true;
};
export const openSettings = (section = 'look') => {
  paletteOpen.value = false;
  settingsOpen.value = section;
};
export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}
export const toast = signal<Toast | null>(null);
let t = 0;
export function say(text: string, undo?: () => void): void {
  clearTimeout(t);
  toast.value = { id: Date.now(), text, undo };
  t = window.setTimeout(
    () => {
      toast.value = null;
    },
    undo ? 6500 : 3500,
  );
}
