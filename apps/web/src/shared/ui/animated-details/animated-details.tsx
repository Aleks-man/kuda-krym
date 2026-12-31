"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import styles from "./animated-details.module.css";

type Props = Readonly<{
  className?: string;
  summary: ReactNode;
  children: ReactNode;
  initialOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  fadeContent?: boolean;
}>;

// Keep native details/summary semantics and the non-JavaScript fallback.
export function AnimatedDetails({
  className,
  summary,
  children,
  initialOpen = false,
  onOpenChange,
  disabled = false,
  fadeContent = true,
}: Props) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const heightAnimation = useRef<Animation | null>(null);
  const contentAnimation = useRef<Animation | null>(null);
  const [initiallyExpanded] = useState(initialOpen);
  const expanded = useRef(initialOpen);

  useEffect(
    () => () => {
      heightAnimation.current?.cancel();
      contentAnimation.current?.cancel();
    },
    [],
  );

  function toggle(event: MouseEvent<HTMLElement>) {
    if (disabled) {
      event.preventDefault();
      return;
    }
    const details = detailsRef.current;
    const content = contentRef.current;
    if (!details || !content) return;
    event.preventDefault();

    const opening = heightAnimation.current ? !expanded.current : !details.open;
    expanded.current = opening;
    onOpenChange?.(opening);
    const startHeight = details.getBoundingClientRect().height;
    const startOpacity =
      fadeContent && details.open ? getComputedStyle(content).opacity : "0";
    heightAnimation.current?.cancel();
    contentAnimation.current?.cancel();
    heightAnimation.current = null;
    contentAnimation.current = null;

    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !details.animate
    ) {
      details.open = opening;
      content.inert = !opening;
      details.style.overflow = "";
      return;
    }

    // Measure both native states before painting, including borders and margins.
    details.open = opening;
    const endHeight = details.getBoundingClientRect().height;
    details.open = true;
    content.inert = !opening;
    details.style.overflow = "hidden";
    const motion = getComputedStyle(details);
    const duration =
      (opening
        ? motion.getPropertyValue("--disclosure-open-duration").trim()
        : "") || motion.getPropertyValue("--disclosure-duration").trim();
    const durationMs =
      parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000);
    const options: KeyframeAnimationOptions = {
      duration: durationMs || 240,
      easing:
        (opening
          ? motion.getPropertyValue("--disclosure-open-easing").trim()
          : "") ||
        motion.getPropertyValue("--disclosure-easing").trim() ||
        "cubic-bezier(.2, .8, .2, 1)",
      fill: "both",
    };
    const animation = details.animate(
      [{ height: startHeight + "px" }, { height: endHeight + "px" }],
      options,
    );
    heightAnimation.current = animation;
    contentAnimation.current = fadeContent
      ? content.animate(
          [{ opacity: startOpacity }, { opacity: opening ? 1 : 0 }],
          options,
        )
      : null;
    animation.onfinish = () => {
      if (heightAnimation.current !== animation) return;
      details.open = opening;
      details.style.overflow = "";
      heightAnimation.current = null;
      animation.cancel();
      contentAnimation.current?.cancel();
      contentAnimation.current = null;
    };
  }

  return (
    <details className={className} ref={detailsRef} open={initiallyExpanded}>
      <summary onClick={toggle} aria-disabled={disabled || undefined}>
        {summary}
      </summary>
      <div className={styles.content} ref={contentRef}>
        {children}
      </div>
    </details>
  );
}
