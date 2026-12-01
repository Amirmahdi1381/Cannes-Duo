'use strict';
const account = {client:null, owner:null, key:null, doc:null, epoch:0, sync:null, status:'', busy:false};
function publicConfig(raw) {
  const url = String(raw?.supabaseUrl || '').trim().replace(/\/$/, '');
  const key = String(raw?.supabaseAnonKey || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  return {supabaseUrl:url, supabaseAnonKey:key};
}
function activeConfig() {
  return publicConfig(window.CANNES_CONFIG) || publicConfig(read('publicProject', null));
}
function partnerInfo() {
  return account.owner ? account.doc?.snapshot?.partner : state.friendSnapshot && {display_name:state.friendSnapshot.name};
}
function accountView() {
  const doc = account.doc;
  const config = activeConfig();
  $('projectSetup').hidden = !!config;
  $('changeProject').hidden = !config || !!account.owner || !!publicConfig(window.CANNES_CONFIG);
  $('personalRecovery').hidden = !!account.owner;
  $('authPanel').hidden = !config || !!account.owner;
  $('accountPanel').hidden = !account.owner;
  $('authSubmit').disabled = account.busy;
  const profile = doc?.snapshot?.profile;
  const pair = doc?.snapshot?.pair;
  $('profileName').textContent = profile ? profile.display_name + ' · ' + profile.username : '';
  $('pairActions').hidden = !!pair;
  $('roomPanel').hidden = !pair;
  $('roomCode').textContent = pair?.invite_code || '';
  $('invitePanel').hidden = !pair?.invite_code;
  $('partnerName').textContent = doc?.snapshot?.partner?.display_name || '';
  $('migrateBtn').hidden = !doc || doc.imported || !state.localWatched.size;
  $('migrateBtn').textContent = 'کپی تیک‌های شخصی این گوشی (' + fmt(state.localWatched.size) + ')';
  const dirty = doc && (Object.keys(doc.pending).length || Object.keys(doc.flight?.changes || {}).length);
  $('syncStatus').textContent = [
    account.status, dirty ? 'تغییرات روی گوشی ذخیره شده و در انتظار ارسال است.' : '',
    doc?.conflict ? 'تغییر هم‌زمان در دستگاه دیگر ثبت شده؛ وضعیت نهایی رو بررسی کن.' : ''
  ].filter(Boolean).join(' ');
  $('dismissConflict').hidden = !doc?.conflict;
}
function cloudMessage(text) { $('cloudMessage').textContent = text; }
function refreshAccount() { accountView(); render(); }
async function selectOwner(id) {
  if (account.owner === id && (account.doc || !id)) return;
  const epoch = ++account.epoch;
  account.owner = id;
  account.key = id ? activeConfig().supabaseUrl + '/' + id : null;
  account.doc = null;
  account.sync = null;
  account.status = '';
  $('myStatusCode').value = '';
  $('joinCode').value = '';
  refreshAccount();
  if (!id) return;
  try {
    const doc = await DuoSync.transaction(account.key);
    if (account.epoch !== epoch) return;
    account.doc = doc;
    refreshAccount();
    pollAccount();
  } catch { if (account.epoch === epoch) cloudMessage('باز کردن داده‌های حساب روی گوشی ممکن نشد.'); }
}
async function editAccount(change) {
  const epoch = account.epoch;
  if (!account.doc) return;
  try {
    const doc = await DuoSync.transaction(account.key, change);
    if (epoch !== account.epoch) return;
    account.doc = doc;
    refreshAccount();
    pollAccount();
  } catch { toast('ذخیره روی گوشی انجام نشد؛ فضای خالی دستگاه رو بررسی کن.'); }
}
async function rpc(name, args) {
  const {data, error} = await account.client.rpc(name, args).abortSignal(AbortSignal.timeout(20000));
  if (error) throw error;
  return data;
}
async function synchronize() {
  if (!account.doc || !account.client || account.sync) return;
  if (!navigator.onLine) { account.status = 'آفلاین'; accountView(); return; }
  const task = {}, epoch = account.epoch, owner = account.owner, key = account.key;
  account.sync = task;
  try {
    do {
      const doc = await DuoSync.transaction(key, DuoSync.begin);
      if (epoch !== account.epoch) return;
      const changes = Object.values(doc.flight.changes);
      if (changes.length) await rpc('duo_apply', {p_owner:owner, p_changes:changes});
      const snapshot = await rpc('duo_snapshot', {p_owner:owner});
      const updated = await DuoSync.transaction(key, d => DuoSync.finish(d, doc.flight, snapshot, owner));
      if (epoch !== account.epoch) return;
      const changed = JSON.stringify(account.doc.snapshot) !== JSON.stringify(updated.snapshot) ||
        JSON.stringify(account.doc.pending) !== JSON.stringify(updated.pending) || account.doc.lastWatched !== updated.lastWatched ||
        account.doc.conflict !== updated.conflict;
      account.doc = updated;
      account.status = 'همگام با سرور';
      if (changed) refreshAccount(); else accountView();
    } while (Object.keys(account.doc.pending).length);
  } catch {
    if (epoch === account.epoch) { account.status = 'اتصال برقرار نشد؛ دوباره تلاش می‌کنیم.'; accountView(); }
  } finally { if (account.sync === task) account.sync = null; }
}
function authFields() {
  const mode = $('authMode').value;
  const fields = {username:['login','signup'], name:['signup'], email:['signup','confirm','recover','reset'],
    password:['login','signup','reset'], otp:['confirm','reset']};
  for (const [field,modes] of Object.entries(fields)) {
    const input = $(field + 'Input');
    input.parentElement.hidden = !modes.includes(mode);
    input.required = modes.includes(mode);
    input.disabled = !modes.includes(mode);
  }
  $('passwordInput').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('passwordInput').minLength = mode === 'login' ? 1 : 10;
  $('authSubmit').textContent = $('authMode').selectedOptions[0].textContent;
}
function check(result) { if (result.error) throw result.error; return result.data; }
async function authenticate(event) {
  event.preventDefault();
  if (account.busy || !account.client) return;
  const mode = $('authMode').value;
  const username = $('usernameInput').value.trim().toLowerCase();
  const email = $('emailInput').value.trim(), password = $('passwordInput').value;
  const token = $('otpInput').value.trim(), display_name = $('nameInput').value.trim();
  const client = account.client;
  account.busy = true;
  $('authSubmit').disabled = true;
  cloudMessage('در حال ارتباط با سرور…');
  try {
    if (mode === 'login') {
      const tokens = check(await client.functions.invoke('username-login', {body:{username,password}}));
      check(await client.auth.setSession(tokens));
    } else if (mode === 'signup') {
      const data = check(await client.auth.signUp({email, password, options:{data:{username,display_name}}}));
      if (!data.session) { $('authMode').value = 'confirm'; authFields(); }
    } else if (mode === 'confirm') {
      check(await client.auth.verifyOtp({email, token, type:'signup'}));
    } else if (mode === 'recover') {
      check(await client.auth.resetPasswordForEmail(email));
      $('authMode').value = 'reset'; authFields();
    } else if (mode === 'reset') {
      // A recovery session is used only to set the new password.
      const cfg = activeConfig();
      const recovery = supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey,
        {auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'duo-recovery'}});
      check(await recovery.auth.verifyOtp({email, token, type:'recovery'}));
      const user = check(await recovery.auth.updateUser({password})).user;
      await recovery.auth.signOut({scope:'local'});
      $('usernameInput').value = user.user_metadata.username;
      $('authMode').value = 'login'; authFields();
    }
    cloudMessage(mode === 'signup' || mode === 'recover' ? 'ایمیل خودت رو برای دریافت کد بررسی کن.' :
      mode === 'reset' ? 'رمز تازه ذخیره شد؛ با نام کاربری نمایش‌داده‌شده وارد شو.' : 'وارد حساب شدی.');
  } catch {
    cloudMessage(mode === 'login' ? 'ورود انجام نشد؛ نام کاربری، رمز و اتصال اینترنت رو بررسی کن.' :
      'درخواست انجام نشد؛ اطلاعات، کد ایمیل و اتصال اینترنت رو بررسی کن.');
  } finally {
    $('passwordInput').value = ''; $('otpInput').value = '';
    account.busy = false; accountView();
  }
}
async function pairAction(action) {
  if (!account.doc || account.busy) return;
  if (action === 'leave' && !confirm('اتصال دو نفر قطع بشه؟ فهرست شخصی هر دو حفظ می‌شه.')) return;
  const epoch = account.epoch;
  account.busy = true;
  try {
    await rpc('duo_pair', {p_owner:account.owner, p_action:action, p_code:action === 'join' ? $('joinCode').value.trim() : null});
    if (epoch !== account.epoch) return;
    cloudMessage('تغییر باشگاه ثبت شد.');
    // A poll may have captured the previous membership. Refresh after it settles.
    await account.currentPoll;
    await pollAccount();
  } catch { if (epoch === account.epoch) cloudMessage('تغییر باشگاه انجام نشد؛ اتصال و کد دعوت رو بررسی کن.'); }
  finally { account.busy = false; accountView(); }
}
function pollAccount() {
  if (account.sync) return account.currentPoll;
  account.currentPoll = synchronize();
  return account.currentPoll;
}
function initCloud() {
  const cfg = activeConfig();
  if (cfg) {
    const storageKey = 'cannes-duo-auth-' + new URL(cfg.supabaseUrl).hostname;
    // The SDK may need the network to refresh an expired token at startup.
    // Its last persisted user selects the offline cache, never database access.
    let cached;
    try { cached = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    account.client = supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey,
      {auth:{storageKey, persistSession:true, detectSessionInUrl:false, autoRefreshToken:true}});
    if (cached?.user?.id) selectOwner(cached.user.id);
    account.client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || session?.user?.id) {
        // Leave the SDK auth callback before making authenticated requests.
        setTimeout(() => selectOwner(session?.user?.id || null), 0);
      }
    });
    window.addEventListener('online', pollAccount);
    window.addEventListener('offline', () => { account.status = 'آفلاین'; accountView(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pollAccount(); });
    setInterval(() => { if (!document.hidden) pollAccount(); }, 12000);
  }
  $('projectForm').onsubmit = e => {
    e.preventDefault();
    const config = publicConfig({supabaseUrl:$('projectUrl').value, supabaseAnonKey:$('projectKey').value});
    if (!config) return cloudMessage('نشانی پروژه و کلید عمومی معتبر رو وارد کن.');
    store('publicProject', config); location.reload();
  };
  $('changeProject').onclick = () => {
    localStorage.removeItem(APP_KEY + 'publicProject');
    location.reload();
  };
  $('authForm').onsubmit = authenticate;
  $('authMode').onchange = () => { $('passwordInput').value = ''; $('otpInput').value = ''; cloudMessage(''); authFields(); };
  $('signOutBtn').onclick = async () => {
    try {
      check(await account.client.auth.signOut({scope:'local'}));
      await selectOwner(null); $('authForm').reset(); $('authMode').value = 'login'; authFields(); cloudMessage('از حساب خارج شدی.');
    } catch { cloudMessage('خروج کامل نشد؛ اتصال رو بررسی کن.'); }
  };
  $('createRoomBtn').onclick = () => pairAction('create');
  $('joinConfirmBtn').onclick = () => pairAction('join');
  $('leaveRoomBtn').onclick = () => pairAction('leave');
  $('copyInviteBtn').onclick = async () => {
    try { await navigator.clipboard.writeText($('roomCode').textContent); toast('کد دعوت کپی شد'); }
    catch { toast('کد دعوت رو انتخاب و کپی کن.'); }
  };
  $('migrateBtn').onclick = () => {
    if (confirm('تیک‌های شخصی این گوشی به همین حساب کپی بشن؟ نسخهٔ محلی حفظ می‌شه.'))
      editAccount(d => DuoSync.copyLocal(d, MOVIES.filter(m => localSeen(m.id)).map(m => m.id), state.lastWatched));
  };
  $('dismissConflict').onclick = () => editAccount(d => { d.conflict = false; });
  authFields(); accountView();
}
