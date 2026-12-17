/* ==========================================================================
   A LETTER NEVER SENT — script.js

   Contents
   01. Helpers
   02. Floating dust motes (canvas)
   03. The envelope opening sequence
   04. The letter writing itself (typewriter in "ink")
   05. Piano music (synthesised with the Web Audio API — no audio files)
   06. Paper tilt that follows the pointer
   07. Start-up
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     01. HELPERS
     ------------------------------------------------------------------------ */
  const $  = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover)').matches;

  /** Promise-based pause. With reduced motion every pause becomes almost instant. */
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, prefersReducedMotion ? Math.min(ms, 30) : ms));

  const setStage = (stage) => { document.body.dataset.stage = stage; };


  /* ------------------------------------------------------------------------
     02. FLOATING DUST MOTES
     Soft golden and sepia specks drifting upward through the candlelight.
     Each mote is a pre-rendered glowing sprite, so drawing is cheap.
     ------------------------------------------------------------------------ */
  function initDust() {
    const canvas = $('#dust');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');

    /** Build a small radial-gradient sprite for one colour. */
    const makeSprite = ([r, g, b]) => {
      const size = 48;
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = size;
      const sctx = sprite.getContext('2d');
      const grad = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.3, `rgba(${r},${g},${b},.55)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, size, size);
      return sprite;
    };

    const sprites = {
      gold:  makeSprite([236, 196, 104]),
      cream: makeSprite([255, 242, 210]),
      sepia: makeSprite([96, 60, 28])
    };
    const kinds = ['gold', 'gold', 'cream', 'cream', 'sepia'];

    let width = 0, height = 0, dpr = 1, motes = [];

    const createMote = () => {
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const depth = Math.random();                       // 0 = far, 1 = near
      return {
        kind,
        x: Math.random() * width,
        y: Math.random() * height,
        size: 4 + depth * depth * 16,
        vx: (Math.random() - 0.5) * 8,                  // px per second
        vy: -(2 + Math.random() * 9) * (0.5 + depth),   // drifts gently upward
        phase: Math.random() * Math.PI * 2,
        wobble: 0.3 + Math.random() * 0.7,
        twinkle: 0.6 + Math.random() * 1.6,
        alpha: kind === 'sepia' ? 0.2 + depth * 0.25 : 0.35 + depth * 0.5
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(28, Math.min(80, Math.round((width * height) / 20000)));
      motes = Array.from({ length: count }, createMote);
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        const flicker = 0.55 + 0.45 * Math.sin(time * m.twinkle + m.phase);
        ctx.globalAlpha = m.alpha * flicker;
        ctx.drawImage(sprites[m.kind], m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      }
      ctx.globalAlpha = 1;
    };

    let last = performance.now();
    let rafId = 0;
    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * m.wobble + m.phase) * 8) * dt;
        m.y += m.vy * dt;
        // wrap around the edges
        if (m.y < -20) { m.y = height + 20; m.x = Math.random() * width; }
        if (m.x < -20) m.x = width + 20;
        if (m.x > width + 20) m.x = -20;
      }
      draw(t);
      rafId = requestAnimationFrame(frame);
    };

    resize();
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });

    if (prefersReducedMotion) { draw(0); return; }   // one still frame only

    rafId = requestAnimationFrame(frame);
    // Rest while the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else {
        last = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    });
  }


  /* ------------------------------------------------------------------------
     03. THE ENVELOPE OPENING SEQUENCE
     Seal shakes and cracks → flap swings open → letter slides out →
     the scene dissolves into the full parchment letter, which unfolds.
     ------------------------------------------------------------------------ */
  const opening     = $('#opening');
  const envelope    = $('#envelope');
  const seal        = $('#seal');
  const openBtn     = $('#openBtn');
  const letterScene = $('#letterScene');
  const letterWrap  = $('#letterWrap');
  const letter      = $('#letter');

  let hasOpened = false;

  async function openEnvelope() {
    if (hasOpened) return;
    hasOpened = true;

    openBtn.disabled = true;
    setStage('opening');
    opening.classList.add('is-opening');           // tagline + button fade away

    // 1. The wax seal trembles, then cracks in two and falls away
    seal.classList.add('shake');
    await wait(420);
    seal.classList.add('broken');
    await wait(650);

    // 2. The flap swings open (its z-order is swapped halfway through the turn)
    envelope.classList.add('flap-open');
    await wait(550);
    envelope.classList.add('flap-behind');
    await wait(650);

    // 3. The letter slides up out of the envelope
    envelope.classList.add('letter-out');
    await wait(1900);

    // 4. Cross-fade to the full letter
    opening.classList.add('leave');
    letterScene.hidden = false;
    window.scrollTo(0, 0);
    void letterScene.offsetWidth;                  // force reflow so the fade-in animates
    letterScene.classList.add('is-visible');
    setStage('revealing');
    setTimeout(() => { opening.hidden = true; }, 1400);

    await wait(500);
    letter.classList.add('unfold');                // realistic paper-opening animation
    await wait(2900);

    // 5. Hand over to the handwriting
    setStage('reading');
    startWriting();
  }


  /* ------------------------------------------------------------------------
     04. THE LETTER WRITES ITSELF
     Every line is split into three inline spans:
        [ written text ][ pen ][ text still to come (transparent) ]
     The unwritten text is already in the layout (just invisible), so the
     paper never changes size or re-wraps while the "ink" appears.
     ------------------------------------------------------------------------ */
  const skipBtn   = $('#skipBtn');
  const againBtn  = $('#againBtn');
  const actions   = $('#actions');
  const waxSeal   = $('#waxSeal');

  const sequence  = $$('#letter .line, #letter .reveal');   // everything that appears, in order
  const lines     = $$('#letter .line');

  const writing = { skip: false, runId: 0 };
  let lastUserInput = 0;

  // Prepare each line: remember its text, then rebuild it as written / pen / rest
  lines.forEach((el) => {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const done = document.createElement('span');
    const pen  = document.createElement('span');
    const rest = document.createElement('span');
    done.className = 't-done';
    pen.className  = 'pen';
    rest.className = 't-rest';
    rest.textContent = text;
    el.textContent = '';
    el.append(done, pen, rest);
    el._w = { text, done, pen, rest };
  });

  // If the reader scrolls or presses a key, we stop auto-following the pen for a while
  ['wheel', 'touchstart', 'keydown'].forEach((evt) =>
    window.addEventListener(evt, () => { lastUserInput = Date.now(); }, { passive: true })
  );

  /** Pause that ends immediately if the reader chooses "Read at once". */
  const pause = (ms) => (writing.skip ? Promise.resolve() : wait(ms));

  /** How long to linger after each character — commas and full stops breathe. */
  function delayFor(ch) {
    let d = 17 + Math.random() * 17;
    if (ch === ',') d += 140;
    else if (ch === ';' || ch === ':') d += 190;
    else if (ch === '.' || ch === '!' || ch === '?') d += 340;
    return d;
  }

  /** Keep the pen comfortably on screen, unless the reader is scrolling themselves. */
  function followPen(el) {
    if (Date.now() - lastUserInput < 4000) return;
    const rect = el._w.pen.getBoundingClientRect();
    const vh = window.innerHeight;
    if (rect.bottom > vh * 0.74 || rect.top < vh * 0.1) {
      window.scrollBy({ top: rect.bottom - vh * 0.45, behavior: 'smooth' });
    }
  }

  /** Show a line fully written. */
  function completeLine(el) {
    const { text, done, rest } = el._w;
    done.textContent = text;
    rest.textContent = '';
    el.classList.remove('is-typing');
  }

  /** Write a single line, character by character. */
  async function writeLine(el, runId) {
    const { text, done, rest } = el._w;
    el.classList.add('is-typing');
    followPen(el);

    const base = el.classList.contains('salutation') ? 1.8 : 1;   // the greeting is written more slowly
    for (let i = 1; i <= text.length; i++) {
      if (writing.skip || runId !== writing.runId) break;
      done.textContent = text.slice(0, i);
      rest.textContent = text.slice(i);
      await wait(delayFor(text[i - 1]) * base);
      if (i % 14 === 0) followPen(el);
    }
    completeLine(el);
  }

  /** The whole letter, start to finish. */
  async function startWriting() {
    const runId = ++writing.runId;
    writing.skip = prefersReducedMotion;            // reduced motion: show everything at once
    skipBtn.classList.toggle('is-shown', !prefersReducedMotion);

    for (const el of sequence) {
      if (runId !== writing.runId) return;

      if (el.classList.contains('reveal')) {        // decorative pieces fade in
        el.classList.add('is-shown');
        await pause(1000);
        continue;
      }
      if (writing.skip) { completeLine(el); continue; }

      await writeLine(el, runId);
      await pause(el.classList.contains('salutation') ? 1000 : 700);   // a breath between paragraphs
    }
    if (runId !== writing.runId) return;

    // Finale: the wax seal is pressed onto the page, then the actions appear
    skipBtn.classList.remove('is-shown');
    const skipped = writing.skip;
    waxSeal.classList.add('is-stamped');
    if (!skipped && Date.now() - lastUserInput > 4000) {
      waxSeal.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    await wait(1500);
    actions.classList.add('is-shown');
  }

  /** "Read again": clear the page and let the pen start over. */
  async function readAgain() {
    writing.runId++;                                // cancels any run in progress
    actions.classList.remove('is-shown');
    waxSeal.classList.remove('is-stamped');
    sequence.forEach((el) => {
      el.classList.remove('is-shown', 'is-typing');
      if (el._w) { el._w.done.textContent = ''; el._w.rest.textContent = el._w.text; }
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await wait(1100);
    startWriting();
  }


  /* ------------------------------------------------------------------------
     05. VINTAGE PIANO MUSIC
     A slow, original piece in A minor, played by a small synthesiser:
       • each note = a few sine partials with a piano-like decay
       • a soft low-pass filter and a generated room reverb
       • slight "wow and flutter" pitch wobble and faint record crackle
     Nothing is downloaded, and nothing plays until the reader presses the button.
     ------------------------------------------------------------------------ */
  const Music = (() => {
    const BPM = 54;
    const BEAT = 60 / BPM;
    const BAR = BEAT * 4;
    const EIGHTH = BEAT / 2;
    const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);   // MIDI note → frequency

    // Eight bars: Am | F | C | G | Dm | Am | E | Am
    const CHORDS = [
      { bass: 45, arp: [52, 57, 60, 64] },
      { bass: 41, arp: [48, 53, 57, 60] },
      { bass: 48, arp: [55, 60, 64, 67] },
      { bass: 43, arp: [50, 55, 59, 62] },
      { bass: 38, arp: [45, 50, 53, 57] },
      { bass: 45, arp: [52, 57, 60, 64] },
      { bass: 40, arp: [47, 52, 56, 59] },
      { bass: 45, arp: [52, 57, 60, 64] }
    ];
    // Left-hand pattern over the eight eighth-notes of a bar (slot 0 = bass note)
    const ARP_ORDER = [0, 1, 2, 3, 2, 1, 2];

    // Melody for each bar: [beat position, MIDI note, length in beats]
    const MELODY = [
      [[0, 76, 2], [2, 72, 1], [3, 71, 1]],
      [[0, 69, 2], [2, 72, 2]],
      [[0, 76, 1.5], [1.5, 74, .5], [2, 72, 2]],
      [[0, 71, 2], [2, 74, 2]],
      [[0, 74, 1.5], [1.5, 72, .5], [2, 69, 2]],
      [[0, 72, 1], [1, 76, 3]],
      [[0, 71, 2], [2, 68, 1], [3, 71, 1]],
      [[0, 69, 4]]
    ];

    let ctx = null, master = null, bus = null, lfoGain = null;
    let timer = null, nextTime = 0, bar = 0, on = false;

    /** A generated "room": decaying stereo noise. */
    function makeImpulse(c, seconds = 3.2, decay = 2.6) {
      const len = Math.floor(c.sampleRate * seconds);
      const buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }

    /** Faint hiss with the occasional pop, like an old record. */
    function makeCrackle(c) {
      const len = c.sampleRate * 3;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.012;
        if (Math.random() < 0.00006) data[i] = (Math.random() * 2 - 1) * (0.2 + Math.random() * 0.5);
      }
      return buf;
    }

    /** Create the audio graph: notes → bus → tone filter → (dry + reverb) → master → compressor → speakers */
    function build() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.3;
      compressor.connect(ctx.destination);

      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(compressor);

      bus = ctx.createGain();
      const tone = ctx.createBiquadFilter();        // mellow, slightly muffled "old piano" tone
      tone.type = 'lowpass';
      tone.frequency.value = 2400;
      tone.Q.value = 0.4;
      bus.connect(tone);

      const dry = ctx.createGain();
      dry.gain.value = 0.8;
      tone.connect(dry);
      dry.connect(master);

      const reverb = ctx.createConvolver();
      reverb.buffer = makeImpulse(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.42;
      tone.connect(reverb);
      reverb.connect(wet);
      wet.connect(master);

      // Record crackle
      const crackle = ctx.createBufferSource();
      crackle.buffer = makeCrackle(ctx);
      crackle.loop = true;
      const crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'highpass';
      crackleFilter.frequency.value = 1200;
      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.22;
      crackle.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(master);
      crackle.start();

      // Slow pitch wobble shared by every note ("wow and flutter")
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.42;
      lfoGain = ctx.createGain();
      lfoGain.gain.value = 7;                        // cents
      lfo.connect(lfoGain);
      lfo.start();
    }

    /** Play one piano-like note. */
    function playNote(midi, time, lengthBeats, velocity) {
      const freq = mtof(midi);
      const decay = Math.max(0.9, 3.4 - (midi - 36) * 0.045);   // higher notes die away sooner
      const tau = decay / 3.2;

      const out = ctx.createGain();
      out.connect(bus);
      out.gain.setValueAtTime(0.0001, time);
      out.gain.exponentialRampToValueAtTime(velocity, time + 0.012);     // soft hammer attack
      out.gain.setTargetAtTime(0.0001, time + 0.012, tau);               // natural decay
      out.gain.setTargetAtTime(0.0001, time + lengthBeats * BEAT + 1.2, 0.5);

      // Partials: fundamental + overtones, the higher ones fading faster
      [[1, 1], [2, 0.5], [3, 0.24], [4, 0.12], [5, 0.06]].forEach(([mult, gain], i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * mult * (1 + 0.0004 * mult * mult);  // slight string inharmonicity
        lfoGain.connect(osc.detune);

        const partial = ctx.createGain();
        partial.gain.setValueAtTime(gain, time);
        if (i > 0) partial.gain.setTargetAtTime(gain * 0.03, time + 0.02, tau / (1 + i * 0.7));

        osc.connect(partial);
        partial.connect(out);
        osc.start(time);
        osc.stop(time + decay * 2.2 + 0.3);
      });
    }

    /** Schedule one whole bar: bass note, rolling arpeggio, melody. */
    function scheduleBar(index, t0) {
      const chord = CHORDS[index];
      const human = () => (Math.random() - 0.5) * 0.02;     // tiny timing imperfections

      playNote(chord.bass, t0 + human(), 4, 0.24);
      ARP_ORDER.forEach((noteIndex, i) => {
        const vel = 0.075 + (i % 2 === 0 ? 0.02 : 0) + Math.random() * 0.012;
        playNote(chord.arp[noteIndex], t0 + (i + 1) * EIGHTH + human(), 3, vel);
      });
      MELODY[index].forEach(([beat, midi, len]) => {
        playNote(midi, t0 + beat * BEAT + human(), len, 0.19 + Math.random() * 0.03);
      });
    }

    /** Look ahead and queue bars a little before they are needed. */
    function tick() {
      if (!ctx || !on) return;
      while (nextTime < ctx.currentTime + 3) {
        scheduleBar(bar % CHORDS.length, nextTime);
        nextTime += BAR;
        bar++;
      }
    }

    async function start() {
      if (on) return true;
      if (!(window.AudioContext || window.webkitAudioContext)) return false;
      build();
      await ctx.resume();
      on = true;

      const t = ctx.currentTime;
      master.gain.setValueAtTime(0.0001, t);
      master.gain.exponentialRampToValueAtTime(0.9, t + 2.2);     // slow fade-in
      nextTime = t + 0.35;
      bar = 0;
      tick();
      timer = setInterval(tick, 300);
      return true;
    }

    function stop() {
      if (!on) return;
      on = false;
      clearInterval(timer);
      const c = ctx, m = master;
      const t = c.currentTime;
      const current = m.gain.value;
      m.gain.cancelScheduledValues(t);
      m.gain.setValueAtTime(current, t);
      m.gain.setTargetAtTime(0.0001, t, 0.35);                    // gentle fade-out
      setTimeout(() => { c.close().catch(() => {}); }, 1800);
    }

    return { start, stop, isOn: () => on };
  })();

  function initMusicButton() {
    const btn = $('#musicBtn');
    const label = $('#musicLabel');
    if (!btn) return;

    if (!(window.AudioContext || window.webkitAudioContext)) {
      btn.disabled = true;
      label.textContent = 'No audio';
      return;
    }

    const render = () => {
      const playing = Music.isOn();
      btn.classList.toggle('is-playing', playing);
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', playing ? 'Pause soft piano music' : 'Play soft piano music');
      label.textContent = playing ? 'Pause piano' : 'Play piano';
    };

    btn.addEventListener('click', async () => {
      if (Music.isOn()) {
        Music.stop();
      } else {
        await Music.start();                         // only ever starts after a click
      }
      render();
    });
    render();
  }


  /* ------------------------------------------------------------------------
     06. PAPER TILT
     On devices with a mouse, the letter turns very slightly towards the
     pointer, as if it were a real sheet resting on the table.
     ------------------------------------------------------------------------ */
  function initTilt() {
    if (!canHover || prefersReducedMotion) return;
    window.addEventListener('pointermove', (e) => {
      if (document.body.dataset.stage !== 'reading') return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      letterWrap.style.setProperty('--rx', `${(-y * 1.6).toFixed(2)}deg`);
      letterWrap.style.setProperty('--ry', `${(x * 2.4).toFixed(2)}deg`);
    }, { passive: true });
  }


  /* ------------------------------------------------------------------------
     07. START-UP
     ------------------------------------------------------------------------ */
  function init() {
    setStage('closed');
    initDust();
    initMusicButton();
    initTilt();

    openBtn.addEventListener('click', openEnvelope);
    envelope.addEventListener('click', openEnvelope);              // the envelope itself can be clicked too
    skipBtn.addEventListener('click', () => { writing.skip = true; });
    againBtn.addEventListener('click', readAgain);
  }

  init();
})();