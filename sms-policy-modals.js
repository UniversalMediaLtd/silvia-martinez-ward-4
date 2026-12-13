document.addEventListener('click', async event => {
  const link = event.target.closest('.sms-links a, .sms-policy a[href^="/"]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !window.HTMLDialogElement) return;
  const path = link.getAttribute('href');
  if (path === '/') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const existing = document.querySelector('.sms-dialog');
  if (existing?.open) return;
  try {
    let source;
    const embedded = document.getElementById('sms-preview-pages');
    if (embedded) {
      source = JSON.parse(embedded.textContent)[path];
    } else {
      const response = await fetch(path);
      if (!response.ok) throw new Error('Policy unavailable');
      source = await response.text();
    }
    const policy = new DOMParser().parseFromString(source, 'text/html').querySelector('main.sms-policy');
    if (!policy) throw new Error('Policy unavailable');
    const dialog = document.createElement('dialog');
    dialog.className = 'sms-dialog';
    const heading = policy.querySelector('h1');
    heading.id = 'sms-dialog-title';
    dialog.setAttribute('aria-labelledby', heading.id);
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = document.documentElement.lang === 'es' ? 'Cerrar' : 'Close';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      link.focus();
    }, { once: true });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    policy.querySelectorAll('a[href^="/"]').forEach(other => {
      other.addEventListener('click', event => {
        event.preventDefault();
        dialog.close();
        const matching = [...document.querySelectorAll('.sms-links a')].find(item => item.getAttribute('href') === other.getAttribute('href'));
        matching?.click();
      });
    });
    dialog.append(close, policy);
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
  } catch {
    location.assign(path);
  }
}, true);
