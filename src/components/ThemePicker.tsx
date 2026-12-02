import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";
import { getStoredThemeMode, setThemeMode, type ThemeMode } from "@/utils/themeMode";

const modeButton = cva(
  "w-full rounded-xl border-2 p-3 text-sm font-medium transition-colors",
  {
    variants: {
      active: {
        true: "border-accent bg-accent-soft text-accent dark:border-accent dark:bg-accent-soft dark:text-accent",
        false: "border-separator bg-surface text-foreground hover:bg-surface-secondary dark:border-separator dark:bg-transparent dark:text-foreground dark:hover:bg-surface-secondary",
      },
    },
    defaultVariants: { active: false },
  }
);

export default function ThemePicker() {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => getStoredThemeMode());

  useEffect(() => {
    setThemeMode(themeMode);
  }, [themeMode]);

  return (
    <div className="grid grid-cols-3 gap-2">
      {([
        { mode: "light", icon: <Sun className="h-6 w-6" />, label: "Light" },
        { mode: "dark", icon: <Moon className="h-6 w-6" />, label: "Dark" },
        { mode: "system", icon: <Monitor className="h-6 w-6" />, label: "System" },
      ] as const).map(({ mode, icon, label }) => (
        <button
          key={mode}
          type="button"
          className={cn(modeButton({ active: themeMode === mode }))}
          onClick={() => setThemeModeState(mode)}
        >
          <span className="flex flex-col items-center gap-1">
            {icon}
            <span>{label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
