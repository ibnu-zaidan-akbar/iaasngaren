import s from "./team.module.css";

// All layers share one clock so even a half-open envelope can reverse smoothly.
export function liftLetter(dialog: HTMLDialogElement, source: HTMLButtonElement, onOpen: () => void) {
  const pick = (name: string) => dialog.querySelector<HTMLElement>("." + name)!;
  const envelope = pick(s.letter);
  const sheet = pick(s.sheet);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 1 : 2020;
  // On the way back, park the entire envelope until the paper is inside.
  const flapOpen = .46;
  const lowerStart = .48;
  const lowerEnd = .64;
  const sheetStart = .66;
  const easing = "cubic-bezier(.35,0,.18,1)";
  const animations: Animation[] = [];
  function animate(element: Element, frames: Keyframe[]) {
    const animation = element.animate(frames, { duration, fill: "both" });
    animations.push(animation);
    return animation;
  }
  const sourceBox = source.getBoundingClientRect();
  const rotation = getComputedStyle(source).rotate;
  dialog.showModal();
  source.dataset.raised = "true";
  function flight(sourceBox: DOMRect): Keyframe[] {
    const target = envelope.getBoundingClientRect();
    const center = (rect: DOMRect) => [rect.left + rect.width / 2, rect.top + rect.height / 2];
    const [x, y] = center(target);
    const flyFrom = (box: DOMRect) => {
      const [left, top] = center(box);
      // Bounding boxes include the rotated corners. Match the actual paper width.
      const scale = source.offsetWidth * (parseFloat(getComputedStyle(source).scale) || 1) / target.width;
      return "translate(" + (left - x) + "px," + (top - y) + "px) rotate(" +
        (rotation === "none" ? "0deg" : rotation) + ") scale(" + scale + ")";
    };
    const middle = "translateY(" + (dialog.clientHeight / 2 - y) + "px)";
    return [
      { transform: flyFrom(sourceBox), offset: 0, easing },
      { transform: middle, offset: .235 },
      { transform: middle, offset: lowerStart, easing: "ease-in-out" },
      { transform: "translateY(0)", offset: lowerEnd },
      { transform: "translateY(0)", offset: 1 },
    ];
  }
  const clock = animate(envelope, flight(sourceBox));
  animate(pick(s.shade), [{ opacity: 0 }, { opacity: 1, offset: .25 }]);
  animate(pick(s.hinge), [
    { transform: "perspective(1100px) rotateX(0deg)", offset: .255, easing: "ease-in" },
    { transform: "perspective(1100px) rotateX(-22deg)", offset: .325, easing: "ease-in-out" },
    { transform: "perspective(1100px) rotateX(-178deg)", offset: flapOpen },
    { transform: "perspective(1100px) rotateX(-178deg)" },
  ]);
  animate(pick(s.hinge), [{ zIndex: 4, offset: .38 }, { zIndex: 1, offset: .39 }, { zIndex: 1 }]);
  for (const decoration of dialog.querySelectorAll("." + s.tape + ",." + s.pressed + ",[data-corner^=t]")) {
    animate(decoration, [{ opacity: .9, offset: .255 }, { opacity: 0, offset: .36 }, { opacity: 0 }]);
  }
  for (const detail of dialog.querySelectorAll("b,." + s.check + ",." + s.torn + ",[data-corner^=b]")) {
    animate(detail, [{ opacity: 1, offset: lowerStart }, { opacity: 0, offset: lowerEnd }, { opacity: 0 }]);
  }
  // The torn piece is on the outward side of the flap.
  animate(pick(s.upperSeal), [{ opacity: 1, offset: .35 }, { opacity: 0, offset: .38 }, { opacity: 0 }]);
  animate(sheet, [
    { transform: "translateY(100%)" },
    { transform: "translateY(100%)", offset: sheetStart, easing: "ease-in-out" },
    { transform: "translateY(0)", offset: 1 },
  ]);
  animate(pick(s.controls), [{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }]);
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
  const tear = window.setTimeout(() => rustle(1.9), duration * .255);
  const pull = window.setTimeout(() => rustle(1), duration * sheetStart);
  function silence() {
    window.clearTimeout(tear);
    window.clearTimeout(pull);
    sound.pause();
  }
  clock.onfinish = onOpen;
  let closing = false;
  return {
    returnToGrid(done: () => void) {
      if (closing) return;
      closing = true;
      silence();
      dialog.querySelector("video")?.pause();
      if (Number(clock.currentTime) > duration * sheetStart) rustle(1.3);
      clock.onfinish = done;
      if (!clock.currentTime || reduced) { done(); return; }
      if (clock.playState === "finished" && clock.effect instanceof KeyframeEffect) {
        clock.effect.setKeyframes(flight(source.getBoundingClientRect()));
      }
      for (const a of animations) {
        a.reverse();
        a.updatePlaybackRate(-1.3);
      }
    },
    dispose() {
      silence();
      for (const a of animations) { a.onfinish = null; a.cancel(); }
      delete source.dataset.raised;
      dialog.close();
      source.focus({ preventScroll: true });
    },
  };
}
