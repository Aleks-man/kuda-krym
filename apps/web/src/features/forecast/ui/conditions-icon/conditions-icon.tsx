export function hasConditionsIcon(variant: string): boolean {
  return ["rain", "heavy-rain", "snow", "sleet", "freezing-rain", "thunder", "fog", "precipitation"].includes(variant);
}

export function ConditionsIcon({ variant }: Readonly<{ variant: string }>) {
  if (["clear", "clear-night", "partly-cloudy", "partly-cloudy-night", "cloudy", "cloudy-night"].includes(variant)) {
    return <SkyIcon variant={variant} />;
  }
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

function SkyIcon({ variant }: Readonly<{ variant: string }>) {
  const night = variant.endsWith("-night");
  const partly = variant.startsWith("partly-cloudy");
  const overcast = variant === "cloudy" || variant === "cloudy-night";
  return (
    <svg aria-hidden="true" viewBox="0 0 48 44" width="48" height="44" fill="none">
      {!overcast && (night ? (
        <path
          d="M24.8 21.6A11.3 11.3 0 0 1 10.4 7.2 11.4 11.4 0 1 0 24.8 21.6Z"
          transform={partly ? "translate(1 -1)" : "translate(7 -2) scale(1.2)"}
          fill="#829fbe"
        />
      ) : (
        <g transform={partly ? "translate(-2 -2) scale(.8)" : undefined}>
          <path d="M24 5v4m0 26v4M7 22h4m26 0h4M12 10l3 3m18 18 3 3M12 34l3-3m18-18 3-3" stroke="#d5a43a" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="22" r="9" fill="#f4cb66" />
        </g>
      ))}
      {partly || overcast ? (
        <path
          d="M10 26a7 7 0 0 1-1-14 10 10 0 0 1 19-2 8 8 0 0 1 9 16Z"
          transform={partly ? "translate(7 10) scale(.85)" : "translate(0 6)"}
          fill="var(--condition-cloud, #e8f3f1)"
        />
      ) : null}
    </svg>
  );
}
