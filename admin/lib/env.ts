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

export function getOptionalUserAppUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_USER_APP_URL?.trim();
  return value ? value.replace(/\/+$/, "") : undefined;
}
