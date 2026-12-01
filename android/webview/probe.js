// Appended only to the disposable emulator fixture, after normal app startup.
(async () => {
  const marker = document.createElement('h1');
  document.body.prepend(marker);
  try {
    const key = 'instrumentation';
    const id = Jqueue()[0].id;
    if (!sessionStorage.getItem(key)) {
      await DuoSync.transaction(key, doc => DuoSync.toggle(doc, id));
      sessionStorage.setItem(key, 'reload');
      location.reload();
      return;
    }
    const saved = await DuoSync.transaction(key);
    if (!DuoSync.seen(saved, id) || !saved.pending[id]) throw Error('offline queue');
    const response = await fetch('https://api.github.com/zen', {signal:AbortSignal.timeout(20000)});
    if (!response.ok || !(await response.text()).length) throw Error('HTTPS response');
    marker.textContent = 'WEBVIEW PASS';
  } catch (error) {
    marker.textContent = 'WEBVIEW FAIL ' + error.message;
  }
})();
