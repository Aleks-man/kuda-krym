import { useId } from "react";
import styles from "./sea-conditions.module.css";

export function SeaConditionsIcon({ expanded }: { expanded: boolean }) {
  const seaGradientId = useId();
  return (
    <svg
      className={styles.umbrella}
      data-expanded={expanded}
      viewBox="0 0 72 52"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient
          id={seaGradientId}
          gradientUnits="userSpaceOnUse"
          cx="36"
          cy="40"
          r="44"
          gradientTransform="translate(36 40) scale(1 .36) translate(-36 -40)"
        >
          <stop offset="0" stopColor="#269fc0" stopOpacity=".7" />
          <stop offset=".45" stopColor="#42b4cc" stopOpacity=".45" />
          <stop offset=".8" stopColor="#73c7d5" stopOpacity=".16" />
          <stop offset="1" stopColor="#73c7d5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="36"
        cy="37"
        rx="43"
        ry="12"
        fill={`url(#${seaGradientId})`}
      />
      <circle cx="61" cy="11" r="4" fill="#ecd18b" />
      <path
        d="M61 3v2m0 12v2m-8-8h2m12 0h2M55.3 5.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4m-8.6 8.6-1.4 1.4"
        fill="none"
        stroke="#ddbf79"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M3 43q12-8 29-4t37 4q-1 6-32 6T3 43Z" fill="#ecdcb7" />
      <ellipse cx="24" cy="43" rx="8" ry="1.5" fill="#b4a57f" opacity=".3" />
      <path
        d="M24 4v38"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <g className={styles.canopy}>
        <path
          d="M8 22C10 12 16 6 24 6s14 6 16 16q-4-4-8 0-4-4-8 0-4-4-8 0-4-4-8 0Z"
          fill="#c3ded3"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M24 6c-5 4-8 10-8 16q4-4 8 0Z"
          fill="currentColor"
          opacity=".8"
        />
        <path
          d="M24 6c5 4 8 10 8 16q4-4 8 0C38 12 32 6 24 6Z"
          fill="currentColor"
          opacity=".65"
        />
        <path
          d="M24 6c-5 4-8 10-8 16m8-16c5 4 8 10 8 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
      </g>
      <path
        d="m38 41-4 6m20-6 4 5"
        fill="none"
        stroke="#638f84"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m30 28 9 10h18l-2 4H37L27 30Z"
        fill="#fffaf0"
        stroke="#638f84"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="m31 31 7 8h13"
        fill="none"
        stroke="#b2d0c3"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M12 45h2m17 1h2"
        fill="none"
        stroke="#c2b181"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
