// Run only after a page settles. The printed layout is complete without motion.
export function animateSpread(book: HTMLElement | null) {
  if (!book || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const animations: Animation[] = [];
  book.querySelectorAll("[data-stamp]").forEach(stamp => {
    animations.push(stamp.animate([
      { scale: "1.25", opacity: .25 }, { scale: ".95", opacity: 1 }, { scale: "1" },
    ], { duration: 360, easing: "ease-out" }));
  });
  book.querySelectorAll<SVGPathElement>("[data-ink] path:not([stroke-dasharray])").forEach((path, i) => {
    const length = path.getTotalLength();
    if (!length) return;
    animations.push(path.animate([
      { strokeDasharray: String(length), strokeDashoffset: String(length) },
      { strokeDasharray: String(length), strokeDashoffset: "0" },
    ], { duration: 630, delay: Math.min(i * 55, 400), fill: "backwards" }));
  });

  const map = book.querySelector<HTMLElement>("[data-route]");
  const trace = map?.querySelector<SVGPathElement>("mask path");
  const route = map?.querySelector<SVGPathElement>("svg > path[mask]");
  const traveler = map?.querySelector<HTMLElement>("[data-traveler]");
  let frame = 0;
  if (map && trace && route && traveler) {
    const length = route.getTotalLength();
    const stops = Array.from(map.querySelectorAll("span"));
    const start = performance.now();
    let index = 0;
    const draw = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / 3600));
      const point = route.getPointAtLength(t * length);
      trace.style.strokeDashoffset = String(1 - t);
      traveler.style.left = point.x + "%";
      traveler.style.top = point.y + "%";
      traveler.hidden = t === 1;
      const stop = stops[index];
      if (stop && Math.hypot(parseFloat(stop.style.left) - point.x, parseFloat(stop.style.top) - point.y) < 3) {
        animations.push(stop.animate([
          { boxShadow: "0 0 0 0 #a72119aa" }, { boxShadow: "0 0 0 2cqw #a7211900" },
        ], 640));
        index++;
      }
      if (t < 1) frame = requestAnimationFrame(draw);
    };
    draw(start);
  }
  return () => {
    animations.forEach(animation => animation.cancel());
    cancelAnimationFrame(frame);
    if (trace) trace.style.strokeDashoffset = "";
    if (traveler) traveler.hidden = true;
  };
}
