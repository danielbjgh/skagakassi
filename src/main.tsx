import { createRoot } from 'react-dom/client';
import type { DesktopAPI } from './lib/desktop-api';
import './globals.css';

const desktop: DesktopAPI | undefined = window.nordurDesktop;
const application = desktop ? import('./pages/DesktopFoundation') : import('./App');
application.then(({ default: Application }) => {
  createRoot(document.getElementById('root')!).render(<Application />);
});
