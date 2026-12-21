import type { BeachForecast as BeachForecastData } from "@kuda-krym/contracts";

import { getBeachForecast } from "../../api/get-beach-forecast";
import { ForecastSummary } from "../forecast-summary/forecast-summary";
import styles from "./beach-forecast.module.css";

type BeachForecastProps = Readonly<{ beachId: string; initialDate?: string; fromRecommendations?: boolean }>;

export async function BeachForecast({ beachId, initialDate, fromRecommendations }: BeachForecastProps) {
  const forecast = await loadForecast(beachId);
  if (!forecast || forecast.hourly.length === 0) {
    return <ForecastUnavailable />;
  }
  return (
    <ForecastSummary
      catalogHref="/beaches"
      initialDate={initialDate}
      fromRecommendations={fromRecommendations}
      currentLabel={forecast.beach.name}
      eyebrow="Условия у воды"
      generatedAt={forecast.generatedAt}
      freshness={forecast.freshness}
      currentWeather={forecast.currentWeather}
      hours={forecast.hourly}
      dailyTemperatures={forecast.dailyTemperatures}
      sunTimes={forecast.sunTimes}
      title="Прогноз на ближайшие часы"
    />
  );
}

async function loadForecast(
  beachId: string,
): Promise<BeachForecastData | null> {
  try {
    return await getBeachForecast(beachId);
  } catch {
    return null;
  }
}

function ForecastUnavailable() {
  return (
    <section className={styles.unavailable}>
      <p>Прогноз временно недоступен</p>
      <span>Характеристики и проверенные сведения о пляже доступны ниже.</span>
    </section>
  );
}
