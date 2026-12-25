import { AnimatedDetails } from "@/shared/ui/animated-details/animated-details";
import type { ForecastConfidence as ForecastConfidenceData } from "@kuda-krym/contracts";
import type { CSSProperties } from "react";

import styles from "./forecast-confidence.module.css";

type ForecastConfidenceProps = Readonly<{
  confidence: ForecastConfidenceData;
}>;

export function ForecastConfidence({ confidence }: ForecastConfidenceProps) {
  return (
    <section className={styles.panel} aria-labelledby="confidence-title">
      <div className={styles.copy}>
        <h3 id="confidence-title">Надёжность прогноза</h3>
        <p><b>По данным:</b> ECMWF IFS, DWD ICON и NOAA/NCEP GFS — через Open-Meteo</p>
        <AnimatedDetails className={styles.explanation} summary="Как понимать оценку">
          <p>Это расчётный индекс качества данных, а не вероятность точного прогноза. Учитываются свежесть и полнота данных, срок прогноза и, при наличии, согласованность моделей.</p>
        </AnimatedDetails>
      </div>
      <div
        aria-label="Надёжность прогноза"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={confidence.score}
        className={styles.score}
        role="progressbar"
        style={{ "--score": confidence.score } as CSSProperties}
      >
        <strong>{confidence.score}%</strong>
      </div>
    </section>
  );
}
