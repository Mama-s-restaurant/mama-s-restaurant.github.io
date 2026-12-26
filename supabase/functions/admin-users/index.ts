// Gestione utenti dello staff (solo admin). Deploy: supabase functions deploy admin-users
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const STAFF_DOMAIN = 'staff.mamasrestaurant.eu';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return json({ error: 'not_logged_in' }, 401);
  const { data: me } = await admin.from('profiles').select('role').eq('user_id', user.id).maybeSingle();
  if (me?.role !== 'admin') return json({ error: 'forbidden' }, 403);

  const b = await req.json().catch(() => ({}));
  // chi ha accesso alla Gestione (contabilità) è protetto: un altro admin non può cambiargli la password
  // né eliminarlo, altrimenti potrebbe entrare al suo posto
  if (['password', 'delete'].includes(b.action)) {
    const { data: g, error } = await admin.from('gestione_access').select('user_id').in('user_id', [user.id, String(b.user_id)]);
    if (error) return json({ error: error.message }, 500);
    const has = (id: string) => g.some((x) => x.user_id === id);
    if (has(String(b.user_id)) && !has(user.id)) return json({ error: 'utente protetto' }, 403);
  }
  try {
    if (b.action === 'create') {
      const login = String(b.login || '').trim().toLowerCase();
      const email = login.includes('@') ? login : `${login}@${STAFF_DOMAIN}`;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'bad_login' }, 400);
      if (String(b.password || '').length < 8) return json({ error: 'password_short' }, 400);
      const role = ['admin', 'staff', 'dipendente'].includes(b.role) ? b.role : null;
      if (!role) return json({ error: 'bad_role' }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email, password: b.password, email_confirm: true });
      if (error) return json({ error: error.message }, 400);
      await admin.from('profiles').upsert({ user_id: data.user.id, display_name: b.name || login, role, email });
      return json({ ok: true });
    }
    if (b.action === 'password') {
      if (String(b.password || '').length < 8) return json({ error: 'password_short' }, 400);
      const { error } = await admin.auth.admin.updateUserById(b.user_id, { password: b.password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (b.action === 'delete') {
      if (b.user_id === user.id) return json({ error: 'cannot_delete_self' }, 400);
      const { error } = await admin.auth.admin.deleteUser(b.user_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
