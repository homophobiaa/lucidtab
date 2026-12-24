/** Whether to show the introduction. Kept apart from it, so that the page of everybody else never loads it. */
import { doc } from '../../core/state';
import { welcomeOpen } from '../../ui/surfaces';

const KEY = 'welcome';
const save = (v: 'open' | 'done') => void chrome.storage.local.set({ [KEY]: v });

function consider(v: unknown): void {
  // Settings that arrived by sync belong to somebody who already knows the page.
  if (v === 'new' && Object.keys(doc.peek()).length) save('done');
  else if (v === 'new' || v === 'open') {
    if (v === 'new') save('open');
    welcomeOpen.value = true;
  }
}

/** The worker writes 'new' when LucidTab has just been installed. Call after the saved settings are loaded. */
export async function offerWelcome(): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.onChanged.addListener((c, area) => {
    const v = area === 'local' && c[KEY]?.newValue;
    if (v === 'done') welcomeOpen.value = false;
    // This page may be there before the worker has noticed the installation.
    if (v === 'new') consider(v);
  });
  consider((await chrome.storage.local.get(KEY))[KEY]);
}
export function endWelcome(): void {
  welcomeOpen.value = false;
  if (typeof chrome !== 'undefined' && chrome.storage) save('done');
}
