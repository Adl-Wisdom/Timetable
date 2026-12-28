"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";

import { groupsApi } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type Group = {
  id: string;
  name: string;
  _count?: { students?: number };
};

export function GroupsView({ lang, dict }: { lang: string; dict: any }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");

  const { data: groups, isLoading: groupsLoading } = useQuery({
    queryKey: ["groups"],
    queryFn: () =>
      groupsApi.list({ take: 1000 }).then((r) => r.data.data as Group[]),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => groupsApi.create({ name }),
    onSuccess: async () => {
      setNewName("");
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
  });

  return (
    <div className="container space-y-4">
      <PageHeader
        title={dict?.groups?.title ?? "Groups"}
        actions={
          <div className="flex gap-2">
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button>{dict?.groups?.create ?? "New group"}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {dict?.groups?.create ?? "New group"}
                  </DialogTitle>
                  <DialogDescription>
                    {dict?.groups?.createHint ?? "Yangi guruh yarating."}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-2">
                  <Label htmlFor="groupName">
                    {dict?.common?.name ?? "Name"}
                  </Label>
                  <Input
                    id="groupName"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={dict?.groups?.namePlaceholder ?? "e.g. 23A"}
                  />
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                    disabled={createMutation.isPending}
                  >
                    {dict?.common?.cancel ?? "Cancel"}
                  </Button>
                  <Button
                    onClick={() => createMutation.mutate(newName.trim())}
                    disabled={
                      createMutation.isPending || newName.trim().length === 0
                    }
                  >
                    {createMutation.isPending
                      ? (dict?.common?.loading ?? "Creating...")
                      : (dict?.common?.create ?? "Create")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {groupsLoading ? (
        <div>{dict?.common?.loading ?? "Loading..."}</div>
      ) : groups && groups.length ? (
        <Card>
          <CardContent className="pt-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/${lang}/dashboard/groups/${g.id}`}
                  className="block"
                >
                  <div className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="font-medium">{g.name}</div>
                        {typeof g._count?.students === "number" ? (
                          <Badge variant="outline" className="text-[10px]">
                            {g._count.students}{" "}
                            {dict?.students?.title ?? "students"}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {dict?.groups?.openGroupHint ??
                          "Open group to view students"}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title={dict?.groups?.noGroupsTitle ?? "No groups found"}
          description={
            dict?.groups?.noGroupsDescription ??
            "Create groups first, then you can view students by group here"
          }
        />
      )}
    </div>
  );
}
