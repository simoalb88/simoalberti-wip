// The Voice of the PA. Every line is a recording; this plays it through a school loudspeaker in a big gym:
// microphone click and hum, a small horn speaker, a little overload, slap-back and the room itself.
const PA = (() => {
  let ac, bus, vin, dirty, ana, rig, run = 0, paused = false, wake = null, src = null, hum = null, humOff = 0, clips = {}, cache = new Map(), music = null, buf = new Uint8Array(512);
  const opt = { on: true, pa: .55, rate: .92, vol: 1 };
  function ctx() {
    if (!ac) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iPad: play even in silent mode
      ac = new (window.AudioContext || window.webkitAudioContext)(); build();
    }
    if (ac.state !== 'running' && !paused) ac.resume(); return ac;
  }
  const node = (k, o = {}, c = ac) => { const n = c['create' + k](); for (const i in o) n[i]?.value !== undefined ? n[i].value = o[i] : n[i] = o[i]; return n; };
  const chain = (...n) => (n.reduce((a, b) => (a.connect(b), b)), n[n.length - 1]);
  function speaker(c) { // everything between the microphone and the back wall of the gym
    const N = (k, o) => node(k, o, c), F = (type, frequency, Q = .7, gain = 0) => N('BiquadFilter', { type, frequency, Q, gain }), r = {};
    r.bus = N('Gain'); chain(r.bus, N('DynamicsCompressor', { threshold: -8, knee: 6, ratio: 12, attack: .003, release: .14 }), c.destination); r.vin = N('Gain');
    r.clean = N('Gain'); chain(r.vin, F('highshelf', 2000, .7, 4), r.clean, r.bus);
    const n = 2048, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; curve[i] = Math.tanh(2.1 * x + .16) - .158; }
    const horn = chain(r.vin, N('Gain', { gain: .85 }), F('highpass', 430, .8), F('highpass', 330, .6), F('highshelf', 1300, .7, 9), F('peaking', 1900, 1, 3), N('WaveShaper', { curve, oversample: '2x' }), F('peaking', 2600, 1.8, 4), F('lowpass', 4300, .8), F('lowpass', 5200, .6), F('highpass', 250));
    r.dirty = N('Gain'); chain(horn, r.dirty, r.bus);
    r.slap = N('Gain'); horn.connect(r.slap); for (const [d, g] of [[.079, .3], [.163, .16], [.251, .08]]) chain(r.slap, N('Delay', { delayTime: d }), F('lowpass', 2300), N('Gain', { gain: g }), r.bus);
    const len = Math.floor(c.sampleRate * 1.7), ir = c.createBuffer(2, len, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < len; i++) { const s = i / c.sampleRate; y += ((Math.random() * 2 - 1) - y) * (.65 * Math.exp(-s * 1.4) + .06); d[i] = y * Math.exp(-s * 4.2) * Math.min(1, i / 500); } }
    r.room = N('Gain'); chain(horn, N('Convolver', { buffer: ir }), r.room, r.bus); return r;
  }
  function build() { rig = speaker(ac); ({ bus, vin, dirty } = rig); ana = node('Analyser', { fftSize: 512, smoothingTimeConstant: .5 }); vin.connect(ana); tune(); }
  function tune(r = rig, v = opt.vol) { if (!r) return; const k = opt.pa; r.clean.gain.value = 1.2 * (1 - k) ** 1.3; r.dirty.gain.value = .9 * Math.min(1, k * 1.5); r.slap.gain.value = k * k * .75; r.room.gain.value = k * k * .42; r.bus.gain.value = v * .85; }

  const tone = (f, at, len, type = 'sine', vol = .25, to, dest) => {
    const c = ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(dest || bus); o.start(t); o.stop(t + len + .05);
  };
  const hiss = (at, len, vol, freq, to, dest, Q = 1.4) => {
    const c = ctx(), b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0), t = c.currentTime + at; for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(dest || bus); s.start(t);
  };
  const fx = {
    chime() { ctx(); [[587.3, 0], [740, .5], [880, 1], [587.3, 1.5]].forEach(([f, a]) => { [[1, .2, 1.9], [2.76, .05, .8], [5.4, .02, .35], [.5, .04, 1.5]].forEach(([m, v, l]) => tone(f * m, a, l, 'sine', v)); tone(f, a, 1.2, 'sine', .28, null, vin); }); },
    clunk() { ctx(); hiss(0, .05, 1, 900); tone(120, 0, .22, 'triangle', .9, 44); hiss(.09, .03, .4, 2600); tone(118, .02, 1.6, 'sawtooth', .025); }, // a stage light switching on
    slam() { ctx(); tone(130, 0, .5, 'triangle', 1, 30); hiss(0, .22, 1, 420, 120); hiss(.01, .9, .16, 1800, 500); },
    sting() { ctx(); [73.4, 110, 146.8, 174.6, 220, 277.2].forEach((f, i) => { tone(f, 0, 2.6, 'sawtooth', .075); tone(f * 1.006, 0, 2.4, 'sawtooth', .05); }); tone(55, 0, 2.2, 'triangle', .7, 36); hiss(0, 1.6, .22, 5200, 1500); },
    tick() { ctx(); tone(1150, 0, .05, 'square', .06); hiss(0, .03, .5, 3200); }, buzz() { ctx(); tone(155, 0, .8, 'sawtooth', .22); tone(164, 0, .8, 'square', .12); },
    roll(sec = 2.2) { ctx(); for (let i = 0, n = sec * 17; i < n; i++) hiss(i / 17 + Math.random() * .008, .09, .12 + .3 * i / n, 260 + (i % 2) * 40, null, null, .8); hiss(sec, .9, .5, 6200, 3800); tone(100, sec, .4, 'triangle', .8, 45); },
    fanfare() { ctx(); [[392, 0, .16], [392, .18, .1], [392, .3, .1], [523.3, .42, .3], [659.3, .74, .3], [784, 1.06, 1.3]].forEach(([f, a, l]) => { tone(f, a, l, 'sawtooth', .11); tone(f * 1.004, a, l, 'square', .05); tone(f / 2, a, l, 'sawtooth', .08); }); hiss(1.06, 1.3, .3, 6500, 4000); },
    pop() { ctx(); hiss(0, .07, 1, 700); tone(210, 0, .12, 'sine', .8, 60); hiss(.05, .7, .14, 5200, 2600); }
  };

  /* Dez's set: two bars of disco, rendered once so the record can be dragged to a stop */
  async function groove() {
    ctx(); const bpm = 118, q = 60 / bpm, L = q * 8, R = 44100, o = new OfflineAudioContext(2, Math.floor(L * R), R), out = o.createDynamicsCompressor(); out.connect(o.destination);
    const nz = o.createBuffer(1, R, R); { const d = nz.getChannelData(0); for (let i = 0; i < R; i++) d[i] = Math.random() * 2 - 1; }
    const env = (t, l, v) => { const g = o.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + l); g.connect(out); return g; };
    const os = (f, t, l, v, ty, to, lp) => { const x = o.createOscillator(); x.type = ty; x.frequency.setValueAtTime(f, t); if (to) x.frequency.exponentialRampToValueAtTime(to, t + l); const g = env(t, l, v); if (lp) { const k = o.createBiquadFilter(); k.frequency.setValueAtTime(lp * 3, t); k.frequency.exponentialRampToValueAtTime(lp, t + l); k.Q.value = 5; x.connect(k).connect(g); } else x.connect(g); x.start(t); x.stop(t + l + .02); };
    const no = (t, l, v, f, ty = 'highpass') => { const s = o.createBufferSource(); s.buffer = nz; const k = o.createBiquadFilter(); k.type = ty; k.frequency.value = f; s.connect(k).connect(env(t, l, v)); s.start(t, Math.random() * .4, l + .02); };
    const root = [110, 110, 87.3, 98];
    for (let i = 0; i < 8; i++) {
      const t = i * q, r = root[i >> 1]; os(150, t, .28, 1, 'sine', 45); no(t, .02, .25, 2500); no(t + q / 2, .16, .3, 7200); no(t + q / 4, .04, .1, 8500); no(t + q * .75, .04, .1, 8500); if (i % 2) { no(t, .2, .5, 1500, 'bandpass'); no(t + .012, .15, .35, 2100, 'bandpass'); }
      for (let e = 0; e < 4; e++) os(r / 2 * (e % 2 ? 2 : 1), t + e * q / 4, q / 4 * .9, .42, 'sawtooth', null, 420);
      if (i % 2 === 0) [2, 2.4, 3, 4].forEach(m => { os(r * m * (i === 4 ? 1.0 : 1), t + q * .75, .3, .07, 'sawtooth', null, 2600); os(r * m * 1.007, t + q * 1.5, .16, .06, 'sawtooth', null, 2600); });
    }
    return o.startRendering();
  }
  const dj = {
    async start() { this.stop(); const b = await (dj.buf ||= groove()), s = ctx().createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = .6; s.connect(g).connect(bus); s.start(); music = { s, g }; },
    scratch() { if (!music) return hiss(0, .3, .8, 3000, 300); const t = ac.currentTime, { s, g } = music; s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(1.5, t + .09); s.playbackRate.exponentialRampToValueAtTime(.05, t + 1.05); g.gain.setValueAtTime(.6, t + .8); g.gain.linearRampToValueAtTime(0, t + 1.05); s.stop(t + 1.1); music = null; hiss(0, .14, .6, 900, 3800); hiss(.16, .5, .4, 3200, 250); },
    stop() { if (music) { try { music.s.stop(); } catch {} music = null; } }
  };

  /* speech */
  const mic = on => { // the key on the desk microphone: a click, then a faint hum for as long as it is held
    clearTimeout(humOff);
    if (on && !hum) { ctx(); hiss(0, .03, .7, 1900, null, vin); tone(190, 0, .06, 'square', .25, 80, vin); const g = node('Gain', { gain: 0 }), o = node('Oscillator', { type: 'sawtooth', frequency: 120 }), b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .5; const s = node('BufferSource', { buffer: b, loop: true }); const og = node('Gain', { gain: .16 }); o.connect(og).connect(g); s.connect(g); chain(g, dirty); g.gain.linearRampToValueAtTime(.014, ac.currentTime + .08); o.start(); s.start(); hum = { stop() { o.stop(); s.stop(); g.disconnect(); } }; }
    if (!on && hum) humOff = setTimeout(() => { hum?.stop(); hum = null; hiss(0, .03, .6, 1500, null, vin); tone(150, 0, .05, 'square', .2, 70, vin); }, 380);
  };
  const clip = t => { const c = clips.index?.[t]; if (!c) return Promise.resolve(null); if (!cache.has(t)) { cache.set(t, ctx().decodeAudioData(clips.data.slice(c[0], c[0] + c[1])).catch(() => null)); if (cache.size > 40) cache.delete(cache.keys().next().value); } return cache.get(t); };
  const wait = (ms, id) => new Promise(r => { let left = ms; const t = setInterval(() => { if (id !== run || (!paused && (left -= 50) <= 0)) { clearInterval(t); r(); } }, 50); });
  const play = b => new Promise(done => { const s = src = ctx().createBufferSource(); s.buffer = b; s.playbackRate.value = opt.rate; s.connect(vin); s.onended = () => { if (src === s) src = null; done(); }; s.start(ac.currentTime + .03); });
  (function meter() { requestAnimationFrame(meter); if (!ana) return; if (!src) return Scene.level(0); ana.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; const l = Math.min(1, Math.sqrt(s / buf.length) / 26); Scene.level(l); document.documentElement.style.setProperty('--lvl', l.toFixed(3)); })();

  return {
    opt, fx, dj, tune: () => tune(), get paused() { return paused; }, get speaking() { return !!src; },
    load(c) { clips = c; }, has: t => !!clips.index?.[t], unlock() { const c = ctx(), s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); },
    stop() { run++; if (paused) { paused = false; ac?.resume(); } const s = src; src = null; try { s?.stop(); } catch {} mic(false); wake?.(); wake = null; },
    pause() { paused = !paused; paused ? ac?.suspend() : ac?.resume(); return paused; },
    tap() { if (wake) { wake(); wake = null; return true; } return false; },
    async render(texts) { // the same effect, written to a buffer instead of the speakers, for checking and sharing
      const bufs = (await Promise.all(texts.flatMap(splitLine).map(clip))).filter(Boolean), dur = bufs.reduce((s, b) => s + b.duration / opt.rate + .42, 2.2), c = new OfflineAudioContext(1, Math.ceil(dur * 44100), 44100), r = speaker(c); tune(r, 1);
      let at = .15; for (const b of bufs) { const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = opt.rate; s.connect(r.vin); s.start(at); at += b.duration / opt.rate + .42; } return c.startRendering();
    },
    async one(t) { const b = opt.on && await clip(t); if (b) { mic(true); await play(b); mic(false); } }, // a short interjection, no caption
    // Shows and speaks each piece. With the voice off, waits for a tap so a person can read it aloud.
    async say(lines, show) {
      this.stop(); const id = run, list = lines.flatMap((l, i) => splitLine(l).map((t, k, a) => ({ t, end: k === a.length - 1 }))); if (opt.on) { ctx(); mic(true); await wait(200, id); }
      for (const [i, { t, end }] of list.entries()) {
        if (id !== run) return false;
        const b = opt.on ? await clip(t) : null; if (id !== run) return false; if (opt.on && list[i + 1]) clip(list[i + 1].t);
        show(t, b ? b.duration / opt.rate : opt.on ? t.length * .06 : 0);
        if (!opt.on) await new Promise(r => wake = r); else if (b) { await play(b); await wait(end ? 520 : 210, id); } else await wait(1100 + t.length * 62, id);
      }
      if (id === run) mic(false); return id === run;
    }
  };
})();
