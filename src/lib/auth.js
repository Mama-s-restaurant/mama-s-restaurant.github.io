import { html } from 'lit-html';
import { sb } from './api.js';

export const STAFF_DOMAIN = 'staff.mamasrestaurant.eu';
// "cucina" -> cucina@staff.mamasrestaurant.eu ; un'email vera resta com'è
export function toEmail(u) { u = (u || '').trim().toLowerCase(); return u.includes('@') ? u : `${u}@${STAFF_DOMAIN}`; }
export function shortUser(email) { return (email || '').endsWith('@' + STAFF_DOMAIN) ? email.split('@')[0] : email; }

export async function currentProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data } = await sb.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle();
  return data ? { ...data, email: session.user.email } : { role: null, email: session.user.email };
}

export function loginView(state, redraw, onDone, title) {
  const submit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.loginErr = ''; state.loginBusy = true; redraw();
    const { error } = await sb.auth.signInWithPassword({ email: toEmail(f.get('u')), password: f.get('p') });
    state.loginBusy = false;
    if (error) { state.loginErr = 'Utente o password non corretti.'; redraw(); return; }
    onDone();
  };
  return html`<div class="login"><img src="img/logo_mamas_k.png" alt="MAMA'S">
    <div class="label center" style="margin-bottom:18px;color:var(--mute)">${title}</div>
    <form class="form" @submit=${submit}>
      <label class="field"><span class="label">Utente o email</span><input name="u" autocomplete="username" autocapitalize="none" required></label>
      <label class="field"><span class="label">Password</span><input name="p" type="password" autocomplete="current-password" required></label>
      ${state.loginErr ? html`<div class="errmsg">${state.loginErr}</div>` : ''}
      <button class="btn btn-k" ?disabled=${state.loginBusy}>${state.loginBusy ? 'Accesso…' : 'Entra'}</button>
    </form></div>`;
}
export async function logout() { await sb.auth.signOut(); location.reload(); }
