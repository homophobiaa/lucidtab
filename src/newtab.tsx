import './styles/index.css';
import { render } from 'preact';
import { App, warm } from './App';
import { connectFolder } from './core/folder-sync';
import { refresh } from './core/sites';
import { hydrate, settings } from './core/state';
import { unmask } from './core/which';
import { countTab } from './features/background/catalog';
import { announceLeaving, checkDisk } from './features/updates/updates';
import { offerWelcome } from './features/welcome/offer';
import { startClock } from './features/widgets/Clock';
import { openSettings } from './ui/surfaces';
import { installTheme } from './ui/theme';

installTheme('page');
// The long arrival belongs to the first tab of a browser session. Later tabs get a short one.
const root = document.documentElement;
root.dataset.arrive =
  sessionStorage.length || localStorage.getItem('lt.day') === new Date().toDateString() ? 'brief' : 'full';
localStorage.setItem('lt.day', new Date().toDateString());

startClock();
render(<App />, document.getElementById('app') as HTMLElement);
performance.mark('lucid:rendered');
if (location.hash === '#settings') openSettings();
addEventListener('pageshow', (e) => {
  if (e.persisted) delete root.dataset.leaving;
});
setTimeout(() => delete root.dataset.arrive, 2400);

announceLeaving(() => settings.peek().autoApply);
void hydrate().then(offerWelcome);
void unmask();
requestIdleCallback(
  () => {
    countTab();
    void refresh();
    void connectFolder();
    void checkDisk();
    warm();
  },
  { timeout: 1500 },
);
