"use client";

import { useId, useState, type ReactNode } from "react";
import styles from "./search-submit.module.css";

export function SearchSubmit({
  loading,
  hint,
  children,
  describedBy,
}: {
  loading: boolean;
  hint?: string | undefined;
  children: ReactNode;
  describedBy?: string | undefined;
}) {
  const id = useId();
  const [opened, setOpened] = useState(false);
  return (
    <div
      className={styles.root}
      onMouseEnter={() => setOpened(true)}
      onMouseLeave={() => setOpened(false)}
    >
      <button
        type={hint ? "button" : "submit"}
        disabled={loading}
        aria-busy={loading}
        aria-disabled={hint ? true : undefined}
        aria-describedby={
          [describedBy, hint ? id : undefined].filter(Boolean).join(" ") ||
          undefined
        }
        onFocus={() => setOpened(true)}
        onBlur={() => setOpened(false)}
        onClick={() => {
          if (hint) setOpened(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpened(false);
        }}
      >
        {children}
      </button>
      {hint ? (
        <span id={id} role="tooltip" className={styles.hint} data-open={opened}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
