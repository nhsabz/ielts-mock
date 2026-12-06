import { TUTOR_LANGUAGES, TUTOR_MODES, type TutorLanguage, type TutorMode } from "@/lib/tutor/schema";
import type { Dictionary } from "@/lib/i18n";

type Props = {
  t: Dictionary["tutor"];
  mode: TutorMode;
  language: TutorLanguage;
  onMode: (mode: TutorMode) => void;
  onLanguage: (language: TutorLanguage) => void;
};

const choice =
  "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";

/** Mode and reply language for a new chat. Native radios, so arrow keys work. */
export function ModePicker({ t, mode, language, onMode, onLanguage }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">{t.modeLabel}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TUTOR_MODES.map((m) => (
            <label key={m} className={choice}>
              <span className="flex items-center gap-2 font-medium">
                <input
                  type="radio"
                  name="tutor-mode"
                  value={m}
                  checked={mode === m}
                  onChange={() => onMode(m)}
                  className="size-4 accent-primary"
                />
                {t.modes[m].name}
              </span>
              <span className="text-sm text-muted-foreground">{t.modes[m].hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <legend className="mb-2 font-semibold">{t.languageLabel}</legend>
        {TUTOR_LANGUAGES.map((l) => (
          <label key={l} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="tutor-language"
              value={l}
              checked={language === l}
              onChange={() => onLanguage(l)}
              className="size-4 accent-primary"
            />
            <span lang={l === "bn" ? "bn" : "en"}>{t.languages[l]}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
