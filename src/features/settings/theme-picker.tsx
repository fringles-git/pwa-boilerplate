import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Monitor, Moon, Sun } from "lucide-react";
import { ThemeSchema, useUiStore, type Theme } from "../../store/ui";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export function ThemePicker() {
  const theme = useUiStore((ui) => ui.theme);
  const setTheme = useUiStore((ui) => ui.setTheme);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p id="theme-label" className="font-medium">
        Theme
      </p>
      <SegmentedControl
        aria-labelledby="theme-label"
        value={theme}
        onValueChange={(value) => setTheme(ThemeSchema.parse(value))}
        className="max-sm:w-full"
      >
        <SegmentedControlIndicator />
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <SegmentedControlItem key={value} value={value} className="gap-2">
            <Icon aria-hidden="true" />
            {label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}
