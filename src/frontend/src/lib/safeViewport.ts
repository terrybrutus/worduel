export function getSafeViewport(): HTMLElement | undefined {
  return typeof document === "undefined"
    ? undefined
    : (document.getElementById("app-viewport") ?? undefined);
}

export function getOverlayContainer(): HTMLElement | undefined {
  return typeof document === "undefined"
    ? undefined
    : (document.getElementById("app-overlays") ?? getSafeViewport());
}
