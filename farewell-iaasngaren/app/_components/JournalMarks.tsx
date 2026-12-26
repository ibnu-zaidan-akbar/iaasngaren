import d from "./Decorations.module.css";

const sketches = {
  star: "M12 1 15 9 23 9 16 14 19 23 12 17 4 22 8 14 1 8 10 9Z",
  cloud: "M5 18C-1 17 1 10 6 11C5 3 15 3 16 10C23 7 26 18 19 18Z",
  sun: "M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0 M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  plane: "M1 10 23 2 15 22 11 14 5 19 7 12ZM7 12 23 2 11 14",
  heart: "M12 22C8 16-3 10 3 4Q8 0 12 9C19-4 28 5 12 22Z",
  compass: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9ZM12 1v22M1 12h22",
  tent: "M1 20 9 4 23 20ZM9 4 17 20M6 20l3-9 4 9M16 6l5-4M18 9l5-1",
  note: "M8 17V6l13-4v14M8 9l13-4M8 17c-2-4-10 2-6 4 3 2 6-1 6-4M21 16c0-5-9 0-6 2 2 2 6 0 6-2",
  burst: "M12 1v7m0 9v6M1 12h7m8 0h7M4 4l5 5m6 6 5 5M4 20l5-5m6-6 5-5M7 2l2 4m8-4-2 4M2 17l4-2m12-6 4-2",
  flower: "M12 12C0 19 1 6 9 9 5-1 18-1 15 8 24 3 24 17 15 13 17 20 6 21 12 12ZM12 17v6m0-2-6-3m6 4 6-4",
};

type Mark = [keyof typeof sketches, number, number, number, string?];
const red = "#ae3325";
const marks: Record<number, Mark[]> = {
  1: [["burst", 33, 20, 5, red]],
  2: [["star", 49, 10, 6, red], ["burst", 9, 49, 6, red]],
  3: [["flower", 49, 66, 8, red], ["flower", 47, 74, 7]],
  4: [["compass", 79, 30, 10, red]],
  5: [["heart", 11, 31, 6, red]],
  6: [["star", 30, 10, 7, red], ["star", 39, 7, 5, red]],
  7: [["sun", 54, 9, 10, red], ["cloud", 73, 10, 13]],
  8: [["cloud", 10, 8, 12], ["plane", 45, 7, 13, red]],
  10: [["tent", 43, 85, 12], ["burst", 57, 85, 4, red]],
  11: [["burst", 68, 9, 10, red], ["star", 81, 13, 5, red]],
  12: [["star", 11, 40, 5, red], ["star", 82, 70, 5, red], ["burst", 80, 34, 6, red]],
  13: [["sun", 77, 9, 10, red]],
  14: [["note", 38, 8, 9], ["star", 84, 78, 5, red]],
};

export function JournalMarks({ page }: { page: number }) {
  return <>
    <svg viewBox="0 0 100 110" data-ink="" className={d.marks} aria-hidden="true"
      fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {marks[page]?.map(([name, x, y, size, color]) =>
        <path key={x} d={sketches[name]} stroke={color} strokeWidth={1.35}
          transform={"translate(" + x + " " + y + ") scale(" + size / 24 + ")"} />
      )}
      {[5, 7, 8, 13].includes(page) &&
        <path d="M34 99q7-4 14 0t11-1c5-6-5-6-2-1s12 3 16-1"
          stroke={red} strokeWidth=".52" strokeDasharray="1.1 1.3" />}
      {page === 12 && <g strokeWidth=".46">
        <path d="M7 8Q32 16 57 8" />
        {[10, 18, 26, 34, 42, 50].map((x, i) =>
          <path key={x} d="M0 0h7L3.5 7Z" fill={i % 2 ? "#fffbef" : red} stroke="#905139"
            transform={"translate(" + x + " " + (11.6 - .0064 * (x - 29) ** 2) + ")"} />)}
        <path d="M69 102l3-16q4-3 8 0t8-1l-2 11q-4 3-8 0t-8 1" fill="#fffaf1" />
        <path d="M72 86q4-3 8 0t8-1l-1 5q-4 3-8 1t-8 1Z" fill={red} />
      </g>}
    </svg>
    {[4, 5, 6, 7, 8, 14].includes(page) && <i aria-hidden="true" className={page === 4 ? d.fern : d.flowers} />}
    {[4, 12].includes(page) && <span className={d.ticket} aria-hidden="true">IAAS · NGAREN</span>}
  </>;
}
