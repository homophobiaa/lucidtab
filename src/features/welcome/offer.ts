/** Whether to show the introduction. Kept apart from it, so that the page of everybody else never loads it. */
import { doc } from '../../core/state';
import { welcomeOpen } from '../../ui/surfaces';

const KEY = 'welcome';
const save = (v: 'open' | 'done') => void chrome.storage.local.set({ [KEY]: v });

/** The worker writes 'new' when LucidTab has just been installed. Call after the saved settings are loaded. */
export async function offerWelcome(): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c[KEY]?.newValue === 'done') welcomeOpen.value = false;
  });
  const v = (await chrome.storage.local.get(KEY))[KEY];
  // Settings that arrived by sync belong to somebody who already knows the page.
  if (v === 'new' && Object.keys(doc.peek()).length) return save('done');
  if (v === 'new') save('open');
  if (v === 'new' || v === 'open') welcomeOpen.value = true;
}
export function endWelcome(): void {
  welcomeOpen.value = false;
  if (typeof chrome !== 'undefined' && chrome.storage) save('done');
}
