document.querySelectorAll('.committee-signup').forEach(form => {
  const spanish = document.documentElement.lang === 'es';
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.signup-status');
  const choices = [...form.querySelectorAll('[name="interest"]')];

  function validateChoices() {
    choices[0].setCustomValidity(choices.some(choice => choice.checked) ? '' :
      (spanish ? 'Selecciona al menos una opción.' : 'Choose at least one option.'));
  }

  choices.forEach(choice => choice.addEventListener('change', validateChoices));
  validateChoices();
  button.disabled = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    const fields = new FormData(form);
    const request = { ...Object.fromEntries(fields), interest: fields.getAll('interest') };
    button.disabled = true;
    status.textContent = spanish ? 'Enviando tu solicitud…' : 'Sending your request…';
    try {
      const response = await fetch('/api/get-involved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request)
      });
      if (!response.ok) throw new Error('Submission failed');
      form.reset();
      validateChoices();
      status.textContent = spanish ? 'Gracias. El comité recibió tu solicitud.' : 'Thank you. Your request was sent to the committee.';
    } catch {
      status.textContent = spanish ? 'No se pudo enviar tu solicitud. Inténtalo de nuevo o escribe a hello@silvia4ward4.com.' :
        'Your request could not be sent. Try again or email hello@silvia4ward4.com.';
    } finally {
      button.disabled = false;
    }
  });
});
