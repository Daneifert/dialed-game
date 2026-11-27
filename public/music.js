// Dialed theme music: a real recording, looped.
// public/theme.m4a is NOT included in this repository (the hosted game's track is licensed and
// can't be redistributed). Add any audio file you have the rights to under that name; without it
// the game runs silent.
//
// The audio element streams the file (no big decode in memory). Its output goes through a WebAudio
// gain node so fades also work on iPhone, where an audio element's own volume can't be changed.
(() => {
  const SRC = "/theme.m4a?v=1";
  const LEVEL = 0.35; // music sits under the sound effects
  let el = null, gain = null, ctx = null, playing = false, stopTimer = null;

  function setup(audioCtx) {
    if (el) return;
    ctx = audioCtx;
    el = new Audio(SRC);
    el.loop = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    gain = ctx.createGain();
    gain.gain.value = 0.0001;
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
  }
  function fadeTo(v, secs) {
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + secs);
  }

  window.Groove = {
    get playing() { return playing; },
    start(audioCtx) {
      if (playing) return;
      setup(audioCtx);
      playing = true;
      clearTimeout(stopTimer);
      el.play().then(() => fadeTo(LEVEL, 1.5)).catch(() => { playing = false; }); // blocked until a tap
    },
    stop() {
      if (!playing) return;
      playing = false;
      fadeTo(0.0001, 1);
      stopTimer = setTimeout(() => el.pause(), 1100); // keeps its place; resumes from there next time
    },
  };
})();
