// Optional accounts. Everything here is a no-op until Supabase is configured.
// Progress stays in localStorage; when signed in it is also synced to the `progress` table.
import { getClient, isConfigured } from './supabase.js';
import { getAll, setAll, resetProgress } from './progress.js';

export { isConfigured };

let user = null;
const listeners = new Set();
let markReady;
// Resolves once the first session check is finished (or immediately when accounts are off).
export const authReady = new Promise((r) => { markReady = r; });

export const getUser = () => user;
export function onAuthChange(fn) { listeners.add(fn); fn(user); return () => listeners.delete(fn); }
const emit = () => listeners.forEach((fn) => fn(user));

/* ---------- friendly errors ---------- */
function friendly(err) {
  const m = String(err?.message || '').toLowerCase();
  if (m.includes('invalid login') || m.includes('invalid credentials')) return 'Wrong email or password.';
  if (m.includes('confirm') || m.includes('not confirmed') || m.includes('unconfirmed')) return 'Check your email to confirm your account, then sign in.';
  if (m.includes('already registered') || m.includes('user already')) return 'That email already has an account. Try signing in.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Wait a minute and try again.';
  if (m.includes('different from the old')) return 'Your new password must be different from the old one.';
  if (m.includes('at least 6') || m.includes('less than 6')) return 'Password must be at least 6 characters.';
  if (m.includes('weak password') || m.includes('password')) return 'Choose a stronger password (at least 8 characters, a number and a symbol).';
  if (m.includes('fetch') || m.includes('network') || m.includes('failed to fetch')) return 'Could not reach the server. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}
async function client() {
  const sb = await getClient();
  if (!sb) throw new Error('Accounts are not available right now.');
  return sb;
}

/* ---------- session ---------- */
export async function initAuth() {
  const sb = await getClient();
  if (!sb) { markReady(); return; }
  // Subscribe BEFORE reading the session so the PASSWORD_RECOVERY event is never missed.
  // Don't call Supabase inside this callback (can deadlock); defer instead.
  sb.auth.onAuthStateChange((event, session) => {
    const next = session?.user ?? null;
    if (event === 'PASSWORD_RECOVERY') {
      setTimeout(() => dispatchEvent(new CustomEvent('chemlab:open-auth', { detail: { mode: 'reset' } })), 0);
    }
    if ((next?.id ?? null) !== (user?.id ?? null)) setTimeout(() => setUser(next), 0);
  });
  try {
    const { data } = await sb.auth.getSession();
    await setUser(data.session?.user ?? null);
  } catch {
    user = null;
    emit();
  }
  markReady();
}

async function setUser(next) {
  user = next;
  emit();
  if (user) await syncDown();
}

export async function signUp(email, password) {
  try {
    const sb = await client();
    const { data, error } = await sb.auth.signUp({
      email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw error;
    return { needsConfirm: !data.session };
  } catch (err) { throw new Error(friendly(err)); }
}

export async function signIn(email, password) {
  try {
    const sb = await client();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  } catch (err) { throw new Error(friendly(err)); }
}

export async function requestPasswordReset(email) {
  try {
    const sb = await client();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
    if (error) throw error;
  } catch (err) { throw new Error(friendly(err)); }
}

export async function updatePassword(password) {
  try {
    const sb = await client();
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
  } catch (err) { throw new Error(friendly(err)); }
}

// Account deletion: step 1 emails a confirmation link; step 2 (on the confirm page) deletes the account.
export async function requestDeleteLink() {
  try {
    const sb = await client();
    if (!user?.email) throw new Error('Please sign in first.');
    const { error } = await sb.auth.signInWithOtp({
      email: user.email,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + window.location.pathname + '?confirm=delete' },
    });
    if (error) throw error;
  } catch (err) { throw new Error(friendly(err)); }
}

export async function deleteAccount() {
  const sb = await client();
  const { data, error } = await sb.functions.invoke('delete-account');
  if (error || data?.error) {
    let msg = 'Could not delete the account. Please try again.';
    try { const body = await error?.context?.json?.(); if (body?.error) msg = body.error; } catch { /* keep default */ }
    if (data?.error) msg = data.error;
    throw new Error(msg);
  }
  resetProgress();
  await sb.auth.signOut({ scope: 'local' });
  user = null;
  emit();
  dispatchEvent(new CustomEvent('chemlab:progress-synced'));
}

export async function signOut() {
  const sb = await getClient();
  if (sb) { try { await sb.auth.signOut(); } catch { /* still clear this device below */ } }
  // Clear this device so the next person to sign in here doesn't inherit these results.
  resetProgress();
  user = null;
  emit();
  dispatchEvent(new CustomEvent('chemlab:progress-synced'));
}

/* ---------- progress sync ---------- */
export function mergeProgress(a, b) {
  const out = {};
  for (const src of [a, b]) {
    for (const [mod, items] of Object.entries(src || {})) {
      out[mod] = [...new Set([...(out[mod] || []), ...(Array.isArray(items) ? items : [])])];
    }
  }
  return out;
}

async function syncDown() {
  const sb = await getClient();
  if (!sb || !user) return;
  const { data, error } = await sb.from('progress').select('module_id, items');
  if (error) return;
  const remote = {};
  for (const row of data || []) remote[row.module_id] = row.items || [];
  setAll(mergeProgress(getAll(), remote));
  await push();
}

async function push() {
  const sb = await getClient();
  if (!sb || !user) return;
  const rows = Object.entries(getAll())
    .filter(([, items]) => items.length)
    .map(([module_id, items]) => ({ user_id: user.id, module_id, items, updated_at: new Date().toISOString() }));
  if (rows.length) await sb.from('progress').upsert(rows, { onConflict: 'user_id,module_id' });
}

let timer = null;
addEventListener('chemlab:progress', () => {
  if (!user) return;
  clearTimeout(timer);
  timer = setTimeout(push, 800);
});

export async function clearRemoteProgress() {
  const sb = await getClient();
  if (sb && user) await sb.from('progress').delete().eq('user_id', user.id);
}
