// Player accounts: sign in with Google, pick a unique username, and save game progress online (Firebase).
//
// In a game's page:
//   <script type="module">
//     import * as Account from '../../js/account.js';
//     Account.onChange(a => { /* a.status, a.username */ });
//     const progress = await Account.load('battlebots');      // whatever was saved, or null
//     await Account.save('battlebots', { wins: 3 });          // anything JSON can hold
//   </script>
// Signed-out players can play too: their progress stays in this browser, and moves
// into their account the first time they sign in and load that game.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, GoogleAuthProvider }
  from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, runTransaction, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore-lite.js';

// These values are meant to be public. What protects the data is firestore.rules.
const app = initializeApp({
  apiKey: 'AIzaSyAeXhUJUUv-uy0HdUG8xH4bHMyAAr-6ez0',
  authDomain: 'my-website-90515.firebaseapp.com',
  projectId: 'my-website-90515',
  storageBucket: 'my-website-90515.firebasestorage.app',
  messagingSenderId: '673594616717',
  appId: '1:673594616717:web:f84884e369051c86a6ebc4',
});
const auth = getAuth(app);
const db = getFirestore(app);

// status: 'loading' | 'guest' (signed out) | 'new' (signed in, no username yet) | 'ready' | 'error'
let state = { status: 'loading', username: null };
const listeners = new Set();
let settled, whenSettled = new Promise(r => { settled = r; });

function setState(status, username = null) {
  state = { status, username };
  if (status !== 'loading') settled();
  for (const fn of listeners) fn(state);
}

// calls fn now and every time the account changes. Returns a function that stops it
export function onChange(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

async function loadProfile(user) {
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (auth.currentUser !== user) return;            // signed out or switched while loading
    if (snap.exists()) setState('ready', snap.data().username);
    else setState('new');
  } catch (err) {
    console.error('Could not load the account', err);
    if (auth.currentUser === user) setState('error');
  }
}

onAuthStateChanged(auth, user => {
  if (state.status !== 'loading') whenSettled = new Promise(r => { settled = r; });
  if (!user) return setState('guest');
  setState('loading');
  loadProfile(user);
});

export function retry() {
  if (!auth.currentUser) return;
  whenSettled = new Promise(r => { settled = r; });
  setState('loading');
  loadProfile(auth.currentUser);
}

// call this straight from a click, or the browser may block the Google window
export async function signIn() {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });   // so people sharing a computer can choose
  try {
    await signInWithPopup(auth, google);
  } catch (err) {
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
    console.error('Sign-in failed', err);
    throw new Error({
      'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
      'auth/unauthorized-domain': "Sign-in isn't turned on for this web address.",
      'auth/network-request-failed': "Couldn't reach Google. Check your internet and try again.",
    }[err.code] || "Sign-in didn't work. Please try again.");
  }
}

export const signOut = () => firebaseSignOut(auth);

// returns a message if the name isn't allowed, or '' if it's fine (firestore.rules checks the same thing)
export function usernameProblem(name) {
  if (!name) return 'Type a username first.';
  if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Use only letters, numbers and underscores (no spaces).';
  if (name.length < 3) return 'Too short. Use at least 3 characters.';
  if (name.length > 16) return 'Too long. Use at most 16 characters.';
  return '';
}

// picks or changes the username. Each name can belong to one player only, ignoring capitals.
// Throws an Error with a readable message
export async function setUsername(name) {
  name = String(name).trim();
  const bad = usernameProblem(name);
  if (bad) throw new Error(bad);
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in first.');
  const TAKEN = 'That username is taken. Try another one.';
  try {
    await runTransaction(db, async tx => {
      const claimRef = doc(db, 'usernames', name.toLowerCase()), userRef = doc(db, 'users', user.uid);
      const claim = await tx.get(claimRef), profile = await tx.get(userRef);
      if (claim.exists() && claim.data().uid !== user.uid) throw new Error(TAKEN);
      const old = profile.exists() ? profile.data().username.toLowerCase() : null;
      if (!claim.exists()) tx.set(claimRef, { uid: user.uid });
      if (old && old !== name.toLowerCase()) tx.delete(doc(db, 'usernames', old));
      tx.set(userRef, { username: name, created: profile.exists() ? profile.data().created : serverTimestamp() });
    });
  } catch (err) {
    if (err.message === TAKEN) throw err;
    console.error('Could not save the username', err);
    throw new Error("Couldn't save that. Check your internet and try again.");
  }
  if (auth.currentUser === user) setState('ready', name);
}

// ---------- game progress ----------
const guestKey = game => 'arcade.progress.' + game;
const saveRef = (user, game) => doc(db, 'users', user.uid, 'saves', game);
const putSave = (user, game, json) => setDoc(saveRef(user, game), { data: json, updated: serverTimestamp() });

function checkGame(game) {
  if (!/^[a-z0-9-]{1,40}$/.test(game)) throw new Error('Game names use lowercase letters, numbers and dashes.');
}

// game is a short name like 'battlebots'. Throws if the player is signed in but the save can't be
// reached: a game should then say so, and not start over and save on top of real progress
export async function load(game) {
  checkGame(game);
  await whenSettled;
  const user = auth.currentUser, guest = localStorage.getItem(guestKey(game));
  if (!user) return guest ? JSON.parse(guest) : null;
  const snap = await getDoc(saveRef(user, game));
  if (snap.exists()) return JSON.parse(snap.data().data);
  if (!guest) return null;
  await putSave(user, game, guest);                    // bring along what they did before signing in
  localStorage.removeItem(guestKey(game));
  return JSON.parse(guest);
}

export async function save(game, progress) {
  checkGame(game);
  await whenSettled;
  const json = JSON.stringify(progress), user = auth.currentUser;
  if (user) await putSave(user, game, json);
  else localStorage.setItem(guestKey(game), json);
}
