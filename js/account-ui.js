// The account box on the Games page: pick a username, or see and change the one you have.
{
  const form = document.getElementById('account-form');
  const input = document.getElementById('username');
  const error = document.getElementById('username-error');
  const label = document.getElementById('username-label');
  const submit = document.getElementById('account-submit');
  const cancel = document.getElementById('account-cancel');
  const card = document.getElementById('account-card');
  const change = document.getElementById('account-change');

  function showError(message) {
    error.textContent = message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function render(editing = false) {
    const account = Account.get();
    form.hidden = !!account && !editing;
    card.hidden = !form.hidden;
    cancel.hidden = !account;
    label.textContent = account ? 'Change your username' : 'Pick a username to make your account';
    submit.textContent = account ? 'Save' : 'Create account';
    input.value = account ? account.username : '';
    showError('');
    if (account) {
      document.getElementById('account-name').textContent = account.username;
      document.getElementById('account-avatar').textContent = account.username[0].toUpperCase();
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    try {
      Account.save(input.value);
      render();
      change.focus();
    } catch (err) {
      showError(err.message);
      input.focus();
    }
  });
  input.addEventListener('input', () => showError(''));
  change.addEventListener('click', () => { render(true); input.focus(); input.select(); });
  cancel.addEventListener('click', () => { render(); change.focus(); });
  // keep other open tabs of the site in step
  window.addEventListener('storage', e => { if (e.key === Account.KEY || e.key === null) render(); });

  render();
}
