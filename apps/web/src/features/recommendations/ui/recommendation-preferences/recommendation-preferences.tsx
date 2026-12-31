"use client";
import { SearchSubmit } from "../search-submit/search-submit";
import { getActiveSeaConditions } from "../../model/sea-condition-mode";
import { TimeFields } from "../time-fields/time-fields";
import { SearchIntro } from "../search-intro/search-intro";
import { PriorityFields } from "../priority-fields/priority-fields";


import { SeaConditionsFields } from "../sea-conditions/sea-conditions";

import { readTripSearchMode, saveTripSearchMode } from "../../model/best-days-session";
import { BestDays } from "../best-days/best-days";
import { hasSeaConditions, type RecommendationResponse } from "@kuda-krym/contracts";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { SelectField } from "@/shared/ui/select-field/select-field";
import { trackGoal } from "@/shared/analytics/metrika";
import { submitRecommendations } from "../../api/submit-recommendations";
import { DepartureLocationField } from "@/features/departure-locations/ui/departure-location-field/departure-location-field";
import { createRecommendationRequest } from "../../model/recommendation-form";
import {
  getRecommendationDateOptions,
  parseRelativeRecommendationDate,
  resolveRecommendationDate,
} from "../../model/crimea-date";
import {
  getFirstAvailableRecommendationTime,
  getUnavailableRecommendationTimes,
  isTodayUnavailable,
  type RecommendationTime,
} from "../../model/recommendation-time-availability";
import { RecommendationResults } from "../recommendation-results/recommendation-results";
import { TravelTimeField } from "../travel-time-field/travel-time-field";
import {
  readRecommendationSession,
  saveRecommendationSession,
  type RecommendationDraft,
  type RecommendationSession,
} from "../../model/recommendation-session";
import styles from "./recommendation-preferences.module.css";

export function RecommendationPreferences() {
  const client = useSyncExternalStore(subscribeToClientState, getClientSnapshot, getServerSnapshot);
  return <RecommendationSearch key={client ? "client" : "server"} client={client} initialMode={client ? readTripSearchMode() : "where"} />;
}

function RecommendationSearch({ client, initialMode }: { client: boolean; initialMode: "where" | "when" }) {
  const [mode, setMode] = useState(initialMode);
  const [hasOpenedWhen, setHasOpenedWhen] = useState(initialMode === "when");
  function selectMode(value: "where" | "when") {
    if (value === "when") setHasOpenedWhen(true);
    setMode(value);
    saveTripSearchMode(value);
  }
  return (
    <section
      className={styles.section}
      id="preferences"
      aria-label="Подбор поездки к морю"
    >
      <div className={styles.tabs} role="tablist" aria-label="Режим подбора">
        {(
          [
            ["where", "Куда поехать"],
            ["when", "Когда поехать"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            disabled={!client}
            id={"trip-tab-" + value}
            aria-controls={"trip-panel-" + value}
            aria-selected={mode === value}
            tabIndex={mode === value ? 0 : -1}
            onClick={() => selectMode(value)}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? "where"
                  : event.key === "End"
                    ? "when"
                    : mode === "where"
                      ? "when"
                      : "where";
              selectMode(next);
              document.getElementById("trip-tab-" + next)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className={styles.modePanel}
        role="tabpanel"
        id="trip-panel-where"
        aria-labelledby="trip-tab-where"
        hidden={mode !== "where"}
      >
        <RecommendationPreferencesForm
          key={client ? "client" : "server"}
          restored={client ? readRecommendationSession() : null}
          persist={client}
          active={mode === "where"}
        />
      </div>
      <div
        className={styles.modePanel}
        role="tabpanel"
        id="trip-panel-when"
        aria-labelledby="trip-tab-when"
        hidden={mode !== "when"}
      >
        {hasOpenedWhen ? <BestDays active={mode === "when"} /> : null}
      </div>
    </section>
  );
}

function RecommendationPreferencesForm({ restored, persist, active }: { restored: RecommendationSession | null; persist: boolean; active: boolean }) {
  const [draft, setDraft] = useState<RecommendationDraft>(() => restored?.draft ?? {
    originQuery: "", origin: null,
    date: "today", time: "day", priority: "calm_sea", maxTravelMinutes: "60",
  });
  const [result, setResult] = useState<RecommendationResponse | null>(restored?.result ?? null);
  const [resultSavedAt, setResultSavedAt] = useState<number | null>(restored?.resultSavedAt ?? null);
  const [conditionsValid, setConditionsValid] = useState(true);
  const conditionsEnabled = draft.conditionsEnabled ?? hasSeaConditions(draft.conditions ?? {});
  const activeConditions = getActiveSeaConditions(draft.conditions ?? {}, conditionsEnabled);
  const selectedDate = draft.date;
  const selectedTime = draft.time;
  const pendingRequest = useRef<AbortController | null>(null);
  function updateDraft(patch: Partial<RecommendationDraft>) {
    pendingRequest.current?.abort();
    setIsLoading(false);
    setResult(null);
    setResultSavedAt(null);
    setError(null);
    setDraft(previous => ({ ...previous, ...patch }));
  }
  useEffect(() => () => pendingRequest.current?.abort(), []);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!active || !result) return;
    resultsRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }, [active, result]);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const canShowCurrentDates = persist;
  const currentDate = canShowCurrentDates ? new Date() : null;
  const todayIsUnavailable = currentDate
    ? isTodayUnavailable(currentDate)
    : false;
  const effectiveDate =
    selectedDate === "today" && todayIsUnavailable
      ? "tomorrow"
      : selectedDate;
  const unavailableTimes = currentDate
    ? getUnavailableRecommendationTimes(effectiveDate, currentDate)
    : new Set<RecommendationTime>();
  const effectiveTime = currentDate && unavailableTimes.has(selectedTime)
    ? getFirstAvailableRecommendationTime(effectiveDate, currentDate)
    : selectedTime;

  useEffect(() => {
    if (!persist) return;
    saveRecommendationSession({ draft: { ...draft, date: effectiveDate, time: effectiveTime },
      calendarDate: resolveRecommendationDate(effectiveDate), result, resultSavedAt });
  }, [draft, effectiveDate, effectiveTime, persist, result, resultSavedAt]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.origin || isLoading || !conditionsValid || !event.currentTarget.checkValidity()) return;
    pendingRequest.current?.abort();
    const controller = new AbortController();
    pendingRequest.current = controller;
    setError(null);
    setResult(null);
    setResultSavedAt(null);
    setIsLoading(true);

    try {
      const request = createRecommendationRequest(new FormData(event.currentTarget));
      trackGoal("recommendation_submit");
      const response = await submitRecommendations(request, controller.signal);
      if (controller.signal.aborted) return;
      setResult(response);
      setResultSavedAt(Date.now());
      trackGoal(response.data.length > 0 ? "recommendation_results" : "recommendation_empty");
    } catch (cause) {
      if (controller.signal.aborted) return;
      trackGoal("recommendation_error");
      setResult(null);
      setError(cause instanceof Error ? cause.message : "Не удалось подобрать пляжи");
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }

  return (
    <>
      <SearchIntro mode="where" />

      <form aria-busy={isLoading} className={styles.form} onSubmit={handleSubmit}>
        <fieldset className={styles.controls} disabled={!persist} inert={!persist} aria-label="Параметры поездки">
        <div className={styles.row}>
          <DepartureLocationField
            value={{ query: draft.originQuery, selected: draft.origin }}
            onChange={({ query, selected }) => updateDraft({ originQuery: query, origin: selected })}
            preserveSelectionOnFocus={restored !== null}
          />

          <TravelTimeField value={draft.maxTravelMinutes} onChange={(maxTravelMinutes) => updateDraft({ maxTravelMinutes })} />
        </div>

        <fieldset className={styles.fieldset}>
          <legend>Дата поездки</legend>
          {currentDate ? (
            <SelectField
              hideLabel
              label="Дата поездки"
              name="date"
              value={effectiveDate}
              onChange={(value) => updateDraft({ date: parseRelativeRecommendationDate(value) })}
              options={getRecommendationDateOptions(currentDate).filter((option) => option.value !== "today" || !todayIsUnavailable)}
            />
          ) : <input type="hidden" name="date" value={effectiveDate} />}
        </fieldset>

        <TimeFields name="time" value={effectiveTime} disabledTimes={unavailableTimes} onChange={time => updateDraft({ time })} />

        <PriorityFields value={draft.priority} conditions={activeConditions} name="priority" onChange={priority => updateDraft({ priority })} />

        <SeaConditionsFields onValidityChange={setConditionsValid} enabled={conditionsEnabled} onEnabledChange={conditionsEnabled => updateDraft({ conditionsEnabled })} value={draft.conditions ?? {}} disabled={isLoading} onChange={conditions => updateDraft({ conditions })} />
        <div className={styles.footer}>
          <SearchSubmit
            loading={isLoading}
            hint={!draft.origin ? "Выберите город или посёлок отправления из списка — тогда можно будет подобрать место." : !conditionsValid ? "Исправьте отмеченные параметры в блоке «Свои условия»." : undefined}
            describedBy={error ? "recommendation-error" : "recommendation-help"}
          >
            {isLoading ? "Сравниваем условия…" : "Подобрать место"}
          </SearchSubmit>
          <p id="recommendation-help">
            {hasSeaConditions(activeConditions) ? "Проверим заданные параметры в выбранный день и время. Пустые поля не ограничивают поиск." : "Подберём подходящие варианты с учётом прогноза погоды, состояния моря и ваших приоритетов."}
          </p>
        </div>
        {error ? (
          <div className={styles.error} id="recommendation-error" role="alert">
            {error}
          </div>
        ) : null}
        </fieldset>
      </form>
      {result ? <RecommendationResults ref={resultsRef} result={result} /> : null}
    </>
  );
}

function subscribeToClientState() {
  return () => undefined;
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}
