// Profile view — account identity, synced progress summary, password reset and deletion.
// Accounts are optional: a signed-out visitor gets a clear sign-in prompt, never a blank page.
import { authReady, getUser, signOut, requestPasswordReset } from '../lib/auth.js?v=20261130-sim-v23';
import { overallProgress, moduleProgress } from '../lib/progress.js';
import { MODULES } from '../data/modules.js';
import { openAuth } from '../components/authDialog.js?v=20261130-sim-v23';

export async function renderProfile(outlet) {
  const shell = (inner) => {
    outlet.innerHTML = `<section class="section"><div class="container"><div class="profile-card">${inner}</div></div></section>`;
    return outlet.querySelector('.profile-card');
  };
  shell('<h1>Your profile</h1><p class="auth-msg" role="status" aria-live="polite">Checking your session…</p>');
  await authReady;
  if (location.hash.split('?')[0] !== '#/profile') return;

  const user = getUser();
  if (!user) {
    const signedOut = shell(`
      <h1>Sign in to see your profile</h1>
      <p>Your profile shows the account email and the progress synced from this device.</p>
      <p class="auth-msg" role="status" aria-live="polite">You are currently browsing without an account.</p>
      <div class="profile-actions">
        <button type="button" class="btn btn-primary" data-act="signin">Sign in</button>
        <button type="button" class="btn btn-ghost" data-act="signup">Sign up</button>
        <a class="btn btn-ghost" href="#/">Continue without an account</a>
      </div>`);
    signedOut.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => openAuth(b.dataset.act)));
    return signedOut;
  }

  const overall = overallProgress();
  const rows = MODULES.filter((m) => m.status === 'ready').map((m) => {
    const p = moduleProgress(m);
    return `<li><span class="profile-mod">${m.title}</span><span class="profile-count">${p.done} / ${p.total}</span><span class="profile-bar"><i style="width:${p.pct}%"></i></span></li>`;
  }).join('');

  const card = shell(`
    <h1>Profile</h1>
    <p class="profile-email">Signed in as <strong class="who"></strong></p>
    <h2>Synced progress</h2>
    <p class="profile-total">${overall.done} of ${overall.total} activities complete · ${overall.pct}%</p>
    <ul class="profile-modules">${rows}</ul>
    <p class="auth-msg" role="status" aria-live="polite"></p>
    <div class="profile-actions">
      <button type="button" class="btn btn-ghost" data-act="reset">Reset password</button>
      <a class="btn btn-ghost" href="#/confirm-delete">Delete account</a>
      <button type="button" class="btn btn-ghost" data-act="signout">Log out</button>
    </div>`);
  card.querySelector('.who').textContent = user.email || 'your account';
  const msg = card.querySelector('.auth-msg');
  card.querySelector('[data-act="reset"]').addEventListener('click', async (e) => {
    e.target.disabled = true; msg.dataset.bad = ''; msg.textContent = 'Sending reset link…';
    try {
      await requestPasswordReset(user.email);
      msg.textContent = 'Check your email for a password reset link. Open it in this same browser.';
    } catch (err) {
      msg.textContent = err.message; msg.dataset.bad = '1';
    } finally { e.target.disabled = false; }
  });
  card.querySelector('[data-act="signout"]').addEventListener('click', async () => {
    await signOut();
    location.hash = '#/';
  });
  return card;
}
