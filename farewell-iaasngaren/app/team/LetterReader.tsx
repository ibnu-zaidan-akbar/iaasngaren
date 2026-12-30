import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Envelope, type Member } from "./Envelope";
import { liftLetter } from "./letterMotion";
import s from "./team.module.css";

type Props = {
  member: Member;
  source: HTMLButtonElement;
  portrait?: string;
  read: boolean;
  multiple: boolean;
  onRead?: (id: string) => void;
  close: (step: number) => void;
  children: React.ReactNode;
};

export function LetterReader({ member, source, portrait, read, multiple, onRead, close, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const motion = useRef<ReturnType<typeof liftLetter> | null>(null);
  const [opened, setOpened] = useState(false);
  useLayoutEffect(() => {
    const player = liftLetter(dialog.current!, source, () => setOpened(true));
    motion.current = player;
    return () => { player.dispose(); motion.current = null; };
  }, [source]);

  const marked = useRef(false);
  useEffect(() => {
    if (opened && onRead && !marked.current) {
      marked.current = true;
      onRead(member.id);
    }
  }, [opened, member.id, onRead]);

  function exit(step = 0) {
    motion.current?.returnToGrid(() => close(step));
  }
  return <dialog className={s.reader} ref={dialog} aria-label={"Surat dari " + member.display_name}
    onCancel={e => { e.preventDefault(); exit(); }}
    onKeyDown={e => {
      if (!opened || !multiple || e.target instanceof HTMLVideoElement) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        exit(e.key === "ArrowLeft" ? -1 : 1);
      }
    }}>
    <div className={s.shade} onClick={() => exit()} />
    <div className={s.frame}>
      <Envelope member={member} read={read} portrait={portrait}>
        <div className={s.sleeve}>
          <article className={s.sheet} inert={!opened} tabIndex={0}>
            <div className={s.paper}>
              <header>
                <h3>Dari <span>{member.display_name}</span></h3>
                <svg viewBox="0 0 100 100" className={s.stamp} aria-hidden="true">
                  <circle cx="50" cy="50" r="47"/><circle cx="50" cy="50" r="43"/>
                  <text x="50" y="32">IAAS</text><text x="50" y="49">NGAREN</text>
                  <path d="M17 69 37 55 50 64 60 56 81 72M22 73 37 60 45 67M38 76 61 61 76 75"/>
                </svg>
              </header>
              {children}
              <footer>
                <svg aria-hidden="true" viewBox="0 0 110 42">
                  <path d="M2 37 36 5 56 24 71 12 106 39M16 34 36 11 44 24 50 19M45 39 70 17 79 29 82 26 94 37M12 38V21M6 31l6-13 6 13" />
                </svg>
                <span>♡</span> {member.display_name}
              </footer>
            </div>
          </article>
        </div>
      </Envelope>
    </div>
    <div className={s.controls}>
      {multiple && <>
        <button disabled={!opened} aria-label="Surat sebelumnya" onClick={() => exit(-1)}>‹</button>
        <button disabled={!opened} aria-label="Surat berikutnya" onClick={() => exit(1)}>›</button>
      </>}
    </div>
    <button className={s.dismiss} aria-label="Tutup surat" onClick={() => exit()}>×</button>
  </dialog>;
}
