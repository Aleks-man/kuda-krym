import type { BestBeachTime as BeachWindow } from "../../model/best-beach-time";
import styles from "./best-beach-time.module.css";

export function BestBeachTime({ value, periodHint }: Readonly<{ value: BeachWindow; periodHint?: string | null }>) {
  return <aside aria-label="Лучшее время для пляжа" className={styles.note} data-available={value.start !== null}>
    <span aria-hidden="true" className={styles.icon}>☀</span>
    <div><p className={styles.heading}>Лучшее время для пляжа</p>
      <p className={styles.range}>{value.label}</p>
      {periodHint ? <p className={styles.hint}>{periodHint}</p> : null}
      <p className={styles.explanation}>{value.explanation}</p>
    </div>
  </aside>;
}
