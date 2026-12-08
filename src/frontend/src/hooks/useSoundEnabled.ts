import { useEffect, useState } from "react";

const SOUND_STORAGE_KEY = "__worduel_sound__";

export function useSoundEnabled() {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem(SOUND_STORAGE_KEY) !== "false";
  });

  useEffect(() => {
    const onLocal = () =>
      setSoundEnabled(localStorage.getItem(SOUND_STORAGE_KEY) !== "false");
    window.addEventListener("worduel-sound-change", onLocal);
    const onStorage = (e: StorageEvent) => {
      if (e.key === SOUND_STORAGE_KEY) {
        setSoundEnabled(e.newValue !== "false");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("worduel-sound-change", onLocal);
    };
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    localStorage.setItem(SOUND_STORAGE_KEY, next ? "true" : "false");
    setSoundEnabled(next);
    window.dispatchEvent(new Event("worduel-sound-change"));
  };

  return { soundEnabled, toggleSound };
}
