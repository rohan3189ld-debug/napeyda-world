// Procedural audio (WebAudio, no sample files, so nothing copyrighted ships):
//  - ambience: water, wind, birds, garden rustle; levels follow where the traveller stands
//  - music: an original modal improvisation in Dastgah-e Shur colour (D with a quarter-flat E, drone and plucked
//    long-necked-lute / santur-like voice, breathy reed-like sustained notes), with an on/off control.
export interface Mix { water: number; garden: number; wind: number; birds: number }
export interface AudioHandle { resume(): void; setMix(m: Mix): void; setMusic(on: boolean): void; setMuted(m: boolean): void; level(): number; close(): void; state(): string }

function noise(ctx: AudioContext) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.97 * b0 + 0.03 * w; d[i] = (w * 0.5 + b0 * 6) * 0.5; }
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s;
}

export function startAudio(): AudioHandle | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC(), master = ctx.createGain(), analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  master.gain.value = 0.9; master.connect(analyser); analyser.connect(ctx.destination);
  const bus = (g: number) => { const n = ctx.createGain(); n.gain.value = g; n.connect(master); return n; };
  const wBus = bus(0), gBus = bus(0), windBus = bus(0), bBus = bus(0), mBus = bus(0);

  // water: bandpassed noise with slow shimmering modulation, plus a low burble
  const wn = noise(ctx), wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1700; wf.Q.value = 0.6; wn.connect(wf);
  const wl = ctx.createGain(); wl.gain.value = 0.5; wf.connect(wl); wl.connect(wBus);
  const wlfo = ctx.createOscillator(), wlg = ctx.createGain(); wlfo.frequency.value = 0.37; wlg.gain.value = 0.18; wlfo.connect(wlg); wlg.connect(wl.gain); wlfo.start();
  const wn2 = noise(ctx), wf2 = ctx.createBiquadFilter(); wf2.type = 'lowpass'; wf2.frequency.value = 420; wn2.connect(wf2); const wg2 = ctx.createGain(); wg2.gain.value = 0.7; wf2.connect(wg2); wg2.connect(wBus);
  // wind
  const wd = noise(ctx), wdf = ctx.createBiquadFilter(); wdf.type = 'lowpass'; wdf.frequency.value = 380; wd.connect(wdf);
  const wdg = ctx.createGain(); wdg.gain.value = 0.5; wdf.connect(wdg); wdg.connect(windBus);
  const wdl = ctx.createOscillator(), wdlg = ctx.createGain(); wdl.frequency.value = 0.11; wdlg.gain.value = 0.25; wdl.connect(wdlg); wdlg.connect(wdg.gain); wdl.start();
  const wdl2 = ctx.createOscillator(), wdlg2 = ctx.createGain(); wdl2.frequency.value = 0.07; wdlg2.gain.value = 140; wdl2.connect(wdlg2); wdlg2.connect(wdf.frequency); wdl2.start();
  // garden rustle: leaves
  const gn = noise(ctx), gf = ctx.createBiquadFilter(); gf.type = 'highpass'; gf.frequency.value = 4200; gn.connect(gf);
  const gg = ctx.createGain(); gg.gain.value = 0.12; gf.connect(gg); gg.connect(gBus);
  const glf = ctx.createOscillator(), glg = ctx.createGain(); glf.frequency.value = 0.19; glg.gain.value = 0.07; glf.connect(glg); glg.connect(gg.gain); glf.start();

  // birds: random chirp phrases (two or three quick FM-ish whistles)
  const chirp = (t: number, f0: number, pan: number) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.3 + Math.random() * 0.5), t + 0.07); o.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.14);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    p.pan.value = pan; o.connect(g); g.connect(p); p.connect(bBus); o.start(t); o.stop(t + 0.2);
  };
  let birdTimer = 0;
  const birds = () => {
    const base = ctx.currentTime + 0.05, f = 2400 + Math.random() * 2200, pan = Math.random() * 2 - 1, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) chirp(base + i * (0.13 + Math.random() * 0.05), f * (1 + (Math.random() - 0.5) * 0.15), pan);
    birdTimer = window.setTimeout(birds, 1800 + Math.random() * 5200);
  };
  birdTimer = window.setTimeout(birds, 800);

  // music — Shur: D, E-koron (~half-flat), F, G, A, Bb, C. Cents above D3.
  const D3 = 146.83, cents = [0, 150, 300, 500, 700, 800, 1000, 1200, 1350, 1500, 1700, 1900];
  const hz = (i: number) => D3 * Math.pow(2, cents[Math.max(0, Math.min(cents.length - 1, i))] / 1200);
  const drone = (f: number, g: number) => {
    const o = ctx.createOscillator(), og = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 520; og.gain.value = g;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.15 + Math.random() * 0.1; lg.gain.value = g * 0.4; lfo.connect(lg); lg.connect(og.gain); lfo.start();
    o.connect(lp); lp.connect(og); og.connect(mBus); o.start(); return [o, lfo];
  };
  const droneNodes = [...drone(D3 / 2, 0.05), ...drone(D3 * 0.75, 0.03), ...drone(D3, 0.025)];
  const reverb = ctx.createConvolver(); {
    const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.55; reverb.connect(rg); rg.connect(mBus);
  }
  const pluck = (t: number, f: number, vel: number) => {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.35, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);
    for (const [m, a] of [[1, 1], [2, 0.45], [3, 0.2], [4.01, 0.1]] as const) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * m * 1.012, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.05); og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + 1.6);
    }
    lp.connect(g); g.connect(mBus); g.connect(reverb);
  };
  const reed = (t: number, f: number, dur: number) => {                 // breathy sustained note (ney-like)
    const o = ctx.createOscillator(), g = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(), n = noise(ctx), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * 2; v.frequency.value = 5.2; vg.gain.value = f * 0.012; v.connect(vg); vg.connect(o.frequency);
    nf.type = 'bandpass'; nf.frequency.value = f * 4; nf.Q.value = 2; ng.gain.value = 0.05; n.connect(nf); nf.connect(ng);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.25); g.gain.linearRampToValueAtTime(0.09, t + dur - 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); ng.connect(g); g.connect(mBus); g.connect(reverb); o.start(t); v.start(t); o.stop(t + dur); v.stop(t + dur); setTimeout(() => { try { n.stop(); } catch { /* already stopped */ } }, dur * 1000 + 100);
  };
  // phrases are degrees of the mode; 6/8 feel (dotted pairs), ending on the tonic (0) with a half cadence on 3 (G)
  const phrases = [[4, 3, 2, 1, 0], [0, 2, 1, 2, 3, 2, 1, 0], [3, 4, 5, 4, 3, 2, 1, 0], [2, 3, 4, 3, 2, 1, 2, 0], [5, 4, 3, 4, 2, 1, 0], [0, 1, 2, 3, 3, 2, 1, 0]];
  let musicOn = false, musicTimer = 0, step = 0, nextT = 0;
  const play = () => {
    if (!musicOn) return;
    const ph = phrases[Math.floor(Math.random() * phrases.length)], beat = 0.34;
    let t = Math.max(ctx.currentTime + 0.1, nextT), deg = 0;
    ph.forEach((d, i) => { const dur = i % 2 ? beat * 0.66 : beat * 1.33; pluck(t, hz(d), 0.7 + Math.random() * 0.3); deg = d; t += dur * (1 + (Math.random() - 0.5) * 0.06); });
    if (step++ % 2 === 1) reed(t, hz(deg === 0 ? 0 : 3), 2.6);
    nextT = t + 1.4 + Math.random() * 1.6;
    musicTimer = window.setTimeout(play, Math.max(200, (nextT - ctx.currentTime - 0.4) * 1000));
  };
  const ramp = (g: GainNode, v: number, s = 0.8) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, s); };
  const onVis = () => { if (document.hidden) ctx.suspend(); else ctx.resume(); };
  document.addEventListener('visibilitychange', onVis);
  const data = new Uint8Array(analyser.fftSize);
  return {
    setMix(m) { ramp(wBus, m.water * 0.9); ramp(gBus, m.garden * 0.6); ramp(windBus, m.wind * 0.55); ramp(bBus, m.birds * 0.35); },
    setMusic(on) { musicOn = on; ramp(mBus, on ? 0.7 : 0, 0.5); clearTimeout(musicTimer); if (on) { nextT = 0; play(); } },
    setMuted(m) { ramp(master, m ? 0 : 0.9, 0.2); },
    level() { analyser.getByteTimeDomainData(data); let s = 0; for (const v of data) s += (v - 128) * (v - 128); return Math.sqrt(s / data.length) / 128; },
    resume() { void ctx.resume(); },
    state: () => ctx.state,
    close() {
      clearTimeout(birdTimer); clearTimeout(musicTimer); document.removeEventListener('visibilitychange', onVis);
      for (const n of [wn, wn2, wd, gn, wlfo, wdl, wdl2, glf, ...droneNodes]) { try { (n as AudioScheduledSourceNode).stop(); } catch { /* ok */ } }
      ctx.close();
    },
  };
}
