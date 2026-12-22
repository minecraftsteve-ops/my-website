// The account box on the Games page: sign in, pick a username, or see the account you're using.
const $ = id => document.getElementById(id);
const boxes = { loading: $('account-loading'), guest: $('account-guest'), form: $('account-form'), ready: $('account-card'), error: $('account-error') };
const input = $('username'), nameError = $('username-error'), signInError = $('signin-error');
let Account, state = { status: 'loading' }, editing = false;

function showNameError(message) {
  nameError.textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function render() {
  const show = state.status === 'new' || editing ? 'form' : state.status;
  for (const [name, el] of Object.entries(boxes)) el.hidden = name !== show;
  $('username-label').textContent = editing ? 'Change your username' : "You're signed in! Now pick a username";
  $('account-submit').textContent = editing ? 'Save' : 'Create account';
  $('account-cancel').textContent = editing ? 'Cancel' : 'Sign out';
  if (state.status === 'ready') {
    $('account-name').textContent = state.username;
    $('account-avatar').textContent = state.username[0].toUpperCase();
  }
}

function openForm(value) {
  input.value = value;
  showNameError('');
}

function onAccount(next) {
  const before = state.status;
  state = next;
  if (state.status !== 'ready') editing = false;
  if (state.status === 'new' && before !== 'new') openForm('');
  render();
}

$('signin').addEventListener('click', async () => {
  signInError.textContent = '';
  try { await Account.signIn(); } catch (err) { signInError.textContent = err.message; }
});

$('account-form').addEventListener('submit', async e => {
  e.preventDefault();
  if ($('account-submit').disabled) return;
  $('account-submit').disabled = true;
  showNameError('');
  try {
    await Account.setUsername(input.value);
    editing = false;
    render();
    $('account-change').focus();
  } catch (err) {
    showNameError(err.message);
    input.focus();
  } finally {
    $('account-submit').disabled = false;
  }
});

input.addEventListener('input', () => showNameError(''));
$('account-change').addEventListener('click', () => { editing = true; openForm(state.username); render(); input.focus(); input.select(); });
$('account-cancel').addEventListener('click', () => {
  if (!editing) return Account.signOut();
  editing = false;
  render();
  $('account-change').focus();
});
$('signout').addEventListener('click', () => Account.signOut());
$('account-retry').addEventListener('click', () => Account ? Account.retry() : location.reload());

// loaded this way so the rest of the page still works where Google is blocked, such as some schools
render();
try {
  Account = await import('./account.js');
  Account.onChange(onAccount);
} catch (err) {
  console.error('Could not load accounts', err);
  onAccount({ status: 'error' });
}
