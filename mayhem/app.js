(() => {
const $ = s => document.querySelector(s), stage = $('#stage'), go = $('#go'), bar = $('#bar'), menu = $('#menu'), voiceBtn = $('#voiceBtn');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('mayhem.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('mayhem.' + k, JSON.stringify(v)); } catch {} } };
let P, X; // public script, sealed content
let S = Object.assign({ at: 'doors', away: {}, offset: 0, auto: false, hints: 0, winners: {}, voice: {}, cued: {} }, store.get('state'));
if (!S.known) S.known = false;
const save = () => store.set('state', S);
const now = () => Date.now() + S.offset;
const when = t => { const [h, m] = t.split(':').map(Number), [y, mo, d] = P.date; return new Date(y, mo, d, h, m).getTime(); };
const T = k => when(P.times[k]);
const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600); return s > 172800 ? Math.floor(s / 86400) + ' days' : h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
const clock = t => { const d = new Date(t); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const here = p => !S.away[p.name];
const missing = () => P.suspects.filter(p => !here(p)).map(p => X.absent?.[p.name]).filter(Boolean);
const ending = () => missing().find(a => a.reveal) || X;

/* pictures: decrypted into blob links after the password */
let IMG = {};
const slug = n => 'p-' + n.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const face = n => `style="background-image:url(${IMG[slug(n)]})"`;
const pal = (p, dead) => `<figure class="pal${dead ? ' dead' : ''}"><span class="ph" ${face(p.name)}></span><b>${esc(p.name)}</b><small>${esc(p.who || '')}</small></figure>`;
const book = () => `<section class="book"><header><h3>Mayhem High 1986</h3><span class="brush">the suspects</span></header>${P.suspects.map(p => pal(p)).join('')}${pal({ name: 'Disco Dez', who: 'DJ, 1951 to tonight' }, true)}</section>`;
const snap = (n, extra = '') => `<figure class="snap"><span class="ph" ${face(n)}></span><b>${esc(n)}</b>${extra}</figure>`;
const title = (n, cls = '') => `<div class="title ${cls}" style="--m:url(${IMG['title-' + n]})"><img src="${IMG['title-' + n]}" alt="${{ live: 'Disco Dez Live!', dead: 'Disco Is Dead', 1987: 'Happy New Year 1987!', guilty: 'Guilty!' }[n]}"></div>`;
function digits(e, text) { // varsity scoreboard numerals; only the ones that changed move
  if (e.dataset.v === text) return; const old = e.dataset.v || '', same = old.length === text.length; e.dataset.v = text; e.setAttribute('aria-label', text);
  const m = text.match(/^([\d:]+)(.*)$/); e.innerHTML = m ? [...m[1]].map((c, i) => c === ':' ? '<u></u>' : `<i class="${c === '1' ? 'one' : ''}${same && old[i] !== c ? ' new' : ''}" style="--n:${c}"></i>`).join('') + (m[2] ? `<em>${esc(m[2].trim())}</em>` : '') : `<em>${esc(text)}</em>`;
}

/* flow */
let token = 0, tick = null, dueAt = null, onGo = null, chimed = false;
const live = (tk, p) => new Promise(r => p.then(v => tk === token && r(v)));
async function draw(html) { stage.classList.add('swap'); await new Promise(r => setTimeout(r, 260)); stage.innerHTML = html; stage.scrollTop = 0; lastSec = -1; stage.classList.remove('swap'); }
function press(label, due) { // waits for the big button; pulses, or starts itself in automatic mode, once `due` passes
  go.hidden = false; go.textContent = label; dueAt = due || null; chimed = false; go.classList.remove('due');
  return new Promise(r => onGo = () => { onGo = null; dueAt = null; go.classList.remove('due'); r(); });
}
const LEDE = `<p class="air">On the air</p>`;
const captions = (where, who) => `<section class="cap talking ${where}"><div class="face" ${face('secretary')}></div><div>${where === 'office' ? LEDE : ''}${who ? `<p class="who">${esc(who)}</p>` : ''}</div><p class="line" aria-live="polite"></p></section>`.replace(/<div>(.*?)<\/div><p class="line"/, (m, x) => `<div>${x}<p class="line"`).replace(/<\/p><\/section>$/, '</p></div></section>');
const words = (e, s, dur) => { // the caption appears word by word, in time with the recording
  e.classList.toggle('long', s.length > 84); let n = 0; const all = s.length; e.innerHTML = `<span>${s.split(' ').map(w => { const t = dur ? n / all * dur * .93 : 0; n += w.length + 1; return `<span class="w" style="--t:${t.toFixed(2)};display:inline-block">${esc(w)}</span>`; }).join(' ')}</span>`;
};
const pause = (tk, ms) => live(tk, new Promise(r => setTimeout(r, ms)));
async function talk(tk, lines, chime) {
  if (!lines?.length) return;
  $('.cap')?.classList.add('talking'); if (chime) { PA.fx.chime(); await pause(tk, 2700); }
  voiceBtn.hidden = !PA.opt.on; voiceBtn.textContent = 'Pause'; dueAt = null; go.hidden = false; go.classList.remove('due'); go.textContent = PA.opt.on ? 'Skip' : 'Next line';
  onGo = () => { if (!PA.tap()) PA.stop(); };
  await live(tk, PA.say(lines, (s, d) => { const e = $('.line'); if (e) words(e, s, d); }));
  voiceBtn.hidden = true; $('.talking')?.classList.remove('talking'); onGo = null;
}
const board = (head, sub) => `<div class="board"><section class="clock"><h2 class="brush">${head}</h2><div class="dg" data-until></div>${sub}</section>${book()}</div>`;
let until = null;
const tog = p => `<button class="tog" data-who="${esc(p.name)}" aria-pressed="${here(p)}">${esc(p.guest)}<br><small>${esc(p.name)}</small></button>`;
const fc = p => `<button class="fc" data-who="${esc(p.name)}" aria-pressed="${here(p)}"><span class="ph" ${face(p.name)}></span><b>${esc(p.guest)}</b>${esc(p.name)}</button>`;
const flip = b => { S.away[b.dataset.who] = !S.away[b.dataset.who]; b.setAttribute('aria-pressed', !S.away[b.dataset.who]); save(); };
async function roll(tk) { // the PA covers for whoever is missing, so check before every act
  Scene.aim({ dim: .9, soft: .6 });
  await draw(`<section class="roll"><header><h1 class="brush">Roll call</h1><p>Tap anyone who isn't here right now. The front office will speak for them.</p></header><div class="faces">${P.suspects.map(fc).join('')}</div><p class="label">Visitors: tap the ones who are here</p><div class="faces">${P.visitors.map(fc).join('')}</div></section>`);
  stage.onclick = e => { const b = e.target.closest('[data-who]'); if (b) flip(b); };
  await live(tk, press("That's everyone")); stage.onclick = null;
}

const scenes = {
  doors: ['Doors open', async tk => {
    Scene.show('none', { cut: 1 }); Scene.curtain(false, 2); until = T('act1');
    await draw(`<section class="doors"><p class="label rise">Mayhem High • New Year's Eve 1986</p>${title('live', 'slam')}<div class="until rise"><span class="label">On stage in</span><span class="dg" data-until></span></div></section>`);
    await live(tk, press('Start the show', T('act1'))); await roll(tk); jump('act1');
  }],
  act1: ['Act 1: Dez is found', async tk => {
    Scene.show('office', { cut: 1 }); Scene.curtain(true); await draw(captions('office')); await pause(tk, 1500);
    await talk(tk, P.say.welcome, true);
    // The set-up: curtain closes, Dez's record starts, and the host opens the curtain on...
    Scene.curtain(false, 1.5); await draw(''); go.hidden = true; await pause(tk, 1500); PA.dj.start().catch(() => {}); await draw(`<section class="doors">${title('live', 'slam')}</section>`); PA.fx.slam();
    await live(tk, press('Open the curtain')); go.hidden = true;
    Scene.show('crime', { cut: 1 }); Scene.snap({ iris: 0, house: 0 }); Scene.aim({ iris: 0, house: 0, dots: 0, beams: 0 }); Scene.curtain(true, 1.1); await draw(''); await pause(tk, 1700);
    PA.dj.scratch(); await pause(tk, 2500);
    PA.fx.clunk(); Scene.aim({ iris: 1 }); Scene.flash(.3); await pause(tk, 90); Scene.snap({ iris: .15 }); await pause(tk, 130); Scene.aim({ iris: 1 }); await pause(tk, 2300);
    PA.fx.sting(); Scene.show('crime', { cap: 1 }); await pause(tk, 1700);
    await draw(captions('low')); await talk(tk, P.say.act1.slice(0, 2));
    Scene.aim({ dim: .55, soft: .35 }); PA.fx.slam(); Scene.flash(.7); await draw(`<section class="doors">${title('dead', 'slam')}</section>`); go.hidden = true; await pause(tk, 3600);
    Scene.aim({ dim: 0, soft: 0 }); await draw(captions('low')); await talk(tk, P.say.act1.slice(2)); await talk(tk, missing().flatMap(a => a.act1 || [])); jump('mingle');
  }],
  mingle: ['Sleuthing before dinner', async tk => {
    Scene.show('crime', { soft: .8, dim: .62 }); until = T('act2');
    await draw(board('New evidence in', `<p>Dez was flattened between 6:20 and 7:00, while the doors were locked.</p><ul class="tips"><li>Where were you?</li><li>Who was with you?</li><li>What did you see?</li></ul>`));
    await live(tk, press('Start Act 2', T('act2'))); await roll(tk); jump('act2');
  }],
  act2: ['Act 2: new evidence', async tk => {
    Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.act2, true); Scene.show('velvet', { cap: .55 });
    for (const [i, e] of X.exhibits.entries()) {
      await draw(sheet(e) .replace('</section>', captions('low') + '</section>')); fitSheet(); PA.fx.clunk(); await pause(tk, 700); await talk(tk, e.say);
      await live(tk, press(i < X.exhibits.length - 1 ? 'Next exhibit' : 'Continue'));
    }
    const out = P.visitors.filter(v => !here(v)); Scene.show('office');
    if (out.length) {
      await draw(captions('office')); await talk(tk, P.say.visitorsIntro);
      Scene.show('velvet', { dim: .3 });
      for (const v of out) { await draw(`<section class="one">${snap(v.name)}${captions('one-cap', 'For the record')}</section>`); await talk(tk, X.visitorClues[v.name]); await live(tk, press('Next')); }
      Scene.show('office');
    }
    await draw(captions('office')); await talk(tk, missing().flatMap(a => a.act2 || [])); await talk(tk, P.say.act2end); jump('dinner');
  }],
  dinner: ['Dinner and sleuthing', async tk => {
    Scene.show('crime', { soft: .8, dim: .62 }); until = T('ballots');
    await draw(board('Ballots open in', `<p>Compare your stories. Tap an exhibit to see it again.</p>${evidence()}`));
    await live(tk, press('Open the ballots', T('ballots'))); jump('ballots');
  }],
  ballots: ['Ballots and last clues', async tk => {
    if (!S.known) { Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.ballots, true); }
    S.known = true; save(); until = T('act3'); Scene.show('crime', { soft: .8, dim: .62 });
    await draw(board('The truth in', `<p>Leaving early? Vote before you go.</p>${evidence()}<div class="chips"><button class="chip" id="hint">${S.hints < 3 ? `Give us hint ${S.hints + 1} of 3` : 'Repeat the last hint'}</button></div>`));
    await live(tk, press('Start Act 3', T('act3'))); await roll(tk); jump('act3');
  }],
  act3: ['Act 3: accusations', async tk => {
    Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.act3, true);
    const all = [...P.suspects, ...P.visitors].filter(here); Scene.show('chair', { dim: .25 });
    for (const [i, p] of all.entries()) {
      await draw(`<section class="one">${snap(p.name)}<div><p class="label">Your theory, please</p><h1 class="name">${esc(p.name)}</h1><div class="dg secs" id="secs"></div><div class="fuse"><i></i></div></div></section>`); digits($('#secs'), '15'); PA.one(p.name + '.');
      await live(tk, press('Start the clock')); const f = $('.fuse i'); if (f) { f.style.transition = 'transform 15s linear'; f.style.transform = 'scaleX(0)'; }
      const t = Array.from({ length: 15 }, (_, k) => setTimeout(() => { if (tk !== token) return; const e = $('#secs'); if (e) digits(e, String(14 - k)); k === 14 ? PA.fx.buzz() : k > 10 && PA.fx.tick(); }, (k + 1) * 1000));
      await live(tk, press(i < all.length - 1 ? 'Next detective' : "That's everyone")); t.forEach(clearTimeout);
    }
    Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.act3end); await live(tk, press('Reveal the truth')); S.told = true; save(); jump('reveal');
  }],
  reveal: ['The reveal', async tk => {
    const end = ending(), who = end.culprit || X.culprit; let named = false;
    Scene.show('chair', { cap: .3 }); await draw(captions('office')); PA.fx.sting(); go.hidden = true; await pause(tk, 1900);
    for (const b of end.reveal) {
      if (b.cue === 'culprit') { Scene.aim({ dim: .5 }); go.hidden = true; PA.fx.roll(2.4); await pause(tk, 2500); Scene.aim({ dim: 0 }); }
      await talk(tk, [b.say]); go.hidden = true;
      if (b.cue === 'culprit') {
        named = true; Scene.show('chair', { dim: .45, soft: .4 }); await draw(`<section class="one">${snap(who, title('guilty', 'slam'))}${captions('one-cap')}</section>`); PA.fx.slam(); Scene.flash(1); Scene.confetti(260); await pause(tk, 3600);
      } else await pause(tk, 800);
    }
    await live(tk, press('To the awards')); jump('awards');
  }],
  awards: ['Awards', async tk => {
    const all = [...P.suspects, ...P.visitors]; Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.awards, true);
    const list = () => { Scene.show('midnight', { soft: .7, dim: .6 }); return draw(`<section class="prizes"><h1 class="brush">The awards</h1>${P.awards.map((a, i) => `<div class="prize"><b>${a}</b><select id="win${i}" aria-label="${a} winner"><option value="">Pick the winner</option>${all.map(p => `<option${S.winners[a] === p.name ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button class="btn go" data-award="${i}">Announce</button></div>`).join('')}</section>`); };
    const show = async i => {
      const a = P.awards[i], w = $('#win' + i).value; if (!w) return $('#win' + i).focus(); S.winners[a] = w; save(); onGo = null; go.hidden = true;
      Scene.show('midnight', { dim: .25 }); await draw(`<section class="doors"><p class="label">The award for</p><h1 class="name">${a}</h1></section>`);
      PA.stop(); await live(tk, PA.one(P.awardSay[a])); PA.fx.roll(2); await pause(tk, 2100);
      await draw(`<section class="one">${snap(w)}<div><p class="label">${a}</p><h1 class="name slam">${esc(w)}</h1></div></section>`);
      PA.fx.fanfare(); Scene.flash(.5); Scene.confetti(320); await pause(tk, 500); PA.one(w + '.'); await live(tk, press('Back to the awards')); await list(); done();
    };
    const done = async () => { await live(tk, press('Close the case')); Scene.show('office'); await draw(captions('office')); await talk(tk, P.say.awardsEnd); jump('party'); };
    stage.onclick = e => { const b = e.target.closest('[data-award]'); if (b && tk === token) show(+b.dataset.award); };
    await list(); done();
  }],
  party: ['Party until midnight', async tk => {
    Scene.show('midnight'); until = T('midnight'); go.hidden = true;
    await draw(`<section class="party"><p class="brush" id="cue">Next stop, 1987</p><div class="dg" data-until></div></section>`);
  }],
  midnight: ['Midnight', async tk => {
    Scene.show('midnight', { cut: 1 }); until = null; go.hidden = true; PA.fx.pop(); PA.fx.fanfare(); Scene.flash(1.2); Scene.confetti(420); [700, 1800, 3200, 5200, 8200, 12000].forEach((t, i) => setTimeout(() => tk === token && Scene.confetti(200, i > 1 ? 'rain' : ''), t));
    await draw(`<section class="doors">${title('1987', 'slam')}<p class="label rise" id="cue">Champagne first. Fries at ten past.</p></section>`);
    await pause(tk, 3200); await live(tk, PA.say(P.say.midnight, () => {}));
  }]
};
const fitSheet = () => { // a long exhibit shrinks until paper and caption both fit above the buttons
  const p = $('#stage .sheet'), box = $('.exhibit'), room = stage.clientHeight - parseFloat(getComputedStyle(stage).paddingTop) - parseFloat(getComputedStyle(stage).paddingBottom) - 24; if (!p) return;
  for (let z = 1; z > .5 && box.offsetHeight > room; z -= .04) p.style.zoom = z;
};
const evidence = () => `<div class="chips">${X.exhibits.map((e, i) => `<button class="chip" data-ex="${i}">Exhibit ${esc(e.id)}</button>`).join('')}</div>`;
const sheet = e => `<section class="exhibit"><div class="sheet ${esc(e.kind)}${e.lines.join('').length > 420 ? ' dense' : ''}"><span class="tag">Exhibit ${esc(e.id)}</span><h2>${esc(e.title)}</h2>${e.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></section>`;

function jump(id) {
  token++; PA.stop(); PA.dj.stop(); onGo = null; dueAt = null; until = null; stage.onclick = null; voiceBtn.hidden = true; if (id !== 'doors' && id !== 'act1') Scene.curtain(true, 1.6);
  if (id === 'doors' || id === 'act1') S.known = false; if (id === 'doors') S.cued = {};
  S.at = id; save(); bar.hidden = false; scenes[id][1](token);
}
go.onclick = () => onGo?.();
voiceBtn.onclick = () => { voiceBtn.textContent = PA.pause() ? 'Resume' : 'Pause'; };

/* clock: countdowns, due buttons, party reminders */
let lastSec = -1;
setInterval(() => {
  if (!P) return; const t = now(), sec = Math.floor(t / 1000); if (sec === lastSec) return; lastSec = sec;
  const e = $('[data-until]');
  if (e && until) {
    const ms = until - t;
    if (S.at === 'party') {
      const s = Math.ceil(ms / 1000); if (ms <= 0) return jump('midnight');
      if (s <= 10) { e.className = 'dg last'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; $('#cue').hidden = true; digits(e, String(s)); PA.fx.tick(); PA.one(['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][s - 1] + '.'); }
      else { digits(e, s <= 60 ? String(s) : left(ms)); cue(t >= T('champagne') && s > 25 ? 'champagne' : t >= T('friesIn') && s > 25 ? 'friesIn' : ''); }
    } else digits(e, ms > 0 ? left(ms) : 'Now!');
  }
  if (S.at === 'midnight' && t >= T('friesOut') && t < T('friesOut') + 36e5) cue('friesOut');
  if (dueAt && t >= dueAt && onGo) { go.classList.add('due'); if (!chimed) { chimed = true; PA.fx.chime(); if (S.auto) setTimeout(() => dueAt && onGo?.(), 4000); } }
}, 200);

const CUE = { friesIn: 'Fries go in the oven!', champagne: 'Pour the champagne!', friesOut: 'The fries are ready!' };
function cue(k) { // kitchen reminders: on screen, and announced once
  const c = $('#cue'); if (!k || !c) return; if (c.textContent !== CUE[k]) c.textContent = CUE[k]; S.cued ||= {}; if (S.cued[k]) return; S.cued[k] = 1; save();
  const tk = token; PA.fx.chime(); setTimeout(() => tk === token && PA.say(P.say[k], () => {}), 2700);
}

/* overlays */
document.addEventListener('click', e => {
  const x = e.target.closest('[data-ex]'); if (x) return pop(sheet(X.exhibits[+x.dataset.ex]));
  if (e.target.id === 'hint') hint();
});
function pop(html, wide) { menu.innerHTML = `<div class="in">${html}<div class="row"><button class="btn go" data-close>Close</button></div></div>`; if (!menu.open) menu.showModal(); }
function hint() {
  const n = Math.min(S.hints, 2);
  menu.innerHTML = `<div class="in"><h2>Hint ${n + 1} of 3</h2><p>Everyone in the room will hear it. Sure?</p><div class="row"><button class="btn go" id="hintYes">Yes, tell us</button><button class="btn" data-close>Not yet</button></div></div>`; menu.showModal();
  $('#hintYes').onclick = () => { S.hints = Math.max(S.hints, n + 1); save(); pop(`<h2>Hint ${n + 1}</h2><p id="hintLine" style="font-size:clamp(20px,2.4vw,32px)">${esc(X.hints[n].join(' '))}</p>`); if (PA.opt.on) { PA.fx.chime(); setTimeout(() => menu.open && PA.say(X.hints[n], () => {}), 2700); } const h = $('#hint'); if (h) h.textContent = S.hints < 3 ? `Give us hint ${S.hints + 1} of 3` : 'Repeat the last hint'; };
}
menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('[data-close]')) menu.close(); });
menu.addEventListener('close', () => { if (menu.open) return; if ($('#hintLine')) PA.stop(); menu.innerHTML = ''; });
function openMenu() {
  menu.innerHTML = `<div class="in">
  <section><h2>Who's here</h2><p class="note" style="margin-bottom:10px">Tap to switch. The PA speaks for anyone who isn't here.</p><div class="row">${P.suspects.map(tog).join('')}</div><p class="note" style="margin:14px 0 8px">Visitors: switch on as they arrive</p><div class="row">${P.visitors.map(tog).join('')}</div></section>
  <section><h2>Go to</h2><div class="row">${Object.entries(scenes).map(([k, s]) => `<button class="tog${k === S.at ? ' now' : ''}" data-go="${k}">${s[0]}</button>`).join('')}</div><p class="note" id="sure" role="status"></p></section>
  <section><h2>Voice</h2><div class="row"><button class="tog" id="vOn" aria-pressed="${PA.opt.on}">PA speaks aloud</button><button class="tog" id="vTest">Test the sound</button></div>
  <div class="row" style="margin-top:12px"><label>Loudspeaker effect<input id="vPa" type="range" min="0" max="1" step=".05" value="${PA.opt.pa}"></label><label>Age, younger to older<input id="vRate" type="range" min=".82" max="1.06" step=".02" value="${1.88 - PA.opt.rate}"></label><label>Volume<input id="vVol" type="range" min=".1" max="1.6" step=".05" value="${PA.opt.vol}"></label></div></section>
  <section><h2>Clock</h2><div class="row"><button class="tog" id="auto" aria-pressed="${S.auto}">Start each act automatically</button></div>
  <div class="row" style="margin-top:12px"><label>Rehearse: pretend it's this time on the night<input id="fake" type="time" value="19:35"></label><button class="btn" id="fakeOn">Rehearse</button><button class="btn" id="fakeOff"${S.offset ? '' : ' hidden'}>Use the real time</button><button class="btn" id="reset">Start over</button></div><p class="note" style="margin-top:10px">Page time: ${clock(now())}${S.offset ? ' (rehearsal)' : ''}</p></section>
  <div class="row"><button class="btn go" data-close>Close</button></div></div>`;
  menu.showModal(); let sure = null;
  const keepV = () => { S.voice = { ...PA.opt }; save(); };
  menu.querySelectorAll('[data-who]').forEach(b => b.onclick = () => flip(b));
  menu.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const id = b.dataset.go, ids = Object.keys(scenes), risky = ids.indexOf(id) > ids.indexOf(S.at) + 1 || (id === 'reveal' && !S.told);
    if (risky && sure !== id) { sure = id; $('#sure').textContent = `That skips ahead and may give things away. Tap "${scenes[id][0]}" again to go.`; return; }
    menu.close(); jump(id);
  });
  $('#vOn').onclick = e => { PA.opt.on = !PA.opt.on; e.currentTarget.setAttribute('aria-pressed', PA.opt.on); keepV(); };
  $('#vTest').onclick = () => { PA.fx.chime(); setTimeout(() => PA.say(P.say.test, () => {}), 2700); };
  const dial = (id, k, f = v => v) => { $(id).oninput = e => { PA.opt[k] = f(+e.target.value); PA.tune(); keepV(); }; }; dial('#vPa', 'pa'); dial('#vVol', 'vol'); dial('#vRate', 'rate', v => 1.88 - v);
  $('#auto').onclick = e => { S.auto = !S.auto; e.currentTarget.setAttribute('aria-pressed', S.auto); save(); };
  $('#fakeOn').onclick = () => { S.offset = when($('#fake').value) - Date.now(); save(); menu.close(); jump(S.at); };
  $('#fakeOff').onclick = () => { S.offset = 0; save(); menu.close(); jump(S.at); };
  $('#reset').onclick = e => { if (e.currentTarget.dataset.sure) { S = { ...S, at: 'doors', offset: 0, hints: 0, winners: {}, told: false, known: false, cued: {} }; save(); menu.close(); jump('doors'); } else { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'Tap again to start over'; } };
}
$('#menuBtn').onclick = openMenu;

/* keep the screen awake */
let lockW; const awake = async () => { try { lockW = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && P && awake());

/* unlock: one password opens the script, the pictures and the recordings */
async function open(pw, note) {
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), D = window.MAYHEM_DATA;
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.trim().toLowerCase()), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(D.salt), iterations: D.iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const dec = u => crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12));
  const c = JSON.parse(new TextDecoder().decode(await dec(b(D.data)))); let got = 0;
  const fetchAll = async f => { const r = await fetch(f); if (!r.ok) throw new Error('load'); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; note(`Setting up the gym… ${Math.min(99, Math.round(got / D.size * 100))}%`); } const u = new Uint8Array(n); let at = 0; for (const p of parts) { u.set(p, at); at += p.length; } return dec(u); };
  try { [c.picData, c.clipData] = await Promise.all(['pictures.bin', 'voice.bin'].map(fetchAll)); } catch (e) { c.failed = true; }
  return c;
}
function lock() {
  stage.innerHTML = `<form class="lock"><h1>Hall pass</h1><p>Authorized party staff only</p><input id="pass" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password" autocapitalize="off"><button class="btn go">Let me in</button><output></output></form>`;
  const f = $('.lock'); $('#pass').value = store.get('pass') || '';
  f.onsubmit = async e => {
    e.preventDefault(); PA.unlock(); const o = f.querySelector('output'), pw = $('#pass').value, b = f.querySelector('button'); o.textContent = 'Checking…'; b.disabled = true;
    let c; try { c = await open(pw, t => o.textContent = t); } catch { b.disabled = false; o.textContent = window.crypto?.subtle ? 'Nope. Back to class.' : 'This page needs https to unlock.'; return; }
    if (c.failed) { b.disabled = false; o.textContent = "The pictures didn't load. Check the wifi and try again."; return; }
    P = c.public; X = c.sealed; store.set('pass', pw);
    for (const [n, [at, len]] of Object.entries(c.pics)) IMG[n] = URL.createObjectURL(new Blob([c.picData.slice(at, at + len)], { type: 'image/webp' }));
    document.documentElement.style.setProperty('--digits', `url(${IMG.digits})`); PA.load({ index: c.clips, data: c.clipData });
    await Promise.all(['crime', 'office', 'velvet', 'chair', 'midnight'].map(n => Scene.load(n, IMG[n])));
    for (const v of P.visitors) if (!(v.name in S.away)) S.away[v.name] = true;
    { const { on, pa, rate, vol } = S.voice || {}; if (pa !== undefined) Object.assign(PA.opt, { on, pa, rate, vol }); } PA.tune(); awake(); jump(scenes[S.at] ? S.at : 'doors');
  };
}
Scene.load('tinsel', 'img/tinsel.webp'); lock();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
