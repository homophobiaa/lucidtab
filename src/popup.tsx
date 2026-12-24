import './styles/index.css';
import { render } from 'preact';
import { hydrate } from './core/state';
import { Palette } from './features/palette/Palette';
import { installTheme } from './ui/theme';

installTheme('popup');
const nothing = () => {};
render(
  <Palette
    bare
    onClose={() => window.close()}
    actions={{
      newtab: false,
      openSettings: nothing,
      addShortcut: nothing,
      showWelcome: () => {},
      nextBackground: nothing,
    }}
  />,
  document.getElementById('app') as HTMLElement,
);
void hydrate();
