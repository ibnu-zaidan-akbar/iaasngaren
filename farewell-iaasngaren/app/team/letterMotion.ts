import s from "./team.module.css";

// All layers share one clock so even a half-open envelope can reverse smoothly.
export function liftLetter(dialog: HTMLDialogElement, source: HTMLButtonElement, onOpen: () => void) {
  const pick = (name: string) => dialog.querySelector<HTMLElement>("." + name)!;
  const envelope = pick(s.letter);
  const sheet = pick(s.sheet);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 1 : 1840;
  // Reverse playback must tuck the whole sheet inside before the flap can fold.
  const flapOpen = .60;
  const sheetStart = flapOpen + .02;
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
      const scale = box.width / target.width;
      return "translate(" + (left - x) + "px," + (top - y) + "px) rotate(" +
        (rotation === "none" ? "0deg" : rotation) + ") scale(" + scale + ")";
    };
    const middle = "translateY(" + (dialog.clientHeight / 2 - y) + "px)";
    return [
      { transform: flyFrom(sourceBox), offset: 0, easing },
      { transform: middle, offset: .29 },
      { transform: middle, offset: .48, easing },
      { transform: "translateY(0)", offset: .87 },
    ];
  }
  const clock = animate(envelope, flight(sourceBox));
  animate(pick(s.shade), [{ opacity: 0 }, { opacity: 1, offset: .32 }]);
  animate(pick(s.hinge), [
    { transform: "perspective(1100px) rotateX(0deg)", offset: .33, easing: "ease-in" },
    { transform: "perspective(1100px) rotateX(-22deg)", offset: .44, easing },
    { transform: "perspective(1100px) rotateX(-178deg)", offset: flapOpen },
    { transform: "perspective(1100px) rotateX(-178deg)" },
  ]);
  animate(pick(s.hinge), [{ zIndex: 4, offset: .51 }, { zIndex: 1, offset: .52 }, { zIndex: 1 }]);
  for (const decoration of dialog.querySelectorAll("." + s.tape + ",." + s.pressed + ",[data-corner^=t]")) {
    animate(decoration, [{ opacity: .9, offset: .33 }, { opacity: 0, offset: .47 }, { opacity: 0 }]);
  }
  for (const detail of dialog.querySelectorAll("b,." + s.check + ",." + s.torn + ",[data-corner^=b]")) {
    animate(detail, [{ opacity: 1, offset: .54 }, { opacity: 0, offset: .74 }, { opacity: 0 }]);
  }
  animate(pick(s.upperSeal), [{ opacity: 1, offset: .49 }, { opacity: 0, offset: .55 }, { opacity: 0 }]);
  animate(pick(s.lowerSeal), [
    { transform: "scale(1)", offset: .54, easing },
    { transform: "scale(.54)", offset: .89 },
    { transform: "scale(.54)" },
  ]);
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
  const tear = window.setTimeout(() => rustle(1.9), duration * .33);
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
        a.updatePlaybackRate(-1.55);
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
