const {assert, wait, randomUUID, identity, request, ok, emailCode, register, login, rpc} = require('./local-service.cjs');
async function run() {
  const a = await register(), b = await register(), c = await register();
  const bad = await login(a.username, identity().password);
  const missing = await login(identity().username, identity().password);
  assert.equal(bad.status, 401); assert.equal(missing.status, bad.status);
  assert.deepEqual(bad.data, missing.data);
  const session = ok(await login(a.username, a.password),'username login');
  assert.deepEqual(Object.keys(session).sort(), ['access_token','refresh_token']);
  const user = ok(await request('/auth/v1/user',{token:session.access_token}),'authenticated identity');
  assert.equal(user.id, a.id);
  await wait(1100);
  ok(await request('/auth/v1/recover', {body:{email:a.email}}),'request recovery');
  const reset = ok(await request('/auth/v1/verify',{body:{type:'recovery',email:a.email,token:await emailCode(a.email,a.code)}}),'verify recovery');
  const changed = identity().password;
  ok(await request('/auth/v1/user',{method:'PUT',token:reset.access_token,body:{password:changed}}),'change password');
  assert.equal((await login(a.username,a.password)).status,401);
  a.token = ok(await login(a.username,changed),'recovered login').access_token;
  console.log('PASS: confirmed profiles, username login, invalid credentials and email-code password recovery.');

  const snapshot = async p => ok(await rpc('snapshot',p),'snapshot');
  const film = 'wild-at-heart-1990';
  const edit = (value,base) => ({film_id:film,watched:value,base,operation_id:randomUUID()});
  const apply = (p, ...changes) => rpc('apply',p,{p_changes:changes});
  const first = edit(true,0);
  ok(await apply(a,first),'watch');
  assert.equal((await snapshot(b)).watches.length,0);
  assert.equal((await snapshot(a)).profile.username,a.username);
  const pair = (p, action, code) => rpc('pair',p,{p_action:action,p_code:code || null});
  ok(await pair(a,'create'),'create pair');
  const code = (await snapshot(a)).pair.invite_code;
  const joined = await Promise.all([pair(b,'join',code),pair(c,'join',code)]);
  assert.equal(joined.filter(r=>r.ok).length,1);
  const [partner, outsider] = joined[0].ok ? [b,c] : [c,b];
  assert.ok(!(await pair(outsider,'join',code)).ok);
  assert.equal((await snapshot(a)).pair.invite_code,null);
  assert.equal((await snapshot(partner)).partner.user_id,a.id);
  assert.equal((await snapshot(partner)).watches[0].watched,true);
  assert.equal((await snapshot(outsider)).partner,null);
  for (const table of ['duo_pairs','duo_watches','duo_profiles']) {
    const anonymous = await request('/rest/v1/'+table);
    assert.ok(!anonymous.ok || anonymous.data.length === 0);
    const rows = ok(await request('/rest/v1/'+table,{token:outsider.token}),'RLS read');
    assert.equal(rows.length,table === 'duo_profiles' ? 1 : 0);
  }
  for (const token of [null, a.token]) {
    assert.ok(!(await request('/rest/v1/rpc/duo_login_email',{token,body:{p_username:partner.username}})).ok);
  }
  assert.ok(!(await rpc('apply',partner,{p_owner:a.id,p_changes:[edit(false,1)]})).ok);
  assert.ok(!(await request('/rest/v1/duo_watches',{token:partner.token,body:{...first,user_id:a.id,revision:1}})).ok);
  assert.ok(!(await request('/rest/v1/duo_profiles?user_id=eq.'+a.id,{method:'PATCH',token:partner.token,body:{display_name:'other'}})).ok);
  assert.ok(!(await apply(a,{...first,film_id:'unknown-film'})).ok);
  const removal = edit(false,1);
  ok(await apply(a,removal),'unwatch');
  ok(await apply(a,removal),'repeat after lost acknowledgement');
  ok(await apply(a,first),'stale offline replay');
  const tombstone = (await snapshot(partner)).watches[0];
  assert.equal(tombstone.revision,2); assert.equal(tombstone.watched,false);
  ok(await apply(partner,edit(true,0)),'independent watch');
  ok(await pair(partner,'leave'),'leave pair');
  assert.equal((await snapshot(a)).partner,null);
  assert.equal((await snapshot(partner)).watches.length,1);
  assert.equal((await snapshot(partner)).watches[0].user_id,partner.id);
  console.log('PASS: concurrent single-use invites, RLS visibility and write ownership, idempotent retry, stale changes and unpairing.');
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
