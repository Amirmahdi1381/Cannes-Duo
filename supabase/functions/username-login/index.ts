// The caller has no session yet. Supabase Auth verifies the password. Keep the
// email lookup and privileged key inside this function, including error paths.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json'
};
Deno.serve(async (request: Request) => {
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), {status, headers});
  if (request.method === 'OPTIONS') return new Response(null, {headers});
  if (request.method !== 'POST') return reply(405, {});
  try {
    const {username, password} = await request.json();
    if (typeof username !== 'string' || !/^[a-z0-9_]{3,24}$/.test(username) ||
        typeof password !== 'string' || !password.length || password.length > 1024) return reply(400, {});
    const url = Deno.env.get('SUPABASE_URL');
    const admin = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const key = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !admin || !key) return reply(503, {});
    const lookup = await fetch(url + '/rest/v1/rpc/duo_login_email', {
      method: 'POST', headers: {apikey: admin, Authorization: 'Bearer ' + admin, 'Content-Type': 'application/json'},
      body: JSON.stringify({p_username: username})
    });
    if (!lookup.ok) return reply(503, {});
    const email = await lookup.json();
    const login = await fetch(url + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json'},
      body: JSON.stringify({email: email || 'unregistered@invalid.invalid', password})
    });
    if (login.status === 429) return reply(429, {});
    if (login.status >= 500) return reply(503, {});
    if (!login.ok || !email) return reply(401, {});
    const {access_token, refresh_token} = await login.json();
    return reply(200, {access_token, refresh_token});
  } catch {
    return reply(400, {});
  }
});
