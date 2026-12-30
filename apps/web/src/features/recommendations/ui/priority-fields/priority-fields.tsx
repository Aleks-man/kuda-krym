import { hasSeaConditions, type SeaConditions } from "@kuda-krym/contracts";
import { priorityOptions } from "../../model/preference-options";
import { PreferenceChoice } from "../preference-choice/preference-choice";
import styles from "../recommendation-preferences/recommendation-preferences.module.css";

type Priority = (typeof priorityOptions)[number]["value"];
export function PriorityFields({
  value,
  onChange,
  conditions,
  name,
}: {
  value: Priority;
  onChange: (value: Priority) => void;
  conditions: SeaConditions;
  name: string;
}) {
  const custom = hasSeaConditions(conditions);
  return (
    <>
      {custom ? <input type="hidden" name={name} value={value} /> : null}
      <fieldset className={styles.fieldset} disabled={custom}>
        <legend>Приоритет подбора</legend>
        <div className={styles.threeColumns}>
          {priorityOptions.map((option) => (
            <PreferenceChoice
              key={option.value}
              name={name}
              value={option.value}
              label={option.label}
              icon={option.icon}
              checked={value === option.value}
              disabled={custom}
              onChange={() => onChange(option.value)}
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}
