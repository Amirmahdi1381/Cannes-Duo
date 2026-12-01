// Integration tests always target the disposable local Supabase CLI services.
const assert = require('node:assert/strict');
const {randomUUID, randomBytes} = require('node:crypto');
const url = 'http://127.0.0.1:54321';
const key = process.env.CANNES_TEST_PUBLIC_KEY;
if (!key?.startsWith('sb_publishable_')) throw Error('Set CANNES_TEST_PUBLIC_KEY to the local publishable key.');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function identity() {
  const username = 'test_' + randomBytes(6).toString('hex');
  return {username, email:username+'@example.test', password:randomBytes(20).toString('hex')};
}
async function request(path, {body, token, method} = {}) {
  const headers = {apikey:key, 'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(url + path, {method:method || (body ? 'POST' : 'GET'), headers, body:JSON.stringify(body)});
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  return {ok:response.ok, status:response.status, data};
}
function ok(result, label) {
  assert.ok(result.ok, label + ' returned HTTP ' + result.status);
  return result.data;
}
async function emailCode(email, previous) {
  for (let i=0; i<60; i++) {
    const res = await fetch('http://127.0.0.1:54324/api/v1/search?query='+encodeURIComponent('to:'+email));
    const {messages} = await res.json();
    for (const msg of messages || []) {
      const item = await (await fetch('http://127.0.0.1:54324/api/v1/message/'+msg.ID)).json();
      const code = item.Text?.match(/\b\d{6,10}\b/)?.[0];
      if (code && code !== previous) return code;
    }
    await wait(250);
  }
  throw Error('Timed out waiting for the local test inbox');
}
async function register(person = identity()) {
  ok(await request('/auth/v1/signup',{body:{email:person.email, password:person.password,
    data:{username:person.username, display_name:'دوست '+person.username}}}), 'signup');
  const code = await emailCode(person.email);
  const session = ok(await request('/auth/v1/verify',{body:{type:'signup',email:person.email,token:code}}),'confirm');
  return {...person,id:session.user.id,token:session.access_token,code};
}
const login = (username,password) => request('/functions/v1/username-login',{body:{username,password}});
const rpc = (fn, person, args = {}) => request('/rest/v1/rpc/duo_'+fn,
  {token:person.token,body:{p_owner:person.id,...args}});
module.exports = {assert, wait, randomUUID, url, key, identity, request, ok, emailCode, register, login, rpc};
