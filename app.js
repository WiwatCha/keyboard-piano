/* Keyboard Piano — computer keyboard, touch and MIDI. No dependencies. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);

  /* ---------------- text (Thai / English) ---------------- */
  const T = {
    th: {
      title: 'เปียโน', octave: 'อ็อกเทฟ', sustain: 'ค้างเสียง', install: 'ติดตั้งแอป',
      startTitle: 'แตะเพื่อเริ่มเล่น', startSub: 'หรือกดปุ่มใดก็ได้บนคีย์บอร์ด',
      loading: (p) => `กำลังโหลดเสียงเปียโน… ${p}%`, loaded: 'เสียงพร้อมแล้ว',
      hint: 'คีย์ขาว = แถว <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> … <kbd>L</kbd> <kbd>;</kbd> <kbd>\'</kbd> · <kbd>H</kbd> = Middle C · คีย์ดำ = แถว <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>T</kbd> <kbd>U</kbd> <kbd>I</kbd> <kbd>P</kbd> <kbd>[</kbd> <kbd>]</kbd><br>' +
            '<kbd>←</kbd> <kbd>→</kbd> เปลี่ยนอ็อกเทฟ · กด <kbd>Space</kbd> ค้างไว้ = ค้างเสียง (เหมือนแป้นเหยียบ)',
      hintTouch: 'แตะหรือลากนิ้วบนคีย์เพื่อเล่น · ใช้ ◀ ▶ เปลี่ยนอ็อกเทฟ',
      rotate: 'หมุนจอเป็นแนวนอนจะเล่นได้สะดวกขึ้น',
      midiTitle: 'เชื่อมต่อคีย์บอร์ด MIDI',
      midiNone: 'ยังไม่พบคีย์บอร์ด MIDI — เสียบสายแล้วจะเชื่อมต่อให้เอง',
      midiOn: (n) => `เชื่อมต่อ MIDI แล้ว: ${n}`,
      midiOff: (n) => `ถอด MIDI แล้ว: ${n}`,
      midiNo: 'เบราว์เซอร์นี้ไม่รองรับ MIDI — ใช้ Chrome หรือ Edge บนคอมพิวเตอร์',
      midiDenied: 'ไม่ได้รับอนุญาตให้ใช้ MIDI — กดอนุญาตในแถบที่อยู่ของเบราว์เซอร์',
      offline: '✓ ใช้งานออฟไลน์ได้', latency: (ms) => `ดีเลย์เสียง ~${ms} ms`,
    },
    en: {
      title: 'Piano', octave: 'Octave', sustain: 'Sustain', install: 'Install app',
      startTitle: 'Tap to start playing', startSub: 'or press any key on your keyboard',
      loading: (p) => `Loading piano sound… ${p}%`, loaded: 'Sound ready',
      hint: 'White keys = <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> … <kbd>L</kbd> <kbd>;</kbd> <kbd>\'</kbd> row · <kbd>H</kbd> = middle C · Black keys = <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>T</kbd> <kbd>U</kbd> <kbd>I</kbd> <kbd>P</kbd> <kbd>[</kbd> <kbd>]</kbd> row<br>' +
            '<kbd>←</kbd> <kbd>→</kbd> change octave · Hold <kbd>Space</kbd> = sustain pedal',
      hintTouch: 'Tap or slide your finger across the keys · Use ◀ ▶ to change octave',
      rotate: 'Turn your screen sideways for more keys',
      midiTitle: 'Connect a MIDI keyboard',
      midiNone: 'No MIDI keyboard found yet — plug one in and it connects automatically',
      midiOn: (n) => `MIDI connected: ${n}`,
      midiOff: (n) => `MIDI disconnected: ${n}`,
      midiNo: 'This browser has no MIDI support — use Chrome or Edge on a computer',
      midiDenied: 'MIDI permission was blocked — allow it in the browser address bar',
      offline: '✓ Works offline', latency: (ms) => `Audio latency ~${ms} ms`,
    },
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('piano.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('piano.' + k, JSON.stringify(v)); } catch {} },
  };
  let lang = store.get('lang', 'th');
  const t = (k, ...a) => { const v = T[lang][k]; return typeof v === 'function' ? v(...a) : v; };

  /* ---------------- audio engine ---------------- */
  const SAMPLE_NAMES = ['C', 'Ds', 'Fs', 'A'];
  const SAMPLES = []; // {midi, file}
  for (let o = 0; o <= 8; o++) SAMPLE_NAMES.forEach((n, i) => {
    const midi = 12 * (o + 1) + i * 3;
    if (midi >= 21 && midi <= 108) SAMPLES.push({ midi, file: `samples/${n}${o}.mp3` });
  });
  const buffers = new Map(); // midi -> AudioBuffer

  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC({ latencyHint: 'interactive' });
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch {} } // iOS: play even on silent switch
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor(); // keeps big chords from clipping
  comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  master.connect(comp).connect(ctx.destination);
  let volume = store.get('volume', 80);
  const setVolume = (v) => { volume = v; master.gain.setTargetAtTime((v / 100) ** 2 * 1.2, ctx.currentTime, 0.02); store.set('volume', v); };
  setVolume(volume);

  async function loadSamples() {
    const order = [...SAMPLES].sort((a, b) => Math.abs(a.midi - 60) - Math.abs(b.midi - 60)); // middle first
    let done = 0;
    const bar = $('#progressBar'), txt = $('#loadText');
    const tick = () => {
      const p = Math.round((done / order.length) * 100);
      bar.style.width = p + '%';
      txt.textContent = done === order.length ? t('loaded') : t('loading', p);
      if (done === order.length) setStatus('');
    };
    tick();
    let i = 0;
    const worker = async () => {
      while (i < order.length) {
        const s = order[i++];
        try {
          const res = await fetch(s.file);
          const data = await res.arrayBuffer();
          const buf = await new Promise((ok, bad) => ctx.decodeAudioData(data, ok, bad));
          buffers.set(s.midi, buf);
        } catch (e) { console.warn('sample failed', s.file, e); }
        done++; tick();
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  function nearestSample(note) {
    let best = null, bd = 1e9;
    for (const m of buffers.keys()) { const d = Math.abs(m - note); if (d < bd || (d === bd && m > best)) { bd = d; best = m; } }
    return best;
  }

  const voices = new Map(); // note -> voice
  const MAX_VOICES = 64;
  const pedal = { kbd: false, midi: false, latch: false };
  const pedalDown = () => pedal.kbd || pedal.midi || pedal.latch;

  function noteOn(note, vel = 0.8) {
    if (note < 21 || note > 108) return;
    start();
    const now = ctx.currentTime;
    const old = voices.get(note);
    if (old) release(old, 0.03); // re-strike the same string
    if (voices.size >= MAX_VOICES) release(voices.values().next().value, 0.02);

    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1500 + 17000 * vel * vel; // softer = darker
    const amp = 0.15 + 0.85 * vel ** 1.6;
    let src;
    const s = nearestSample(note);
    if (s !== null) {
      src = ctx.createBufferSource();
      src.buffer = buffers.get(s);
      src.playbackRate.value = 2 ** ((note - s) / 12);
      g.gain.setValueAtTime(amp, now);
    } else { // fallback tone while samples are still loading
      src = ctx.createOscillator();
      src.type = 'triangle';
      src.frequency.value = 440 * 2 ** ((note - 69) / 12);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(amp * 0.5, now + 0.005);
      g.gain.setTargetAtTime(0, now + 0.01, 0.6);
      src.stop(now + 4);
    }
    src.connect(f).connect(g).connect(master);
    src.start(now);
    const v = { note, src, g, held: true };
    src.onended = () => { g.disconnect(); if (voices.get(note) === v) voices.delete(note); };
    voices.set(note, v);
    setKeyDown(note, true);
  }

  function noteOff(note) {
    const v = voices.get(note);
    setKeyDown(note, false);
    if (!v) return;
    v.held = false;
    if (!pedalDown()) release(v);
  }

  function release(v, tau = 0.09) {
    const now = ctx.currentTime;
    const gp = v.g.gain;
    if (gp.cancelAndHoldAtTime) gp.cancelAndHoldAtTime(now);
    else { gp.cancelScheduledValues(now); gp.setValueAtTime(gp.value, now); }
    gp.setTargetAtTime(0, now, tau);
    try { v.src.stop(now + tau * 10); } catch {}
    if (voices.get(v.note) === v) voices.delete(v.note);
    if (!v.held) setKeyDown(v.note, false);
  }

  function setPedal(which, on) {
    pedal[which] = on;
    const any = pedalDown();
    $('#sustainBtn').classList.toggle('on', any);
    $('#sustainBtn').setAttribute('aria-pressed', String(any));
    if (!any) for (const v of [...voices.values()]) if (!v.held) release(v, 0.12);
  }

  /* ---------------- start (audio unlock) ---------------- */
  let started = false;
  function start() {
    if (ctx.state !== 'running') ctx.resume();
    if (started) return;
    started = true;
    $('#start').classList.add('hide');
    setTimeout(() => { $('#start').hidden = true; }, 300);
    setTimeout(showLatency, 600);
    if (buffers.size < SAMPLES.length) setStatus($('#loadText').textContent);
  }
  function showLatency() {
    const ms = Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000);
    if (ms > 0) $('#latency').textContent = t('latency', ms);
  }

  /* ---------------- on-screen keys ---------------- */
  // Piano-like layout: home row = white keys (H = middle C), row above = black keys sitting between them.
  // W, Y and O stay silent: they are the gaps where a real piano has no black key (E–F and B–C).
  const KEYMAP = {
    KeyA: -8, KeyS: -7, KeyD: -5, KeyF: -3, KeyG: -1, KeyH: 0, KeyJ: 2, KeyK: 4, KeyL: 5, Semicolon: 7, Quote: 9, Enter: 11, // E3 … B4
    KeyQ: -9, KeyE: -6, KeyR: -4, KeyT: -2, KeyU: 1, KeyI: 3, KeyP: 6, BracketLeft: 8, BracketRight: 10,                   // D♯3 … A♯4
  };
  const CODE_LABEL = { Semicolon: ';', Quote: "'", Enter: '↵', BracketLeft: '[', BracketRight: ']' };
  const label = (code) => CODE_LABEL[code] || code.replace(/^Key/, '');
  const codeOffset = new Map(Object.entries(KEYMAP));

  const MIN_BASE = 36, MAX_BASE = 84; // note on H: C2..C6
  let base = store.get('midC', 60);     // H = middle C (C4)
  const isBlack = (n) => [1, 3, 6, 8, 10].includes(n % 12);
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const noteName = (n) => NAMES[n % 12] + (Math.floor(n / 12) - 1);

  const keysEl = $('#keys');
  const keyEls = new Map();
  const downNotes = new Set();

  function whiteCountForWidth() {
    const w = keysEl.clientWidth || window.innerWidth;
    const coarse = matchMedia('(pointer: coarse)').matches;
    return Math.max(7, Math.min(22, Math.floor(w / (coarse ? 46 : 30))));
  }

  function render() {
    const W = whiteCountForWidth();
    const notes = [];
    let whites = 0;
    // start so the mapped keys (E below … B above H) sit in the middle of what fits on screen
    const whitesDown = (n, k) => { while (k > 0) { n--; if (!isBlack(n)) k--; } return n; };
    // mapped whites run E (A key) … B (Enter) = 12 keys; centre them, or start near H on small screens
    const first = W >= 12 ? whitesDown(base - 8, Math.floor((W - 12) / 2)) : W >= 8 ? base - 5 : base;
    for (let n = first; whites < W && n <= 108; n++) { notes.push(n); if (!isBlack(n)) whites++; }
    const labels = new Map();
    for (const [c, off] of codeOffset) labels.set(base + off, label(c));

    keysEl.textContent = '';
    keyEls.clear();
    const ww = 100 / whites;
    let wi = 0;
    for (const n of notes) {
      const el = document.createElement('div');
      el.className = 'key ' + (isBlack(n) ? 'black' : 'white');
      el.dataset.note = n;
      const kl = labels.get(n);
      el.innerHTML = (kl ? `<span class="kl">${kl}</span>` : '') + (n % 12 === 0 ? `<span class="nn${n === base ? ' mid' : ''}">${noteName(n)}</span>` : '');
      if (isBlack(n)) { el.style.left = `calc(${wi * ww}% - ${ww * 0.31}% + 2px)`; el.style.width = `${ww * 0.62}%`; }
      else wi++;
      if (downNotes.has(n)) el.classList.add('down');
      keysEl.appendChild(el);
      keyEls.set(n, el);
    }
    $('#octLabel').textContent = noteName(base);
  }

  function setKeyDown(n, on) {
    if (on) downNotes.add(n); else downNotes.delete(n);
    const el = keyEls.get(n);
    if (el) el.classList.toggle('down', on);
  }

  function shiftOctave(d) {
    const nb = Math.max(MIN_BASE, Math.min(MAX_BASE, base + d * 12));
    if (nb === base) return;
    base = nb; store.set('midC', base); render();
  }

  /* ---------------- computer keyboard ---------------- */
  const pressed = new Map(); // code -> note (so octave changes never leave stuck notes)
  const isFormField = (el) => el && (el.tagName === 'INPUT' && el.type !== 'range' || el.tagName === 'TEXTAREA');

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isFormField(e.target)) return;
    document.body.classList.add('has-kbd');
    const code = e.code;
    if (code === 'Space') { e.preventDefault(); start(); if (!e.repeat) setPedal('kbd', true); return; }
    if (code === 'ArrowLeft' || code === 'ArrowDown') { e.preventDefault(); start(); if (!e.repeat) shiftOctave(-1); return; }
    if (code === 'ArrowRight' || code === 'ArrowUp') { e.preventDefault(); start(); if (!e.repeat) shiftOctave(1); return; }
    const off = codeOffset.get(code);
    if (off === undefined) { if (!started && e.key !== 'Tab') start(); return; }
    e.preventDefault();
    if (e.repeat || pressed.has(code)) return; // ignore OS auto-repeat
    const note = base + off;
    pressed.set(code, note);
    noteOn(note, 0.8);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { setPedal('kbd', false); return; }
    const note = pressed.get(e.code);
    if (note === undefined) return;
    pressed.delete(e.code);
    if (![...pressed.values()].includes(note)) noteOff(note);
  });
  window.addEventListener('blur', () => {
    for (const n of pressed.values()) noteOff(n);
    pressed.clear();
    setPedal('kbd', false);
  });

  /* ---------------- touch / mouse ---------------- */
  const pointers = new Map(); // pointerId -> note
  function keyAt(x, y) {
    const el = document.elementFromPoint(x, y);
    const k = el && el.closest && el.closest('.key');
    return k ? { note: +k.dataset.note, el: k } : null;
  }
  function velFrom(e, el) {
    const r = el.getBoundingClientRect();
    return Math.max(0.35, Math.min(1, 0.45 + 0.6 * ((e.clientY - r.top) / r.height)));
  }
  keysEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const k = keyAt(e.clientX, e.clientY);
    if (!k) return;
    keysEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, k.note);
    noteOn(k.note, velFrom(e, k.el));
  });
  keysEl.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY);
    const cur = pointers.get(e.pointerId);
    if (!k || k.note === cur) return;
    pointers.set(e.pointerId, k.note);
    if (![...pointers.values()].includes(cur)) noteOff(cur);
    noteOn(k.note, velFrom(e, k.el)); // glissando
  });
  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const n = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (![...pointers.values()].includes(n)) noteOff(n);
  };
  keysEl.addEventListener('pointerup', endPointer);
  keysEl.addEventListener('pointercancel', endPointer);
  keysEl.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------------- MIDI ---------------- */
  const midiBtn = $('#midiBtn');
  let midiAccess = null;
  function midiMessage(e) {
    const [st, d1, d2] = e.data;
    const cmd = st & 0xf0;
    if (cmd === 0x90 && d2 > 0) { noteOn(d1, d2 / 127); }
    else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) { noteOff(d1); }
    else if (cmd === 0xb0 && d1 === 64) { setPedal('midi', d2 >= 64); }
    else if (cmd === 0xb0 && (d1 === 120 || d1 === 123)) { for (const v of [...voices.values()]) release(v, 0.05); }
  }
  function refreshMidi(announce) {
    const inputs = [...midiAccess.inputs.values()];
    inputs.forEach((i) => { i.onmidimessage = midiMessage; });
    const names = inputs.map((i) => i.name).join(', ');
    midiBtn.classList.toggle('ok', inputs.length > 0);
    midiBtn.classList.remove('bad');
    midiBtn.title = inputs.length ? t('midiOn', names) : t('midiNone');
    if (announce) setStatus(inputs.length ? t('midiOn', names) : t('midiNone'), 4000);
  }
  async function connectMidi(announce) {
    if (!navigator.requestMIDIAccess) { midiBtn.classList.add('bad'); midiBtn.title = t('midiNo'); if (announce) setStatus(t('midiNo'), 5000); return; }
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      refreshMidi(announce);
      midiAccess.onstatechange = (e) => {
        refreshMidi(false);
        if (e.port.type === 'input') setStatus(t(e.port.state === 'connected' ? 'midiOn' : 'midiOff', e.port.name), 3000);
      };
    } catch (err) {
      midiBtn.classList.add('bad'); midiBtn.title = t('midiDenied');
      if (announce) setStatus(t('midiDenied'), 5000);
    }
  }
  midiBtn.addEventListener('click', () => { start(); connectMidi(true); });
  // Reconnect silently if the user already allowed MIDI before
  if (navigator.permissions && navigator.requestMIDIAccess) {
    navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') connectMidi(false); }).catch(() => {});
  }

  /* ---------------- UI wiring ---------------- */
  let statusTimer;
  function setStatus(msg, ms) {
    clearTimeout(statusTimer);
    $('#status').textContent = msg || '';
    if (ms) statusTimer = setTimeout(() => { $('#status').textContent = ''; }, ms);
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $('#langBtn').textContent = lang === 'th' ? 'EN' : 'ไทย';
    const touchOnly = matchMedia('(hover: none)').matches && !document.body.classList.contains('has-kbd');
    const portrait = innerHeight > innerWidth && innerWidth < 700;
    $('#hint').innerHTML = touchOnly ? t('hintTouch') + (portrait ? '<br>' + t('rotate') : '') : t('hint');
    midiBtn.title = t('midiTitle');
    if (navigator.serviceWorker && navigator.serviceWorker.controller) $('#offline').textContent = t('offline');
    if (started) showLatency();
  }

  $('#langBtn').addEventListener('click', (e) => { lang = lang === 'th' ? 'en' : 'th'; store.set('lang', lang); applyLang(); e.currentTarget.blur(); });
  $('#octDown').addEventListener('click', (e) => { start(); shiftOctave(-1); e.currentTarget.blur(); });
  $('#octUp').addEventListener('click', (e) => { start(); shiftOctave(1); e.currentTarget.blur(); });
  $('#sustainBtn').addEventListener('click', (e) => { start(); setPedal('latch', !pedal.latch); e.currentTarget.blur(); });
  const vol = $('#volume');
  vol.value = volume;
  vol.addEventListener('input', () => setVolume(+vol.value));
  vol.addEventListener('change', () => vol.blur()); // give arrow keys back to the piano
  $('#startBtn').addEventListener('click', start);
  $('#start').addEventListener('pointerdown', (e) => { if (e.target === $('#start')) start(); });

  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; $('#installBtn').hidden = false; });
  $('#installBtn').addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => {});
    deferredInstall = null; $('#installBtn').hidden = true;
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden && started && ctx.state !== 'running') ctx.resume(); });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { render(); applyLang(); }, 120); });
  window.addEventListener('keydown', () => { if (!document.body.dataset.kbdHint) { document.body.dataset.kbdHint = 1; applyLang(); } }, { once: true });

  /* ---------------- offline (service worker) ---------------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
      .then(() => { $('#offline').textContent = t('offline'); }).catch(() => {});
  }

  applyLang();
  render();
  loadSamples();
})();
