// Clean file: reads configuration from the environment instead of hardcoding it.
export function feedBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL;
}
