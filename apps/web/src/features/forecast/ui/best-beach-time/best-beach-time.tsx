import type { BestBeachTime as BeachWindow } from "../../model/best-beach-time";
import styles from "./best-beach-time.module.css";

export function BestBeachTime({ value }: Readonly<{ value: BeachWindow }>) {
  return <aside aria-label="Лучшее время для пляжа" className={styles.note} data-available={value.start !== null}>
    <span aria-hidden="true" className={styles.icon}>☀</span>
    <div><p className={styles.heading}>Лучшее время для пляжа</p>
      <p className={styles.range}>{value.label}</p>
      <p className={styles.explanation}>{value.explanation}</p>
    </div>
  </aside>;
}
