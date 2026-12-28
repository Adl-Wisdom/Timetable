import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma";
import { normalizeScopes, type ApiKeyScope } from "./apiKeyScopes";

function hashKey(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

function publicKey(row: {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: unknown;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    scopes: normalizeScopes(row.scopes) ?? [],
    lastUsedAt: row.lastUsedAt,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
    active: !row.revokedAt && (!row.expiresAt || row.expiresAt > new Date()),
  };
}

export class ApiKeyService {
  async list() {
    const rows = await prisma.apiKey.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return rows.map(publicKey);
  }

  async create(input: {
    name: string;
    scopes: ApiKeyScope[];
    expiresAt?: Date | null;
    createdById?: string | null;
  }) {
    const raw = `uf_${randomBytes(24).toString("base64url")}`;
    const row = await prisma.apiKey.create({
      data: {
        name: input.name,
        keyPrefix: raw.slice(0, 10),
        keyHash: hashKey(raw),
        scopes: input.scopes,
        expiresAt: input.expiresAt ?? null,
        createdById: input.createdById ?? null,
      },
    });

    return {
      ...publicKey(row),
      key: raw,
    };
  }

  async revoke(id: string) {
    const existing = await prisma.apiKey.findUnique({ where: { id } });
    if (!existing) return null;
    if (existing.revokedAt) return publicKey(existing);

    const row = await prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return publicKey(row);
  }

  async authenticate(raw: string) {
    const keyHash = hashKey(raw);
    const row = await prisma.apiKey.findUnique({ where: { keyHash } });
    if (!row || row.revokedAt) return null;
    if (row.expiresAt && row.expiresAt <= new Date()) return null;

    await prisma.apiKey.update({
      where: { id: row.id },
      data: { lastUsedAt: new Date() },
    });

    return {
      id: row.id,
      name: row.name,
      scopes: normalizeScopes(row.scopes) ?? [],
    };
  }
}
