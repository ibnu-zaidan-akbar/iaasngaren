import type { ReactNode } from "react";
import styles from "./Scrapbook.module.css";

type ScrapbookProps = {
  left?: ReactNode;
  right?: ReactNode;
};

export function Scrapbook({ left, right }: ScrapbookProps) {
  return (
    <div className={styles.desk}>
      <div className={styles.album}>
        <div className={styles.left}>{left}</div>
        <div className={styles.right}>{right}</div>
      </div>
    </div>
  );
}
