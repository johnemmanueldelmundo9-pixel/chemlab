// Tiny hash router: works on any static host (Vercel, GitHub Pages, XAMPP) with no server config.
import { renderHome } from './pages/home.js?v=20261129-sim-v22';
import { renderModule, renderNotFound } from './pages/module.js?v=20261129-sim-v22';
import { renderConfirmDelete } from './pages/confirmDelete.js?v=20261129-sim-v22';
import { renderProfile } from './pages/profile.js?v=20261129-sim-v22';
import { renderPeriodic } from './pages/periodic.js?v=20261129-sim-v22';
import { renderLegal } from './pages/legal.js?v=20261129-sim-v22';

const HOME_SECTIONS = ['modules', 'how-it-works', 'ai-tutor'];
const LEGAL_PAGES = ['privacy', 'terms', 'cookies', 'accessibility', 'credits', 'contact'];

export function startRouter(outlet) {
  function route() {
    const path = location.hash.replace(/^#\/?/, '');
    const [head, rawArg] = path.split('/');
    const [arg, query = ''] = (rawArg || '').split('?');
    const item = new URLSearchParams(query).get('item');

    if (path === '' || HOME_SECTIONS.includes(head)) {
      renderHome(outlet);
      if (head) document.getElementById(head)?.scrollIntoView();
      else scrollTo(0, 0);
    } else if (head === 'periodic-table') {
      if (renderPeriodic(outlet, arg)) scrollTo(0, 0); // true only when the page was freshly built
    } else if (LEGAL_PAGES.includes(head)) {
      renderLegal(outlet, head);
      scrollTo(0, 0);
    } else if (head === 'confirm-delete') {
      renderConfirmDelete(outlet);
      scrollTo(0, 0);
    } else if (head === 'profile') {
      renderProfile(outlet);
      scrollTo(0, 0);
    } else if (head === 'quiz' && arg) {
      renderModule(outlet, arg, 'quiz');
    } else if (head === 'module' && arg) {
      renderModule(outlet, arg, item);
      scrollTo(0, 0);
    } else {
      renderNotFound(outlet);
    }
  }
  addEventListener('hashchange', route);
  // Re-draw progress bars after account sync or sign out (keep the scroll position).
  addEventListener('chemlab:progress-synced', () => { const y = scrollY; route(); scrollTo(0, y); });
  route();
}
