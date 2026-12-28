"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Plus, ShieldOff } from "lucide-react";
import { toast } from "sonner";

import { apiKeysApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  teacherGlassCard,
  teacherGlassChip,
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

const SCOPES = [
  "schedule",
  "students",
  "teachers",
  "groups",
  "subjects",
  "attendance",
  "grades",
] as const;

type Scope = (typeof SCOPES)[number];

type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: Scope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  active: boolean;
};

function formatDate(value: string | null, lang: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString(lang === "uz" ? "uz-UZ" : "en-GB");
}

export function ApiKeysView({ lang, dict }: { lang: string; dict: any }) {
  const t = dict?.apiKeys ?? {};
  const queryClient = useQueryClient();
  const [name, setName] = React.useState("");
  const [scopes, setScopes] = React.useState<Scope[]>(["schedule"]);
  const [createdKey, setCreatedKey] = React.useState<string | null>(null);

  const { data: keys, isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => apiKeysApi.list().then((r) => r.data.data as ApiKeyRow[]),
  });

  const createMutation = useMutation({
    mutationFn: () => apiKeysApi.create({ name: name.trim(), scopes }),
    onSuccess: async (res) => {
      setCreatedKey(res.data?.data?.key ?? null);
      setName("");
      toast.success(t.createSuccess ?? "API key created");
      await queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || t.createError || "Failed to create API key");
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.revoke(id),
    onSuccess: async () => {
      toast.success(t.revokeSuccess ?? "API key revoked");
      await queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || t.revokeError || "Failed to revoke API key");
    },
  });

  const toggleScope = (scope: Scope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope],
    );
  };

  const scopeLabel = (scope: Scope) => t.scopes?.[scope] ?? scope;

  return (
    <div className="relative container max-w-5xl py-10 space-y-8">
      <div className={teacherLightWash} />

      <div className="space-y-2 px-1">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white/90">
          {t.title ?? "API keys"}
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          {t.description ??
            "Create read-only keys so other projects can read timetable data."}
        </p>
      </div>

      <section className={cn(teacherGlassCard, "p-6 md:p-8 space-y-6")}>
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-semibold">{t.createTitle ?? "New key"}</h2>
        </div>

        <div className="space-y-2">
          <Label htmlFor="api-key-name">{t.name ?? "Name"}</Label>
          <Input
            id="api-key-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePlaceholder ?? "Student portal"}
            className={cn("h-11 rounded-2xl", teacherGlassInput)}
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setScopes(["schedule"])}
            >
              {t.presetSchedule ?? "Schedule only"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setScopes([...SCOPES])}
            >
              {t.presetAll ?? "All data"}
            </Button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t.scheduleGroup ?? "Schedule"}
            </p>
            <ScopeChip
              checked={scopes.includes("schedule")}
              label={scopeLabel("schedule")}
              onClick={() => toggleScope("schedule")}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t.otherGroup ?? "Other data"}
            </p>
            <div className="flex flex-wrap gap-2">
              {SCOPES.filter((scope) => scope !== "schedule").map((scope) => (
                <ScopeChip
                  key={scope}
                  checked={scopes.includes(scope)}
                  label={scopeLabel(scope)}
                  onClick={() => toggleScope(scope)}
                />
              ))}
            </div>
          </div>
        </div>

        <Button
          className="rounded-2xl h-11 px-6"
          disabled={!name.trim() || scopes.length === 0 || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          <Plus className="h-4 w-4 mr-2" />
          {t.create ?? "Create key"}
        </Button>

        {createdKey ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
              {t.copyOnce ?? "Copy this key now. It will not be shown again."}
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded-xl bg-white/80 px-3 py-2 text-sm dark:bg-black/30">
                {createdKey}
              </code>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={async () => {
                  await navigator.clipboard.writeText(createdKey);
                  toast.success(t.copied ?? "Copied");
                }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="px-1 text-lg font-semibold">{t.listTitle ?? "Existing keys"}</h2>
        {isLoading ? (
          <p className="px-1 text-sm text-muted-foreground">
            {dict?.common?.loading ?? "Loading..."}
          </p>
        ) : !keys?.length ? (
          <p className="px-1 text-sm text-muted-foreground">
            {t.empty ?? "No API keys yet."}
          </p>
        ) : (
          <div className="space-y-3">
            {keys.map((key) => (
              <div key={key.id} className={cn(teacherGlassCard, "p-5 space-y-3")}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white/90">{key.name}</p>
                    <p className="text-sm text-muted-foreground font-mono">{key.keyPrefix}…</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium",
                        key.active
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-white/50",
                      )}
                    >
                      {key.active ? (t.active ?? "Active") : (t.revoked ?? "Revoked")}
                    </span>
                    {key.active ? (
                      <Button
                        variant="outline"
                        className="rounded-xl"
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(key.id)}
                      >
                        <ShieldOff className="h-4 w-4 mr-2" />
                        {t.revoke ?? "Revoke"}
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {key.scopes.map((scope) => (
                    <span
                      key={scope}
                      className={cn("rounded-full border px-3 py-1 text-xs", teacherGlassChip)}
                    >
                      {scopeLabel(scope)}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.createdAt ?? "Created"}: {formatDate(key.createdAt, lang)}
                  {" · "}
                  {t.lastUsed ?? "Last used"}: {formatDate(key.lastUsedAt, lang)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ScopeChip({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1.5 text-sm transition-colors",
        checked
          ? "border-primary bg-primary text-primary-foreground"
          : teacherGlassChip,
      )}
    >
      {label}
    </button>
  );
}
