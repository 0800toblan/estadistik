import { useCallback, useEffect, useState } from "react";
import {
  DARK_THEME,
  LIGHT_THEME,
  getMediaQuery,
  readSavedTheme,
  resolveTheme,
  saveTheme,
} from "./theme";

const META_COLOR = { [DARK_THEME]: "#0B0C0E", [LIGHT_THEME]: "#F4F4F0" };

export function useTheme() {
  const [theme, setTheme] = useState(() => resolveTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", META_COLOR[theme] || META_COLOR[DARK_THEME]);
  }, [theme]);

  useEffect(() => {
    const media = getMediaQuery();
    if (!media?.addEventListener) return;
    const onChange = () => {
      if (!readSavedTheme()) setTheme(media.matches ? LIGHT_THEME : DARK_THEME);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((actual) => saveTheme(actual === LIGHT_THEME ? DARK_THEME : LIGHT_THEME));
  }, []);

  return { theme, toggleTheme };
}
