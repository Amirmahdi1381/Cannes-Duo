const {chromium} = require('playwright-core');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const {assert, identity, emailCode, register, url, key} = require('./local-service.cjs');
const project = 'https://cannes-test.supabase.co';
let home;
function serveApp() {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer((req,res) => {
    const name = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
    if (!/^(?:[a-z-]+\.(?:js|html|css|webmanifest)|icons\/[\w.-]+|vendor\/supabase-[\d.]+\.js)$/.test(name) ||
        !fs.existsSync(path.join(root,name))) { res.writeHead(404).end(); return; }
    const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.webmanifest':'application/manifest+json'};
    res.setHeader('content-type',types[path.extname(name)] || 'application/octet-stream');
    fs.createReadStream(path.join(root,name)).pipe(res);
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=> {
    home = 'http://127.0.0.1:'+server.address().port+'/';
    resolve(server);
  }));
}
const close = page => page.locator('#settingsDialog button[value=cancel]').click();
const settings = page => page.locator('#settingsButton').click();

async function device(browser) {
  const context = await browser.newContext({viewport:{width:412,height:850}});
  const device = {context, offline:false};
  await context.route(project+'/**', async route => {
    if (device.offline) return route.abort('internetdisconnected');
    const req = route.request();
    const response = await fetch(req.url().replace(project,url), {
      method:req.method(), headers:req.headers(), body:req.postDataBuffer() || undefined
    });
    const headers = Object.fromEntries(response.headers);
    delete headers['content-encoding']; delete headers['content-length'];
    headers['access-control-allow-origin'] = '*';
    await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
  });
  await context.route('https://fonts.**/**', route => route.abort());
  const page = await context.newPage();
  device.page = page;
  page.setDefaultTimeout(25000);
  await page.goto(home);
  return device;
}
async function configure(page) {
  await settings(page);
  await page.fill('#projectUrl', project); await page.fill('#projectKey', key);
  await page.click('#projectForm button');
  await page.waitForFunction(() => account.client !== null);
  await settings(page);
}
async function signIn(page, who) {
  await page.selectOption('#authMode','login');
  await page.fill('#usernameInput',who.username); await page.fill('#passwordInput',who.password);
  await page.click('#authSubmit');
  await page.waitForFunction(() => !!account.doc?.snapshot?.profile);
}
async function run(browser) {
  const a = await device(browser), b = await device(browser);
  const pa = a.page, pb = b.page;
  const person = identity(), friend = await register();
  await pa.click('#journeyWatched');
  const first = await pa.locator('#journeyUndo').getAttribute('data-undo');
  await pa.click('#journeyUndo');
  assert.equal(await pa.locator('#watchedTabCount').textContent(),'۰');
  await pa.click('#journeyWatched');
  await pa.click('#tabCalendar');
  await pa.selectOption('#scheduleInterval','7');
  await configure(pa);
  await pa.selectOption('#authMode','signup');
  await pa.fill('#usernameInput',person.username.toUpperCase()); await pa.fill('#nameInput','تماشاگر');
  await pa.fill('#emailInput',person.email); await pa.fill('#passwordInput',person.password);
  await pa.click('#authSubmit'); await pa.waitForFunction(() => document.querySelector('#authMode').value === 'confirm');
  await pa.fill('#otpInput',await emailCode(person.email));
  await pa.click('#authSubmit');
  await pa.waitForFunction(() => !!account.doc?.snapshot?.profile);
  assert.equal(await pa.locator('#watchedTabCount').textContent(),'۰');
  pa.once('dialog', d=>d.accept());
  await pa.click('#migrateBtn'); await pa.waitForFunction(() => account.doc?.snapshot?.watches.length === 1);
  await pa.click('#createRoomBtn');
  await pa.waitForFunction(() => !!account.doc?.snapshot?.pair?.invite_code);
  const code = await pa.locator('#roomCode').textContent();
  await configure(pb); await signIn(pb,friend);
  await pb.fill('#joinCode',code); await pb.click('#joinConfirmBtn');
  await pb.waitForFunction(() => !!account.doc?.snapshot?.partner);
  await close(pb);
  await pb.click('#journeyWatched');
  await pa.waitForFunction(() => account.doc?.snapshot?.watches.length === 2);
  await close(pa); await pa.click('#tabJourney');
  assert.match(await pa.locator('#partnerProgress').textContent(),/هر دو دیدیم · ۱ از ۱۹۵/);
  console.log('PASS: Persian signup, login, explicit local import, pairing and shared journey in two browser profiles.');

  await pa.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  a.offline = true; await a.context.setOffline(true);
  await pa.reload(); await pa.waitForFunction(() => !!account.doc?.snapshot);
  await pa.click('#journeyUndo');
  await pa.waitForFunction(() => document.querySelector('#watchedTabCount').textContent === '۰');
  await pa.reload(); await pa.waitForFunction(() => !!account.doc?.snapshot);
  assert.equal(await pa.locator('#watchedTabCount').textContent(),'۰');
  await pa.click('#tabCalendar'); assert.equal(await pa.inputValue('#scheduleInterval'),'7');
  a.offline = false; await a.context.setOffline(false);
  await pb.waitForFunction(id => !watching(MOVIES.find(m=>m.id===id)).friend,first);
  await pb.click('#tabWatched');
  assert.equal(await pb.locator('#watchedSummary').textContent(),'۱');
  await settings(pa); await pa.click('#signOutBtn');
  await pa.waitForFunction(() => !account.owner);
  assert.equal(await pa.locator('#watchedTabCount').textContent(),'۱');
  assert.deepEqual(await pa.evaluate(() => JSON.parse(localStorage.getItem('cannes-duo-localWatched'))),[first]);
  await signIn(pa,friend);
  assert.equal(await pa.locator('#watchedTabCount').textContent(),'۱');
  assert.equal(await pa.evaluate(() => account.doc.snapshot.profile.username),friend.username);
  await close(pa);
  await pa.click('#tabLibrary');
  assert.equal(await pa.locator('#movieGrid [data-film="'+first+'"] [data-toggle]').getAttribute('aria-pressed'),'true');
  console.log('PASS: offline undo, cold reload, reconnect, partner refresh, calendar, watched list and account switching.');
}
(async () => {
  const server = await serveApp();
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try { await run(browser); } finally { await browser.close(); server.close(); }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
