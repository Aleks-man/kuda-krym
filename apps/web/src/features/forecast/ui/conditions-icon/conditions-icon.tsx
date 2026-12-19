export function hasConditionsIcon(variant: string): boolean {
  return ["rain", "heavy-rain", "snow", "sleet", "freezing-rain", "thunder", "fog", "precipitation"].includes(variant);
}

export function ConditionsIcon({ variant }: Readonly<{ variant: string }>) {
  const snow = variant === "snow" || variant === "sleet";
  const rain = variant === "rain" || variant === "heavy-rain" || variant === "sleet" || variant === "freezing-rain";
  return (
    <svg aria-hidden="true" viewBox="0 0 48 44" width="48" height="44" fill="none">
      <path d="M10 26a7 7 0 0 1-1-14 10 10 0 0 1 19-2 8 8 0 0 1 9 16Z" fill="var(--condition-cloud, #e8f3f1)" />
      {variant === "thunder" ? <path d="m25 24-7 11h7l-4 8 13-13h-8l4-6Z" fill="#e2b957" /> : null}
      {snow ? <path data-precipitation="snow" d={variant === "sleet" ? "M32 30v10m-4-8 8 6m-8 0 8-6" : "M17 30v10m-4-8 8 6m-8 0 8-6m13-2v10m-4-8 8 6m-8 0 8-6"} stroke="var(--condition-snow, white)" strokeWidth="2" strokeLinecap="round" /> : null}
      {rain ? <path data-precipitation="rain" d={variant === "heavy-rain" ? "m14 30-3 7m12-7-3 7m12-7-3 7m-12 3-1 3m12-3-1 3" : variant === "sleet" ? "m13 30-3 7m11-7-3 7" : "m13 30-3 7m13-7-3 7m13-7-3 7"} stroke="var(--condition-rain, #b7eaff)" strokeWidth="2.5" strokeLinecap="round" /> : null}
      {variant === "freezing-rain" ? <path d="m35 36 3 4-3 3-3-3Z" stroke="var(--condition-snow, white)" strokeWidth="1.5" /> : null}
      {variant === "fog" ? <path d="M6 31h35M10 37h28" stroke="var(--condition-cloud, #c6dedf)" strokeWidth="2" strokeLinecap="round" /> : null}
    </svg>
  );
}
