import { hasDangerousWaves } from "../../model/wave-warning";
import styles from "./wave-warning.module.css";
export function WaveWarning({ height }: { height: number | null | undefined }) {
  if (!hasDangerousWaves(height)) return null;
  return (
    <p className={styles.warning} role="note">
      Опасное волнение: купание опасно. Следуйте предупреждениям спасателей.
    </p>
  );
}
