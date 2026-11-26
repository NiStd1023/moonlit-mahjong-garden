(() => {
  'use strict';
  let installPrompt = null;
  const installButton = document.getElementById('installBtn');
  const updateNotice = document.getElementById('updateNotice');
  const updateButton = document.getElementById('updateBtn');
  const closeButton = document.getElementById('updateClose');
  let workerRegistration = null;
  let reloading = false;
  let wasControlled = !!navigator.serviceWorker?.controller;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    if (installButton && !installed()) installButton.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    if (installButton) installButton.hidden = true;
  });
  installButton?.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    installButton.hidden = true;
    await prompt.prompt();
    await prompt.userChoice;
  });
  const showUpdate = () => { if (updateNotice) updateNotice.hidden = false; };
  updateButton?.addEventListener('click', () => {
    if (workerRegistration?.waiting) workerRegistration.waiting.postMessage({type:'SKIP_WAITING'});
  });
  closeButton?.addEventListener('click', () => { updateNotice.hidden = true; });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!wasControlled) { wasControlled = true; return; }
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
        workerRegistration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) showUpdate();
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (worker) worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
          });
        });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
        });
      } catch (error) { console.warn('離線功能暫時無法使用：', error); }
    });
  }
})();
