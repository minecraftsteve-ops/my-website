// Player accounts: just a username, saved in this browser (localStorage).
// Any game on this site can load this file and use it:
//   <script src="../../js/account.js"></script>
//   const player = Account.get();        // { id, username, created } or null
// Save game progress under player.id, not the username, so it survives a name change.
const Account = (() => {
  const KEY = 'arcade.account';
  const MIN = 3, MAX = 16;

  // returns a message if the name isn't allowed, or '' if it's fine
  function problem(name) {
    if (!name) return 'Type a username first.';
    if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Use only letters, numbers and underscores (no spaces).';
    if (name.length < MIN) return `Too short. Use at least ${MIN} characters.`;
    if (name.length > MAX) return `Too long. Use at most ${MAX} characters.`;
    return '';
  }

  function get() {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return a && typeof a.id === 'string' && !problem(a.username) ? a : null;
    } catch { return null; }
  }

  function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  }

  // creates the account, or renames it if there already is one. Throws an Error with a readable message
  function save(username) {
    username = String(username).trim();
    const bad = problem(username);
    if (bad) throw new Error(bad);
    const account = { ...(get() || { id: newId(), created: new Date().toISOString() }), username };
    try { localStorage.setItem(KEY, JSON.stringify(account)); }
    catch { throw new Error("Your browser isn't letting this site save. Try turning off private browsing."); }
    return account;
  }

  return { KEY, get, save };
})();
