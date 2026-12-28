function missingApiUrlError(): Error {
  return new Error(
    "Missing required environment variable NEXT_PUBLIC_API_URL. Copy admin/.env.example to admin/.env.local (or set NEXT_PUBLIC_API_URL in your deployment environment).",
  );
}

export function getApiBaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!value) {
    throw missingApiUrlError();
  }
  return value.replace(/\/+$/, "");
}

// Used by Next.js server components / server helpers. Allows reaching the
// backend over an internal Docker network (INTERNAL_API_URL) while browsers
// continue using NEXT_PUBLIC_API_URL.
export function getServerApiBaseUrl(): string {
  const internal = process.env.INTERNAL_API_URL?.trim();
  if (internal) {
    return internal.replace(/\/+$/, "");
  }
  return getApiBaseUrl();
}

export function getOptionalUserAppUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_USER_APP_URL?.trim();
  return value ? value.replace(/\/+$/, "") : undefined;
}
