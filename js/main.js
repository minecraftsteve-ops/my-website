// Tab switching: #about shows About, #games shows Games, anything else shows Home.
const panels = document.querySelectorAll('[data-panel]');
const tabs = document.querySelectorAll('[data-tab]');
const titles = { home: 'Steven Zhu', about: 'About · Steven Zhu', games: 'Games · Steven Zhu' };

function show() {
  const hash = location.hash.slice(1);
  const active = titles[hash] ? hash : 'home';
  panels.forEach(p => { p.hidden = p.dataset.panel !== active; });
  tabs.forEach(t => {
    if (t.dataset.tab === active) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  document.title = titles[active];
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', show);
show();
