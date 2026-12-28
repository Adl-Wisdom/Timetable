import type { NextFunction, Request, Response } from "express";
import { fail } from "../utils/responses";
import { ApiKeyService } from "../services/api-keys/ApiKeyService";
import type { ApiKeyScope } from "../services/api-keys/apiKeyScopes";

const apiKeyService = new ApiKeyService();

function readApiKey(req: Request): string | null {
  const headerKey = req.headers["x-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) {
    return headerKey.trim();
  }

  const header = req.headers.authorization;
  if (!header) return null;
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) return null;
  return token.trim();
}

export async function apiKeyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const raw = readApiKey(req);
    if (!raw) {
      return fail(res, 401, "Missing API key");
    }

    const apiKey = await apiKeyService.authenticate(raw);
    if (!apiKey) {
      return fail(res, 401, "Invalid or revoked API key");
    }

    req.apiKey = apiKey;
    return next();
  } catch {
    return fail(res, 401, "Invalid API key");
  }
}

export function requireApiScope(scope: ApiKeyScope) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.apiKey?.scopes.includes(scope)) {
      return fail(res, 403, `API key does not allow ${scope}`);
    }
    return next();
  };
}
