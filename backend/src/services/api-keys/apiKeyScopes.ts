export const API_KEY_SCOPES = [
  "schedule",
  "students",
  "teachers",
  "groups",
  "subjects",
  "attendance",
  "grades",
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export function isApiKeyScope(value: unknown): value is ApiKeyScope {
  return (
    typeof value === "string" &&
    (API_KEY_SCOPES as readonly string[]).includes(value)
  );
}

export function normalizeScopes(value: unknown): ApiKeyScope[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const scopes = Array.from(new Set(value.filter(isApiKeyScope)));
  return scopes.length ? scopes : null;
}
