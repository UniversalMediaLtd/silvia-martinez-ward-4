document.querySelectorAll('.committee-signup').forEach(form => {
  const button = form.querySelector('button');
  const inbox = form.dataset.inbox;
  const spanish = form.closest('[lang]').lang === 'es';
  const boxes = [...form.querySelectorAll('[name="interest"]')];
  function validateChoices() {
    const message = spanish ? 'Selecciona al menos una opción.' : 'Choose at least one option.';
    boxes[0].setCustomValidity(boxes.some(box => box.checked) ? '' : message);
  }
  boxes.forEach(box => box.addEventListener('change', validateChoices));
  validateChoices();
  button.disabled = !inbox;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!inbox || !form.reportValidity()) return;
    const values = new FormData(form);
    const interests = values.getAll('interest').join(', ');
    const fields = [
      ['name', spanish ? 'Nombre' : 'Name'],
      ['email', spanish ? 'Correo electrónico' : 'Email'],
      ['phone', spanish ? 'Teléfono' : 'Phone'],
      ['organization', spanish ? 'Organización' : 'Organization'],
      ['details', spanish ? 'Detalles' : 'Details']
    ];
    const lines = [interests, ''];
    for (const [key, label] of fields) {
      const value = values.get(key)?.trim();
      if (value) lines.push(label + ': ' + value);
    }
    const subject = (spanish ? 'Solicitud al comité' : 'Committee signup') + ' · ' + interests;
    location.href = 'mailto:' + inbox + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\r\n'));
    form.querySelector('.signup-status').textContent = spanish ? 'Envía el correo para completar tu solicitud. También puedes escribir a ' + inbox + '.' : 'Send the email to complete your request. You can also write directly to ' + inbox + '.';
  });
});
