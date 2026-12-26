/* 游西湖 · 2027 —— 程序化声音（WebAudio，无音频文件）
 * window.SW.tour()  → 巡游：水声 / 每站一声磬 / 白天鸟叫
 * window.SW.bench() → 红枫长椅：放映机 / 十盏灯 / 信号弹 / 烟花 boom / 2027 和弦
 * 用法：const s = SW.tour(); s.ensure() 需在用户手势里调；每帧 s.update(t)；
 */
(function(){
  const AC = window.AudioContext || window.webkitAudioContext;
  const noop = { ensure(){}, update(){}, mute(){ return false; }, get muted(){ return false; }, isOn(){ return false; } };
  if (!AC){ window.SW = { tour(){ return noop; }, bench(){ return noop; } }; return; }

  function noiseBuffer(ctx, secs, brown){
    const len = Math.max(1, Math.floor(ctx.sampleRate * secs));
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++){
      const w = Math.random() * 2 - 1;
      if (brown){ last = (last + .02 * w) / 1.02; d[i] = last * 3.4; } else d[i] = w;
    }
    return b;
  }

  function engine(){
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0; master.connect(ctx.destination);
    const nb = noiseBuffer(ctx, 3.0, true), nw = noiseBuffer(ctx, 2.0, false);

    // 水声底噪（棕噪声 → 低通 → 慢 LFO）
    const water = ctx.createBufferSource(); water.buffer = nb; water.loop = true;
    const wlp = ctx.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 520; wlp.Q.value = .4;
    const wg = ctx.createGain(); wg.gain.value = .085;
    water.connect(wlp).connect(wg).connect(master); water.start();
    const wl = ctx.createOscillator(); wl.frequency.value = .07;
    const wlg = ctx.createGain(); wlg.gain.value = .03;
    wl.connect(wlg).connect(wg.gain); wl.start();

    // 夜风（白噪声带通，很低）
    const wind = ctx.createBufferSource(); wind.buffer = nw; wind.loop = true;
    const wbp = ctx.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 420; wbp.Q.value = .5;
    const wdg = ctx.createGain(); wdg.gain.value = .012;
    wind.connect(wbp).connect(wdg).connect(master); wind.start();

    // 放映机马达（屏幕亮时）
    const projSrc = ctx.createBufferSource(); projSrc.buffer = nw; projSrc.loop = true;
    const projBP = ctx.createBiquadFilter(); projBP.type = 'bandpass'; projBP.frequency.value = 260; projBP.Q.value = .9;
    const projG = ctx.createGain(); projG.gain.value = 0;
    projSrc.connect(projBP).connect(projG).connect(master); projSrc.start();

    let muted = false;
    function t0(){ return ctx.currentTime; }

    function chime(freq, vol, dur, type){
      const t = t0();
      const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + (dur || 2.2));
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.006;
      const g2 = ctx.createGain(); g2.gain.value = .22;
      o.connect(g); o2.connect(g2).connect(g); g.connect(master);
      o.start(t); o2.start(t); o.stop(t + (dur || 2.2) + .08); o2.stop(t + (dur || 2.2) + .08);
    }

    function chirp(freq, vol){
      const t = t0();
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.35, t + .055);
      o.frequency.exponentialRampToValueAtTime(freq * .88, t + .15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .018);
      g.gain.exponentialRampToValueAtTime(.0001, t + .19);
      o.connect(g).connect(master); o.start(t); o.stop(t + .22);
    }

    function boom(amp){
      const t = t0();
      const src = ctx.createBufferSource(); src.buffer = nw;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(70, t + .55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42 * amp, t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, t + 1.15);
      src.connect(lp).connect(g).connect(master); src.start(t); src.stop(t + 1.2);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(36, t + .5);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.28 * amp, t + .02);
      og.gain.exponentialRampToValueAtTime(.0001, t + .8);
      o.connect(og).connect(master); o.start(t); o.stop(t + .85);
    }

    function click(vol, freq){
      const t = t0();
      const src = ctx.createBufferSource(); src.buffer = nw;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq || 1800; bp.Q.value = 1.1;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.0001, t + .05);
      src.connect(bp).connect(g).connect(master); src.start(t); src.stop(t + .07);
    }

    function whoosh(dur, vol){
      const t = t0();
      const src = ctx.createBufferSource(); src.buffer = nw;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(1900, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .8);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur + .15);
      src.connect(bp).connect(g).connect(master); src.start(t); src.stop(t + dur + .2);
    }

    return { ctx, master, water, wg, wind: wdg, projG, chime, chirp, boom, click, whoosh,
      get muted(){ return muted; }, set muted(v){ muted = v; } };
  }

  function makeBase(kind){
    let E = null;
    let lastT = -1;
    let muted = false;
    let faded = false;

    function ensure(){
      if (!E){
        try { E = engine(); } catch (e) { E = null; return; }
      }
      if (E.ctx.state === 'suspended') E.ctx.resume();
      if (faded) return;
      faded = true;
      E.master.gain.cancelScheduledValues(E.ctx.currentTime);
      E.master.gain.setValueAtTime(0, E.ctx.currentTime);
      E.master.gain.linearRampToValueAtTime(muted ? 0 : (kind === 'tour' ? .55 : .62), E.ctx.currentTime + 1.1);
    }

    function mute(){
      muted = !muted;
      if (E) {
        E.master.gain.cancelScheduledValues(E.ctx.currentTime);
        E.master.gain.setTargetAtTime(muted ? 0 : (kind === 'tour' ? .55 : .62), E.ctx.currentTime, .05);
      }
      return muted;
    }

    function firstFrame(t){
      if (lastT < 0) { lastT = t; return true; }
      return false;
    }

    return { ensure, mute, get muted(){ return muted; }, isOn(){ return !!E && E.ctx.state === 'running'; },
      _E(){ return E; }, _lastT(v){ lastT = v; }, _getLast(){ return lastT; }, firstFrame };
  }

  /* ======================= 巡游 tour ======================= */
  function tour(){
    const base = makeBase('tour');
    const ST = [13, 25, 37, 49, 61];
    const NOTES = [587.33, 659.25, 783.99, 880.0, 1174.66];   // D5 E5 G5 A5 D6
    const birds = [];
    for (let i = 0; i < 5; i++){
      const st = ST[i];
      const end = (i === 3) ? st + 5 : st + 12;   // 雷峰塔 only 前半有鸟
      for (let tt = st + 1.6; tt < end - 1.2; tt += 1.8 + Math.random() * 3.4){
        birds.push({ t: tt, f: 2300 + Math.random() * 1700 });
      }
    }
    birds.sort((a, b) => a.t - b.t);

    function update(t){
      const E = base._E();
      if (!E) return;
      const last = base._getLast();
      if (last < 0 || t < last - .5 || t > last + 2){ base._lastT(t); return; }
      if (t === last) return;

      // 片头 / 起航
      if (last < 4.8 && t >= 4.8) E.chime(523.25, .10, 2.8);
      if (last < 8.3 && t >= 8.3) E.chime(392.0, .09, 3.2);
      // 每站开始：一声磬
      for (let i = 0; i < ST.length; i++){
        if (last < ST[i] && t >= ST[i]) E.chime(NOTES[i], .14, 2.6);
      }
      // 鸟叫
      for (const b of birds){
        if (last < b.t && t >= b.t) E.chirp(b.f, .035 + Math.random() * .02);
      }
      base._lastT(t);
    }

    function ensure(){ base.ensure(); }

    function tap(kind){
      const E=base._E(); if(!E || base.muted)return;
      if(kind==='burst'){ E.boom(.35);return; }
      E.chime(kind==='lamp'?880:659,.08,1.4);
      E.click(.035,720);
    }
    return { ensure, update, tap, mute: base.mute, get muted(){ return base.muted; }, isOn: base.isOn };
  }

  /* ======================= 红枫长椅 bench ======================= */
  function bench(params){
    const base = makeBase('bench');
    const FW_OFF = (params && params.FW_OFF) || 15.55;
    const shakes = (params && params.shakeEvents) || [];
    const T_LAMPS = (params && params.T_LAMPS) || 5.6;
    const lampTimes = (params && params.lampTimes) || null;
    const T_SCREEN_ON = (params && params.T_SCREEN_ON) || 4.2;
    const T_SCREEN_OFF = (params && params.T_SCREEN_OFF) || 18.95;
    const T_MEM1 = (params && params.T_MEM1) || 0;
    const MEM_TIMES = (params && params.MEM_TIMES) || [];
    const T_CNT0 = (params && params.T_CNT0) || 10.0;
    const T_FLARE0 = (params && params.T_FLARE0) || 19.12;
    const T_BURST = (params && params.T_BURST) || 19.85;
    const T_TEXT0 = (params && params.T_TEXT0) || 74.85;
    const T_TEXT1 = (params && params.T_TEXT1) || 84.85;
    const T_END = (params && params.T_END) || 113.05;

    const lampsOut = [];
    for (let i = 0; i < 10; i++) lampsOut.push(T_CNT0 + .75 + (9 - i));
    lampsOut.sort((a, b) => a - b);
    const NOTE = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.5, 1568.0]; // C5..G6 十个音

    let lastProjSlot = -1;

    function update(t){
      const E = base._E();
      if (!E) return;
      const last = base._getLast();
      if (last < 0 || t < last - .5 || t > last + 2){ base._lastT(t); lastProjSlot = -1; return; }
      if (t === last) return;

      // 放映机：屏幕亮时轻微马达声 + 每 ~0.16s 一格
      const scrOn = (t > T_SCREEN_ON && t < T_SCREEN_OFF);
      E.projG.gain.setTargetAtTime(scrOn ? .055 : 0, E.ctx.currentTime, .25);
      if (scrOn){
        const slot = Math.floor((t - T_SCREEN_ON) / .16);
        if (slot !== lastProjSlot && slot >= 0){ lastProjSlot = slot; E.click(.05, 1700); }
      } else lastProjSlot = -1;

      // 十盏灯亮：轻铃（上行的五个音，两两重复）
      for (let i = 0; i < 10; i++){
        const at = lampTimes ? lampTimes[i] : T_LAMPS + i * .26;
        if (last < at && t >= at) E.chime(NOTE[Math.min(9, i)], .05, 1.4);
      }
      // 回忆录：每段开头一声轻轻「翻页」，片尾卡一声
      for (const mt of MEM_TIMES){ if (last < mt && t >= mt) E.click(.05, 900); }
      if (T_MEM1 && last < T_MEM1 && t >= T_MEM1) E.chime(523.25, .05, 2.4);
      // 十盏灯灭：从 10 → 1 下行，一声一灯
      for (let i = 0; i < lampsOut.length; i++){
        const at = lampsOut[i];
        if (last < at && t >= at) E.chime(NOTE[9 - i], .10, 1.8);
      }
      // 信号弹 → 第一朵
      if (last < T_FLARE0 && t >= T_FLARE0) E.whoosh(.7, .06);
      if (last < T_BURST && t >= T_BURST) E.boom(1.15);
      // 烟花：按 shakeEvents 的时刻
      for (const e of shakes){
        const at = e.t + FW_OFF;
        if (last < at && t >= at) E.boom(Math.min(1.35, .35 + e.amp * .75));
      }
      // 2027 光字起落
      if (last < T_TEXT0 + .1 && t >= T_TEXT0 + .1){
        E.chime(783.99, .08, 3.0); E.chime(1174.66, .05, 3.6);
      }
      if (last < T_TEXT1 - .2 && t >= T_TEXT1 - .2) E.chime(523.25, .05, 3.4);
      // 片尾
      if (last < T_END - 3.2 && t >= T_END - 3.2){ E.chime(659.25, .10, 3.0); E.chime(392.0, .08, 3.4); }

      base._lastT(t);
    }

    return { ensure: base.ensure, update, mute: base.mute, get muted(){ return base.muted; }, isOn: base.isOn };
  }

  window.SW = { tour, bench };
})();
