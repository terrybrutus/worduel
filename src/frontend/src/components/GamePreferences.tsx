import { Moon, Settings2, Sun, Volume2, VolumeX } from "lucide-react";
import { useSoundEnabled } from "../hooks/useSoundEnabled";
import { useTheme } from "../hooks/useTheme";
import { AppButton } from "./AppButton";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

export function GamePreferences() {
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound } = useSoundEnabled();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <AppButton
          aria-label="Game settings"
          className="flex h-11 w-11 shrink-0 items-center justify-center"
          data-ocid="game.settings_button"
        >
          <Settings2 size={20} />
        </AppButton>
      </PopoverTrigger>
      <PopoverContent
        className="w-64 space-y-2"
        align="end"
        onKeyDown={(event) => event.stopPropagation()}
      >
        <h2 className="font-semibold">Game settings</h2>
        <AppButton
          role="switch"
          aria-checked={theme === "light"}
          aria-label="Light mode"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between gap-3 px-2 text-sm"
        >
          <span className="flex items-center gap-2">
            {theme === "light" ? <Sun size={18} /> : <Moon size={18} />}Light
            mode
          </span>
          <span>{theme === "light" ? "On" : "Off"}</span>
        </AppButton>
        <AppButton
          role="switch"
          aria-checked={soundEnabled}
          aria-label="Sound"
          onClick={toggleSound}
          className="flex w-full items-center justify-between gap-3 px-2 text-sm"
        >
          <span className="flex items-center gap-2">
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}Sound
          </span>
          <span>{soundEnabled ? "On" : "Off"}</span>
        </AppButton>
      </PopoverContent>
    </Popover>
  );
}
