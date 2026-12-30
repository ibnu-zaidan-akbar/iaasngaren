import s from "./team.module.css";

function progress(time: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function liftLetter(dialog: HTMLDialogElement, source: HTMLButtonElement, onOpen: () => void) {
  const pick = (name: string) => dialog.querySelector<HTMLElement>("." + name)!;
  const envelope = pick(s.letter);
  const sheet = pick(s.sheet);
  const hinge = pick(s.hinge);
  const upper = pick(s.upperSeal);
  const lower = pick(s.lowerSeal);
  const controls = pick(s.controls);
  const shade = pick(s.shade);
  const decorations = dialog.querySelectorAll<HTMLElement>("." + s.tape + ",." + s.pressed + ",[data-corner^=t]");
  const details = dialog.querySelectorAll<HTMLElement>("b,." + s.check + ",." + s.torn + ",[data-corner^=b]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sound = new Audio("/journal/turn.wav");
  function rustle(speed: number) {
    try {
      if (localStorage.getItem("ngaren-muted") === "yes" || reduced) return;
      sound.volume = .34;
      sound.currentTime = 0;
      sound.playbackRate = speed;
      void sound.play().catch(() => {});
    } catch { /* Storage and audio can be unavailable in private windows. */ }
  }

  dialog.showModal();
  source.dataset.raised = "true";
  // Measure only at rest. Re-measure before returning in case the phone rotated.
  function measure() {
    const box = source.getBoundingClientRect();
    const target = envelope.getBoundingClientRect();
    const style = getComputedStyle(source);
    const y = target.top + target.height / 2;
    return {
      x: box.left + box.width / 2 - target.left - target.width / 2,
      y: box.top + box.height / 2 - y,
      middle: dialog.clientHeight / 2 - y,
      angle: parseFloat(style.rotate) || 0,
      scale: source.offsetWidth * (parseFloat(style.scale) || 1) / target.width,
      // Keep a small margin below the torn portrait, even in landscape.
      seal: Math.min(.9, (dialog.clientHeight - target.top - target.width * .211 - 12) / (target.width * .344)),
    };
  }
  envelope.style.transform = "none";
  let pose = measure();
  const duration = 2040;
  const pull = 1330;
  // One playhead for all layers, including the stacking change at the edge-on flap.
  function paint(time: number) {
    const travel = 1 - progress(time, 0, 505);
    const fold = progress(time, 415, 1000);
    const drop = progress(time, 860, pull);
    const paper = progress(time, pull, duration);
    const y = pose.middle * (1 - drop) + (pose.y - pose.middle) * travel;
    envelope.style.transform = "translate3d(" + pose.x * travel + "px," + y + "px,0) rotate(" +
      pose.angle * travel + "deg) scale(" + (1 + (pose.scale - 1) * travel) + ")";
    shade.style.opacity = String(1 - travel);
    hinge.style.transform = "perspective(1100px) rotateX(" + (-178 * fold) + "deg)";
    hinge.style.zIndex = fold > .5 ? "1" : "4";
    upper.style.opacity = String(1 - progress(fold, .38, .50));
    lower.style.transform = "scale(" + (1 - (1 - pose.seal) * progress(time, 765, pull)) + ")";
    decorations.forEach(el => { el.style.opacity = String(.92 * (1 - progress(fold, 0, .46))); });
    details.forEach(el => { el.style.opacity = String(1 - drop); });
    sheet.style.transform = "translate3d(0," + 100 * (1 - paper) + "%,0)";
    controls.style.opacity = String(progress(paper, .55, 1));
  }

  let time = reduced ? duration : 0;
  let last = 0;
  let finish: (() => void) | undefined;
  let frame = 0;
  function tick(now: number) {
    // Limit jumps after a busy frame or a backgrounded tab.
    const delta = last ? Math.min(34, now - last) : 0;
    last = now;
    const previous = time;
    time = Math.max(0, Math.min(duration, time + (finish ? -1.12 : 1) * delta));
    paint(time);
    if (previous < 455 && time >= 455) rustle(1.9);
    if (previous < pull && time >= pull) rustle(1);
    if (finish && time === 0) finish();
    else if (!finish && time === duration) onOpen();
    else frame = requestAnimationFrame(tick);
  }
  function resize() {
    if (time !== duration || finish) return;
    pose = measure();
    paint(time);
  }
  window.addEventListener("resize", resize);
  paint(time);
  frame = requestAnimationFrame(tick);
  return {
    returnToGrid(done: () => void) {
      if (finish) return;
      finish = done;
      cancelAnimationFrame(frame);
      sound.pause();
      dialog.querySelector("video")?.pause();
      if (!time || reduced) { done(); return; }
      if (time === duration) pose = measure();
      if (time > pull) rustle(1.3);
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    dispose() {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
      sound.pause();
      delete source.dataset.raised;
      dialog.close();
      source.focus({ preventScroll: true });
    },
  };
}
