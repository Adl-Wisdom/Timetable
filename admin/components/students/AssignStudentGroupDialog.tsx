"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { groupsApi, studentsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type GroupOption = {
  id: string;
  name: string;
};

export function AssignStudentGroupDialog({
  open,
  onOpenChange,
  studentId,
  currentGroupId,
  currentGroupName,
  dict,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  currentGroupId?: string | null;
  currentGroupName?: string | null;
  dict?: any;
}) {
  const queryClient = useQueryClient();
  const [groupId, setGroupId] = React.useState(currentGroupId ?? "");

  const { data: groupsResp, isLoading } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsApi.list({ take: 2000 }),
    enabled: open,
  });

  const groups: GroupOption[] = Array.isArray(groupsResp?.data?.data)
    ? groupsResp.data.data
    : [];

  React.useEffect(() => {
    if (open) setGroupId(currentGroupId ?? "");
  }, [open, currentGroupId]);

  const assignMutation = useMutation({
    mutationFn: () => studentsApi.update(studentId, { groupId }),
    onSuccess: async () => {
      toast.success(
        dict?.students?.assignGroupSuccess ?? "Student added to group",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["students"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] }),
      ]);
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          dict?.students?.assignGroupError ||
          "Failed to add student to group",
      );
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md rounded-[28px] border-white/10 bg-zinc-950 p-5">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">
            {dict?.students?.assignGroupTitle ?? "Assign student to group"}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {dict?.students?.assignGroupDescription ??
              "Choose the group this student should belong to."}
          </p>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="rounded-2xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white/80">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
              {dict?.students?.currentGroup ?? "Current group"}
            </span>
            <div className="mt-1 font-medium">
              {currentGroupName || dict?.students?.unassigned || "Unassigned"}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
              {dict?.students?.group ?? "Group"}
            </Label>
            <Select
              value={groupId}
              onValueChange={setGroupId}
              disabled={isLoading || assignMutation.isPending}
            >
              <SelectTrigger className="h-12 rounded-2xl border-white/10 bg-white/5 px-4">
                <SelectValue
                  placeholder={dict?.students?.selectGroup ?? "Select group"}
                />
              </SelectTrigger>
              <SelectContent>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="h-12 rounded-2xl"
          >
            {dict?.common?.cancel ?? "Cancel"}
          </Button>
          <Button
            onClick={() => assignMutation.mutate()}
            disabled={
              !groupId ||
              groupId === currentGroupId ||
              assignMutation.isPending
            }
            className="h-12 rounded-2xl px-6"
          >
            {assignMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {dict?.common?.save ?? "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
