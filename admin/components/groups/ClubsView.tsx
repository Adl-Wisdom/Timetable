"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";

import { groupsApi } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ClubRow = {
  id: string;
  name: string;
  cohort?: { id: string; code: string } | null;
  parentGroup?: { id: string; name: string } | null;
  _count?: { students?: number };
};

export function ClubsView({ lang, dict }: { lang: string; dict: any }) {
  const [name, setName] = React.useState("");
  const queryClient = useQueryClient();

  const { data: groups, isLoading } = useQuery({
    queryKey: ["groups"],
    queryFn: () =>
      groupsApi.list({ take: 5000 }).then((r) => r.data.data as ClubRow[]),
  });

  // Clubs & extra classes: groups created without a cohort
  const clubs = React.useMemo(
    () =>
      (groups ?? [])
        .filter((g) => !g.cohort?.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [groups],
  );

  const createMutation = useMutation({
    mutationFn: (clubName: string) =>
      groupsApi.create({
        name: clubName,
        cohortId: null,
        parentGroupId: null,
        isClub: true,
      }),
    onSuccess: async () => {
      toast.success("Club created");
      setName("");
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to create club");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createMutation.mutate(name.trim());
  };

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title={dict?.nav?.clubs ?? "Clubs & Extra Classes"}
        description="Independent clubs and optional classes — no Cohort or Department required"
      />

      <Card className="border-border/50 bg-muted/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add Club or Extra Class</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row items-end gap-3"
          >
            <div className="w-full sm:max-w-md space-y-1.5">
              <Label htmlFor="club-name" className="text-xs font-semibold">
                Club Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="club-name"
                placeholder="e.g. Robotics Club, Speaking Club, JLPT N2 Prep"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="bg-background"
              />
            </div>
            <Button
              type="submit"
              disabled={!name.trim() || createMutation.isPending}
              className="gap-2 rounded-xl"
            >
              <Plus className="size-4" />
              {createMutation.isPending ? "Creating..." : "Create Club"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-muted/20 border border-border/30"
            />
          ))}
        </div>
      ) : clubs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/60 p-12 text-center space-y-2">
          <Sparkles className="mx-auto size-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            No clubs created yet. Add one above without needing a cohort or
            department.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clubs.map((club) => (
            <Link
              key={club.id}
              href={`/${lang}/dashboard/groups/${club.id}`}
              className={cn(
                "group relative flex items-center justify-between overflow-hidden rounded-2xl",
                "border border-border/40 bg-muted/20 p-5 transition-all duration-200",
                "hover:border-primary/30 hover:bg-muted/40",
              )}
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-primary/70" />
                  <h4 className="text-[15px] font-semibold tracking-tight text-foreground/90 group-hover:text-primary transition-colors">
                    {club.name}
                  </h4>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  <span className="font-medium">
                    {club._count?.students ?? 0}{" "}
                    {dict?.nav?.students ?? "students"}
                  </span>
                </div>
              </div>
              <div className="rounded-full bg-primary/10 p-2 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
                <ChevronRight className="h-4 w-4 text-primary" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
