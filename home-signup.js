document.querySelectorAll('.home-signup-form').forEach(form => {
  const spanish = document.documentElement.lang === 'es';
  const status = form.querySelector('.signup-note');
  const button = form.querySelector('button');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = spanish ? 'Enviando…' : 'Submitting…';
    try {
      const response = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      if (!response.ok) throw new Error('Signup failed');
      form.reset();
      status.textContent = spanish ? 'Gracias. Recibimos tu inscripción.' : 'Thank you. Your signup was submitted.';
    } catch {
      status.textContent = spanish ? 'No pudimos enviar tu inscripción. Inténtalo de nuevo.' : 'We couldn’t submit your signup. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
});
