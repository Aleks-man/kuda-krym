import {
  timeOptions,
  timePreferenceLabel,
} from "../../model/preference-options";
import type { RecommendationTime } from "../../model/recommendation-time-availability";
import { PreferenceChoice } from "../preference-choice/preference-choice";
import styles from "../recommendation-preferences/recommendation-preferences.module.css";

export function TimeFields({
  name,
  value,
  onChange,
  disabledTimes,
}: {
  name: string;
  value: RecommendationTime;
  onChange: (value: RecommendationTime) => void;
  disabledTimes?: ReadonlySet<RecommendationTime>;
}) {
  return (
    <fieldset className={styles.fieldset}>
      <legend>{timePreferenceLabel}</legend>
      <div className={styles.fourColumns}>
        {timeOptions.map((option) => (
          <PreferenceChoice
            key={option.value}
            name={name}
            value={option.value}
            label={option.label}
            detail={option.detail}
            checked={value === option.value}
            disabled={disabledTimes?.has(option.value) ?? false}
            onChange={() => onChange(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
