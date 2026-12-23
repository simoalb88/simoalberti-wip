// The page everyone sees: countdown, yearbook, and "type your name to find out who you are".
// The show itself is sealed in show.bin and only opens with the staff password.
const UI = (() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('mayhem.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('mayhem.' + k, JSON.stringify(v)); } catch {} } };
  const slug = n => 'p-' + n.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600); return s > 172800 ? Math.floor(s / 86400) + ' days' : h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
  function digits(e, text) { // varsity scoreboard numerals; only the ones that changed move
    if (e.dataset.v === text) return; const old = e.dataset.v || '', same = old.length === text.length; e.dataset.v = text; e.setAttribute('aria-label', text);
    const m = text.match(/^([\d:]+)(.*)$/); e.innerHTML = m ? [...m[1]].map((c, i) => c === ':' ? '<u></u>' : `<i class="${c === '1' ? 'one' : ''}${same && old[i] !== c ? ' new' : ''}" style="--n:${c}"></i>`).join('') + (m[2] ? `<em>${esc(m[2].trim())}</em>` : '') : `<em>${esc(text)}</em>`;
  }
  return { $, esc, store, slug, left, digits };
})();

(() => {
const stamp = new URL(document.currentScript.src).search; // this build's version, see build.mjs
const { $, esc, store, slug, left, digits } = UI, B = window.MAYHEM, stage = $('#stage'), menu = $('#menu'), bar = $('#bar');
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), utf = new TextEncoder(), say = new TextDecoder();
const [y, mo, d] = B.date, doors = new Date(y, mo, d, ...B.doors), eve = new Date(y, mo, d);
const abs = f => new URL(f, location.href.split('#')[0]).href, pic = n => abs(`img/${slug(n)}.webp`), who = n => B.people.find(p => p.name === n);
const isDay = () => Date.now() >= eve.getTime();
document.documentElement.style.setProperty('--digits', `url(${abs('img/digits.webp')})`);
let view = '', running = true;

const until = () => { const n = new Date(), days = Math.round((eve - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); return days > 1 ? days + ' days' : days === 1 ? 'Tomorrow!' : doors - n > 0 ? left(doors - n) : 'Now!'; };
const tile = (p, i) => `<button class="pal" data-p="${esc(p.name)}" style="--i:${i}"><span class="ph"><img src="${pic(p.name)}" alt="" decoding="async"></span><b>${esc(p.name)}</b><small>${esc(p.who)}</small></button>`;

function home() {
  const me = store.get('me'), known = me && who(me.name);
  stage.innerHTML = `
<section class="hero"><p class="label rise">Mayhem High • New Year's Eve 1986</p>
  <div class="title slam" style="--m:url(${abs('img/title-live.webp')})"><img src="img/title-live.webp" alt="Disco Dez Live!"></div>
  <div class="until rise"><span class="label">On stage in</span><span class="dg" id="count"></span></div>
  <button class="btn go rise" data-to="who">Who are you?</button></section>
<section class="year"><div class="book wide"><header><h2>Mayhem High 1986</h2><span class="brush">the yearbook</span></header>${[...B.people, B.dj].map(tile).join('')}</div></section>
<section class="desk" id="who"><img class="sec" src="${pic('Secretary')}" alt="The school secretary, unimpressed" loading="lazy">
  <form class="slip" id="slip"><h2>Name, please.</h2><p>${known ? `Oh. You again, ${esc(me.guest)}.` : "First name is fine. Everyone's on a list. I typed the list."}</p>
  <input id="name" aria-label="Your first name" placeholder="First name" autocomplete="given-name" autocapitalize="words" spellcheck="false" maxlength="40" enterkeyhint="go">
  <button class="btn go">Find me</button><output role="status"></output>${known ? '<button type="button" class="link" id="again">Show me my page again</button>' : ''}</form></section>
<section class="info"><h2 class="brush">Be there</h2><dl><div><dt>When</dt><dd>Thursday, December 31<br>Doors open at ${B.doors[0] % 12}:${String(B.doors[1]).padStart(2, '0')} PM</dd></div><div><dt>Wear</dt><dd>Your best 1986 prom look, in character</dd></div><div><dt>Bring</dt><dd>Your costume and your appetite. No acting, no homework.</dd></div></dl>
  <p class="label">Aperitivo. Dinner. Champagne. Fries. 2027.</p>
  <a class="key" href="#staff" aria-label="Staff entrance" title="Staff only"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.8 12.2 20 3M16 7l3 3M13.5 9.5l2 2"/></svg></a></section>`;
  Scene.show('none'); if (lit) Scene.show('midnight', { dim: .55, soft: .25 }); part(); tick();
  $('#slip').onsubmit = find; $('#again')?.addEventListener('click', () => location.hash = 'you');
}

/* scrolling pulls the curtain open */
let lit = false;
const part = () => { if (!running || view !== '') return; const v = Math.min(1, Math.max(0, stage.scrollTop / innerHeight * 1.25 - .06)); Scene.curtain(false, 5); Scene.aim({ open: v }); };
stage.addEventListener('scroll', part, { passive: true });

async function find(e) {
  e.preventDefault(); const f = e.currentTarget, o = f.querySelector('output'), b = f.querySelector('.go'), name = $('#name').value;
  const key = name.normalize('NFD').toLowerCase().trim().split(/\s+/)[0].replace(/[^a-z0-9]/g, ''); if (!key) { $('#name').focus(); return; }
  if (!window.crypto?.subtle) { o.textContent = 'My filing cabinet needs https to open.'; return; }
  o.textContent = 'Checking the filing cabinet…'; b.disabled = true;
  const base = await crypto.subtle.importKey('raw', utf.encode(key), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64(B.list.salt), iterations: B.list.iterations, hash: 'SHA-256' }, base, 384));
  const hit = B.list.cards[btoa(String.fromCharCode(...bits.slice(0, 9)))]; b.disabled = false;
  if (!hit) { f.classList.remove('no'); void f.offsetWidth; f.classList.add('no'); o.textContent = "You're not on my list. Check the spelling, or take it up with Simo and Emily."; return; }
  const u = b64(hit), k = await crypto.subtle.importKey('raw', bits.slice(16, 48), 'AES-GCM', false, ['decrypt']);
  store.set('me', JSON.parse(say.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, k, u.subarray(12))))); fresh = true; location.hash = 'you';
}

let fresh = false;
async function you() {
  const me = store.get('me'), p = me && who(me.name); if (!p) { location.hash = ''; return; }
  const big = fresh; fresh = false; if (big) { Scene.curtain(false, 3); stage.classList.add('swap'); await new Promise(r => setTimeout(r, 1000)); if (view !== 'you') return; stage.classList.remove('swap'); }
  const done = store.get('packed') || {}, item = (t, i) => `<label class="tick"><input type="checkbox" data-i="${i}"${done[p.name + i] ? ' checked' : ''}><span>${esc(t)}</span></label>`;
  stage.innerHTML = `<section class="you"><figure class="snap"><span class="ph" style="background-image:url(${pic(p.name)})"></span><b>${esc(p.name)}</b></figure>
  <div class="bio"><p class="label">${esc(me.guest)}, ${isDay() ? 'tonight' : "on New Year's Eve"} you are</p><h1 class="name">${esc(p.name)}</h1><p class="big">${esc(p.bio)}</p><blockquote>“${esc(p.quote)}”</blockquote><p class="most">Voted most likely to ${esc(p.likely)}</p></div></section>
<section class="kit"><div class="sheet list"><h2>What to wear</h2>${p.wear.map(item).join('')}${item('Bring: ' + p.bring[0].toLowerCase() + p.bring.slice(1), 9)}<p class="easy"><b>Short on time?</b> ${esc(p.easy)}.</p></div>
  <p class="note">Thrifted, borrowed and badly glued all count. The rest of your story is waiting for you at the door.</p><div class="row"><a class="btn go" href="#yearbook">See the yearbook</a><button class="btn" id="notme">That's not me</button></div></section>`;
  stage.scrollTop = 0; Scene.show('midnight', { dim: .5, soft: .5, cut: 1 }); Scene.curtain(true, big ? 1.6 : 4); if (big) { Scene.flash(.5); setTimeout(() => Scene.confetti(innerWidth < 700 ? 140 : 280), 350); }
  stage.querySelectorAll('[data-i]').forEach(c => c.onchange = () => { const s = store.get('packed') || {}; s[p.name + c.dataset.i] = c.checked; store.set('packed', s); });
  $('#notme').onclick = () => { store.set('me', null); toName = true; location.hash = ''; };
}
let toName = false;

/* an unhurried scroll, so the yearbook goes by on the way to the form; any touch takes over */
function glide(e) {
  const from = stage.scrollTop, to = from + e.getBoundingClientRect().top, t0 = performance.now(), ms = 3200; let mine = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { stage.scrollTop = to; return; }
  const halt = () => mine = false; for (const k of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(k, halt, { once: true, passive: true });
  requestAnimationFrame(function go(t) { if (!mine || !e.isConnected) return; const p = Math.min(1, Math.max(0, (t - t0) / ms)); stage.scrollTop = from + (to - from) * (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2); if (p < 1) requestAnimationFrame(go); });
}

/* one yearbook page */
stage.addEventListener('click', e => {
  if (!running) return; const t = e.target.closest('[data-to]'); if (t) { glide($('#' + t.dataset.to)); return; }
  const x = e.target.closest('[data-p]'); if (!x) return; const p = who(x.dataset.p) || B.dj;
  menu.innerHTML = `<div class="page"><img src="${pic(p.name)}" alt=""><div><h2>${esc(p.name)}</h2><p class="role">${esc(p.who)}</p><blockquote>“${esc(p.quote)}”</blockquote><p>Voted most likely to ${esc(p.likely)}</p><button class="btn go" data-close>Close</button></div></div>`; menu.classList.add('paper'); menu.showModal();
});
menu.addEventListener('click', e => { if (running && (e.target === menu || e.target.closest('[data-close]'))) menu.close(); });
menu.addEventListener('close', () => menu.classList.remove('paper'));

/* staff entrance: one password opens the show, its pictures and its recordings */
async function open(pw, note) {
  const D = B.show, base = await crypto.subtle.importKey('raw', utf.encode(pw.toLowerCase().replace(/[^a-z0-9]/g, '')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(D.salt), iterations: D.iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const dec = u => crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12));
  await dec(b64(D.check)); let got = 0; // wrong password stops here, before any download
  const grab = async f => { const r = await fetch(f + stamp); if (!r.ok) throw new Error('load'); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; note(`Setting up the gym… ${Math.min(99, Math.round(got / D.size * 100))}%`); } const u = new Uint8Array(n); let at = 0; for (const p of parts) { u.set(p, at); at += p.length; } return dec(u); };
  try { const [s, p, v] = await Promise.all(['show.bin', 'pictures.bin', 'voice.bin'].map(grab)); return Object.assign(JSON.parse(say.decode(s)), { picData: p, clipData: v }); } catch { return null; }
}
function staff() {
  stage.innerHTML = `<form class="lock"><h1>Hall pass</h1><p>Authorized party staff only</p><input id="pass" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password" autocapitalize="off"><button class="btn go">Let me in</button><output></output><a class="link" href="#">Back to the front page</a></form>`;
  Scene.show('none', { cut: 1 }); Scene.curtain(false, 4); const f = $('.lock'); $('#pass').value = store.get('pass') || '';
  f.onsubmit = async e => {
    e.preventDefault(); // iPads only allow sound that starts from a tap, so open the audio now, before the download
    if (!window.MAYHEM_AC) try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const ac = window.MAYHEM_AC ||= new (window.AudioContext || window.webkitAudioContext)(), n = ac.createBufferSource(); n.buffer = ac.createBuffer(1, 1, 22050); n.connect(ac.destination); n.start(); ac.resume();
    const o = f.querySelector('output'), pw = $('#pass').value, b = f.querySelector('button'); o.textContent = 'Checking…'; b.disabled = true;
    let c; try { c = await open(pw, t => o.textContent = t); } catch { b.disabled = false; o.textContent = window.crypto?.subtle ? 'Nope. Back to class.' : 'This page needs https to unlock.'; return; }
    if (!c) { b.disabled = false; o.textContent = "The show didn't load. Check the wifi and try again."; return; }
    store.set('pass', pw); c.img = {}; for (const p of [...B.people, B.dj, { name: 'Secretary' }]) c.img[slug(p.name)] = pic(p.name); c.img['title-live'] = abs('img/title-live.webp'); c.img.midnight = abs('img/midnight.webp');
    for (const [k, [at, len]] of Object.entries(c.pics)) c.img[k] = URL.createObjectURL(new Blob([c.picData.slice(at, at + len)], { type: 'image/webp' }));
    await Promise.all(['crime', 'office', 'velvet', 'chair', 'midnight'].map(k => Scene.load(k, c.img[k])));
    running = false; stage.className = ''; const s = document.createElement('script'); s.textContent = c.code; document.head.append(s); document.title = 'Mayhem High PA'; window.startShow(c);
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); // the show keeps running if the wifi drops
  };
}

const tick = () => { const e = $('#count'); if (e) digits(e, until()); };
setInterval(() => running && tick(), 1000);
function route() {
  if (!running) return; const h = location.hash.slice(1); view = h === 'you' || h === 'staff' ? h : ''; bar.hidden = true; stage.className = view === 'staff' ? '' : 'land'; stage.scrollTop = 0; if (menu.open) menu.close();
  if (view === 'staff') staff(); else if (view === 'you') you(); else { home(); if (h === 'yearbook') $('.year').scrollIntoView(); if (toName) { toName = false; $('#who').scrollIntoView(); $('#name').focus({ preventScroll: true }); } }
}
addEventListener('hashchange', route);
if (isDay() && store.get('pass') && !location.hash) history.replaceState(null, '', '#staff'); // the iPad goes straight back to the show if it reloads
Scene.load('tinsel', 'img/tinsel.webp').then(() => Scene.load('midnight', 'img/midnight.webp')).then(() => { lit = true; if (running && view === '') Scene.show('midnight', { dim: .55, soft: .25 }); });
route();
})();
