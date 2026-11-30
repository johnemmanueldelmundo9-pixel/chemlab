// Header account area: Sign in / Sign up when logged out, an avatar menu when logged in.
import { onAuthChange, signOut } from '../lib/auth.js?v=20261130-sim-v23';
import { openAuth } from './authDialog.js?v=20261130-sim-v23';
import { openDeleteDialog } from './deleteDialog.js';

export function mountAccount(slot) {
  const root = document.createElement('div');
  root.className = 'acct';
  slot.prepend(root);

  function renderOut() {
    root.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" data-act="signin">Sign in</button>
      <button type="button" class="btn btn-ghost btn-sm acct-signup" data-act="signup">Sign up</button>`;
  }
  function renderIn(user) {
    root.innerHTML = `
      <a class="acct-pill" href="#/profile" title="Open profile" aria-label="Open profile"></a>
      <button type="button" class="acct-btn" aria-haspopup="menu" aria-controls="acct-menu" aria-expanded="false" aria-label="Account menu"></button>
      <div class="acct-menu" id="acct-menu" role="menu" hidden>
        <div class="acct-email"></div>
        <button type="button" role="menuitem" data-act="profile">Profile</button>
        <button type="button" role="menuitem" data-act="signout">Log out</button>
        <button type="button" role="menuitem" data-act="delete" class="acct-danger">Delete account</button>
      </div>`;
    const label = user.email || 'Profile';
    root.querySelector('.acct-btn').textContent = label[0].toUpperCase();
    root.querySelector('.acct-pill').textContent = label;
    root.querySelector('.acct-email').textContent = user.email || '';
  }

  const toggleMenu = (open) => {
    const menu = root.querySelector('.acct-menu');
    const btn = root.querySelector('.acct-btn');
    if (!menu) return;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  };

  root.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'signin' || act === 'signup') openAuth(act);
    else if (act === 'profile') { toggleMenu(false); location.hash = '#/profile'; }
    else if (act === 'signout') { toggleMenu(false); await signOut(); }
    else if (act === 'delete') { toggleMenu(false); openDeleteDialog(); }
    else if (e.target.closest('.acct-btn')) toggleMenu(root.querySelector('.acct-menu').hidden);
  });
  addEventListener('click', (e) => { if (!root.contains(e.target)) toggleMenu(false); });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const menu = root.querySelector('.acct-menu');
    if (!menu || menu.hidden) return;
    const inside = menu.contains(document.activeElement);
    toggleMenu(false);
    if (inside) root.querySelector('.acct-btn')?.focus();
  });
  root.addEventListener('keydown', (e) => {
    const menu = root.querySelector('.acct-menu');
    const btn = root.querySelector('.acct-btn');
    if (!menu || !btn) return;
    const items = [...menu.querySelectorAll('[role=menuitem]')];
    if (!items.length) return;
    if (e.key === 'ArrowDown' && document.activeElement === btn) { e.preventDefault(); toggleMenu(true); items[0].focus(); }
    else if (e.key === 'ArrowUp' && document.activeElement === btn) { e.preventDefault(); toggleMenu(true); items[items.length - 1].focus(); }
    else if (menu.contains(document.activeElement) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next].focus();
    }
  });
  addEventListener('chemlab:open-auth', (e) => openAuth(e.detail?.mode || 'signup'));

  onAuthChange((user) => (user ? renderIn(user) : renderOut()));
}
