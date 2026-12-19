'use strict';
const el = id => document.getElementById(id);
const owner = 'https://amdelaney95-ux.github.io/';
const native = location.origin === 'https://appassets.androidplatform.net';
const catalog = native ? owner + 'Game-Shelf/games.json' : new URL('games.json', location.href).href;
const key = 'game-shelf-v1.';
const storage = {
  get(name, fallback) { try { return JSON.parse(localStorage.getItem(key + name)) ?? fallback; } catch { return fallback; } },
  put(name, value) { try { localStorage.setItem(key + name, JSON.stringify(value)); } catch {} }
};
const slug = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
function valid(games) {
  if (!Array.isArray(games) || games.length < 1 || games.length > 300) return false;
  const ids = new Set();
  for (const g of games) {
    if (!g || typeof g.repo !== 'string' || !slug.test(g.repo) ||
        g.repo.toLowerCase() === 'game-shelf' || ids.has(g.repo.toLowerCase()) ||
        typeof g.title !== 'string' || !g.title.trim() || g.title.length > 65 ||
        (g.skill != null && (typeof g.skill !== 'string' || g.skill.length > 55)) ||
        (g.cover != null && (typeof g.cover !== 'string' || !g.cover.split('/').every(part => slug.test(part))))) return false;
    ids.add(g.repo.toLowerCase());
  }
  return true;
}
const saved = storage.get('list', []);
let onlineGames = valid(saved) ? saved : [];
let extras = [], favoriteView = false, active = null, busy = false, lastTry = 0, lastSeen = 0;
const favorites = new Set([storage.get('favorites', [])].flat().filter(id => typeof id === 'string'));
function library() {
  const names = new Set(onlineGames.map(g => g.repo.toLowerCase()));
  return onlineGames.concat(extras.filter(g => !names.has(g.repo.toLowerCase())));
}
let toastTimer;
function say(message) {
  clearTimeout(toastTimer);
  el('toast').textContent = message;
  el('toast').hidden = false;
  toastTimer = setTimeout(() => el('toast').hidden = true, 3000);
}
function picture(box, game) {
  if (Number.isInteger(game.art) && game.art >= 0 && game.art < 8) {
    const row = Math.floor(game.art/2);
    box.classList.add('sheet');
    box.style.setProperty('--x', (game.art%2)*100 + '%');
    box.style.setProperty('--y', row*100/3 + '%');
    box.style.setProperty('--focus', [77,29,34,33,50,42,46,46][game.art] + '%');
  } else {
    const img = new Image();
    img.alt = '';
    img.onerror = () => { img.onerror = null; img.src = 'assets/pad.svg'; };
    img.src = owner + game.repo + '/' + (game.cover || 'icon-512.png');
    box.append(img);
  }
}
function draw() {
  const games = library();
  const shown = games.filter(g => !favoriteView || favorites.has(g.repo));
  const grid = el('games');
  grid.classList.toggle('wide', games.length > 6);
  grid.replaceChildren();
  el('empty').hidden = !favoriteView || shown.length > 0;
  el('boot').hidden = games.length > 0 || favoriteView;
  el('favs').setAttribute('aria-pressed', String(favoriteView));
  el('all').setAttribute('aria-pressed', String(!favoriteView));
  for (const game of shown) {
    const card = el('tile').content.firstElementChild.cloneNode(true);
    const find = s => card.querySelector(s);
    picture(find('.picture'), game);
    find('strong').textContent = game.title;
    find('.skill').textContent = game.skill || 'Learning game';
    find('.launch').setAttribute('aria-label', 'Play ' + game.title);
    find('.launch').onclick = () => play(game);
    const heart = find('.heart');
    function mark() {
      const liked = favorites.has(game.repo);
      heart.setAttribute('aria-pressed', String(liked));
      heart.setAttribute('aria-label', (liked ? 'Remove from favorites, ' : 'Add to favorites, ') + game.title);
    }
    mark();
    heart.onclick = () => {
      if (favorites.has(game.repo)) favorites.delete(game.repo);
      else favorites.add(game.repo);
      storage.put('favorites', [...favorites]);
      if (favoriteView) draw(); else mark();
    };
    grid.append(card);
  }
}
function status(mode) {
  el('sync').dataset.state = mode;
  el('sync').querySelector('use').setAttribute('href', '#' + ({online:'check',offline:'offline',loading:'refresh'}[mode]));
  const info = {online:'Shelf up to date', offline:'Using the saved shelf',loading:'Looking for updates'}[mode];
  el('sync').title = info + '. Check for new games';
  el('sync').setAttribute('aria-label', el('sync').title);
}
async function check(manual = false) {
  if (busy || document.hidden || active || (!manual && Date.now()-lastTry < 4000)) return;
  busy = true;
  lastTry = Date.now();
  if (manual || !lastSeen) status('loading');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 9000);
  try {
    const res = await fetch(catalog + '?check=' + Date.now(), {signal:stop.signal,cache:'no-store',redirect:'error',credentials:'omit'});
    if (!res.ok) throw Error('Unavailable');
    const next = await res.json();
    if (!valid(next)) throw Error('Invalid catalog');
    const changed = JSON.stringify(next) !== JSON.stringify(onlineGames);
    const previous = onlineGames.length;
    if (changed) {
      onlineGames = next;
      storage.put('list', next);
      draw();
    }
    lastSeen = Date.now();
    status('online');
    if (manual || (previous && changed)) say(changed ? 'Your game shelf is updated!' : 'The game list is up to date.');
  } catch {
    status('offline');
    if (!library().length) el('boot').textContent = 'Connect to the internet and tap the cloud to try again.';
    if (manual) say('Can’t check for new games. Try again when connected.');
  } finally {
    busy = false;
    clearTimeout(timer);
  }
}
function play(game) {
  if (native) {
    const local = extras.includes(game);
    const url = new URL('/' + (local ? 'local' : 'online') + '/' + game.repo, location.origin);
    url.searchParams.set('title',game.title);
    location.assign(url.href);
    return;
  }
  history.pushState({player:true}, '', '#play');
  active = game;
  el('title').textContent = game.title;
  el('shelf').hidden = true;
  el('player').hidden = false;
  el('home').focus();
  loadGame();
}
let timeout;
function loadGame() {
  clearTimeout(timeout);
  const msg = el('message');
  const tell = (text, retry) => {
    msg.querySelector('p').textContent = text;
    el('retry').hidden = !retry;
    msg.hidden = false;
  };
  tell('Opening ' + active.title + '…', false);
  const frame = document.createElement('iframe');
  frame.title = active.title;
  frame.allow = 'autoplay; accelerometer; gyroscope';
  // A game stays in its own directory, under its own service worker.
  const url = owner + active.repo + '/?play=' + Date.now();
  const problem = () => tell('Couldn’t open the game. Connect to the internet and try again.', true);
  frame.onload = () => {
    if (!frame.isConnected) return;
    clearTimeout(timeout);
    try {
      const doc = frame.contentDocument;
      if (!doc || doc.URL === 'about:blank' || /Page not found · GitHub Pages/i.test(doc.title)) return problem();
      msg.hidden = true;
    } catch { problem(); }
  };
  frame.onerror = problem;
  frame.src = url;
  el('stage').replaceChildren(frame);
  timeout = setTimeout(() => tell('Still loading. You can wait or try again.', true), 20000);
}
function closeGame() {
  clearTimeout(timeout);
  el('stage').replaceChildren();
  el('player').hidden = true;
  el('shelf').hidden = false;
  active = null;
  check();
}
el('home').onclick = () => { if (history.state?.player) history.back(); else closeGame(); };
el('retry').onclick = loadGame;
window.addEventListener('popstate', () => { if (active) closeGame(); });
window.addEventListener('keydown', e => { if (active && e.key === 'Escape') el('home').click(); });
if (location.hash === '#play') history.replaceState(null, '', location.pathname);
el('all').onclick = el('browse').onclick = () => { favoriteView=false; draw(); };
el('favs').onclick = () => { favoriteView=true; draw(); };
el('sync').onclick = () => check(true);
if (!native && document.fullscreenEnabled && !matchMedia('(display-mode: standalone)').matches) {
  el('wide').hidden = false;
  el('wide').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { say('Full screen is unavailable on this device.'); }
  };
  document.addEventListener('fullscreenchange', () => {
    el('wide').title = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
    el('wide').setAttribute('aria-label',el('wide').title);
  });
}
async function start() {
  if (native) {
    const bundled = await Promise.all(['games.json','local.json'].map(f => fetch(f).then(r => r.json())));
    if (!onlineGames.length && valid(bundled[0])) onlineGames = bundled[0];
    if (valid(bundled[1])) extras = bundled[1];
  } else if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(() => {});
  }
  draw();
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', () => { lastTry=0; check(); });
  window.addEventListener('offline', () => status('offline'));
  window.addEventListener('pageshow', e => { if (e.persisted) check(); });
  setInterval(() => check(), 60000);
}
start();
