"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useDismissOnOutsidePointer } from "@/shared/browser/use-dismiss-on-outside-pointer";
import styles from "./location-search-field.module.css";

export type LocationSearchOption = Readonly<{
  id: string;
  label: string;
  context?: string;
}>;

type LocationSearchFieldProps = {
  label: string;
  placeholder: string;
  name: string;
  query: string;
  selectedValue: string;
  options: readonly LocationSearchOption[];
  status?: "idle" | "loading" | "error" | "success";
  clearOnFirstFocus?: boolean;
  onQueryChange: (query: string) => void;
  onSelect: (option: LocationSearchOption) => void;
};

export function LocationSearchField({
  label,
  placeholder,
  name,
  query,
  selectedValue,
  options,
  status = "success",
  clearOnFirstFocus = false,
  onQueryChange,
  onSelect,
}: LocationSearchFieldProps) {
  const inputId = useId();
  const listboxId = useId();
  const shouldClearInitialOrigin = useRef(clearOnFirstFocus);
  const [isOpen, setIsOpen] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  useDismissOnOutsidePointer(fieldRef, isOpen, () => setIsOpen(false));
  const [activeIndex, setActiveIndex] = useState(0);
  const activeOption = options[activeIndex];

  function selectOption(option: LocationSearchOption) {
    onSelect(option);
    setIsOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) =>
        options.length === 0 ? 0 : Math.min(index + 1, options.length - 1),
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && isOpen && activeOption) {
      event.preventDefault();
      selectOption(activeOption);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  }

  return (
    <div
      ref={fieldRef}
      className={styles.field}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setIsOpen(false);
      }}
    >
      <label className={styles.label} htmlFor={inputId}>
        {label}
      </label>
      <span className={styles.control}>
        <input
          aria-activedescendant={
            isOpen && activeOption
              ? `${listboxId}-${activeOption.id}`
              : undefined
          }
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          autoComplete="off"
          id={inputId}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => {
            setIsOpen(true);

            if (shouldClearInitialOrigin.current) {
              shouldClearInitialOrigin.current = false;
              onQueryChange("");
              setActiveIndex(0);
            }
          }}
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          value={query}
        />
        <input name={name} type="hidden" value={selectedValue} />
        <span
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={`${styles.dropdown} ${isOpen ? styles.dropdownOpen : ""}`}
          id={listboxId}
          role="listbox"
        >
          {options.map((option, index) => (
            <button
              aria-selected={index === activeIndex}
              className={styles.option}
              id={`${listboxId}-${option.id}`}
              key={option.id}
              onClick={() => selectOption(option)}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              role="option"
              tabIndex={-1}
              type="button"
            >
              <strong>{option.label}</strong>
              {option.context ? <small>{option.context}</small> : null}
            </button>
          ))}
          {status === "loading" ? (
            <span className={styles.status}>Ищем населённые пункты…</span>
          ) : null}
          {status === "error" ? (
            <span className={styles.status}>Поиск временно недоступен</span>
          ) : null}
          {status === "success" && options.length === 0 ? (
            <span className={styles.status}>Ничего не найдено</span>
          ) : null}
        </span>
      </span>
    </div>
  );
}
