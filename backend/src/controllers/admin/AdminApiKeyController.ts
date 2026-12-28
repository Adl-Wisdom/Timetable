import type { Request, Response } from "express";
import { created, fail, ok } from "../../utils/responses";
import { ApiKeyService } from "../../services/api-keys/ApiKeyService";
import {
  API_KEY_SCOPES,
  normalizeScopes,
} from "../../services/api-keys/apiKeyScopes";

export class AdminApiKeyController {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  scopes = async (_req: Request, res: Response) => {
    return ok(res, "API key scopes", API_KEY_SCOPES);
  };

  list = async (_req: Request, res: Response) => {
    try {
      const keys = await this.apiKeyService.list();
      return ok(res, "API keys fetched", keys);
    } catch (err) {
      console.error("[AdminApiKeyController.list]", err);
      return fail(res, 500, "Failed to fetch API keys");
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
      if (!name) return fail(res, 400, "name is required");

      const scopes = normalizeScopes(req.body?.scopes);
      if (!scopes) {
        return fail(res, 400, "Select at least one permission");
      }

      let expiresAt: Date | null = null;
      if (req.body?.expiresAt) {
        const parsed = new Date(req.body.expiresAt);
        if (Number.isNaN(parsed.getTime())) {
          return fail(res, 400, "expiresAt is invalid");
        }
        expiresAt = parsed;
      }

      const key = await this.apiKeyService.create({
        name,
        scopes,
        expiresAt,
        createdById: req.user?.id ?? null,
      });
      return created(res, "API key created", key);
    } catch (err) {
      console.error("[AdminApiKeyController.create]", err);
      return fail(res, 500, "Failed to create API key");
    }
  };

  revoke = async (req: Request, res: Response) => {
    try {
      const key = await this.apiKeyService.revoke(req.params.id);
      if (!key) return fail(res, 404, "API key not found");
      return ok(res, "API key revoked", key);
    } catch (err) {
      console.error("[AdminApiKeyController.revoke]", err);
      return fail(res, 500, "Failed to revoke API key");
    }
  };
}
