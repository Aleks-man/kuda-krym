import styles from "../recommendation-preferences/recommendation-preferences.module.css";

const introductions = {
  where: {
    eyebrow: "Подбор места",
    title: "Куда поехать к морю?",
    id: "preferences-title",
    description:
      "Укажите место выезда, дату и время у моря. Подберём места по погоде, состоянию моря и времени в пути.",
  },
  when: {
    eyebrow: "Подбор дня",
    title: "Когда поехать к морю?",
    id: "best-days-title",
    description:
      "Выберите место и время у моря. Найдём подходящие дни на ближайшую неделю.",
  },
} as const;
export function SearchIntro({ mode }: { mode: keyof typeof introductions }) {
  const intro = introductions[mode];
  return (
    <div className={styles.intro}>
      <p>{intro.eyebrow}</p>
      <h2 id={intro.id}>{intro.title}</h2>
      <span>
        {intro.description} Выберите приоритет или задайте свои условия:
        температуру воздуха и воды, волны, ветер и осадки.
      </span>
    </div>
  );
}
