import cssEscape from "css.escape";

// React Aria overlays use this browser API, which jsdom does not implement.
if (typeof window !== "undefined") {
  globalThis.CSS ??= {} as typeof CSS;
  globalThis.CSS.escape ??= cssEscape;
}
