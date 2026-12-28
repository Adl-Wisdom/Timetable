"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { monthlyScheduleApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ScheduleMonthRow = {
  year: number;
  month: number;
  days: number;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function monthKey(year: number, month: number) {
  return `${year}-${pad2(month)}`;
}

const MONTH_NAMES = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  uz: [
    "Yanvar",
    "Fevral",
    "Mart",
    "Aprel",
    "May",
    "Iyun",
    "Iyul",
    "Avgust",
    "Sentabr",
    "Oktabr",
    "Noyabr",
    "Dekabr",
  ],
} as const;

function getMonthName(month: number, lang: string) {
  const names = lang === "uz" ? MONTH_NAMES.uz : MONTH_NAMES.en;
  return names[month - 1] ?? String(month);
}

export function CreateScheduleView({
  lang,
  dict,
}: {
  lang: string;
  dict: any;
}) {
  const router = useRouter();
  const now = new Date();
  const [year, setYear] = React.useState(now.getFullYear());
  const [month, setMonth] = React.useState(now.getMonth() + 1);
  const [loading, setLoading] = React.useState(true);
  const [existing, setExisting] = React.useState<ScheduleMonthRow[]>([]);

  const t = dict?.schedule ?? {};
  const selectedKey = monthKey(year, month);
  const alreadyExists = existing.some(
    (row) => row.year === year && row.month === month,
  );

  React.useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await monthlyScheduleApi.months();
        const list = (res.data?.data ?? []) as ScheduleMonthRow[];
        if (!active) return;
        setExisting(list);
      } catch (err: any) {
        if (!active) return;
        toast.error(
          err?.response?.data?.message ??
            t.loadFailed ??
            "Failed to load schedules",
        );
        setExisting([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [t.loadFailed]);

  const openBuilder = () => {
    router.push(
      `/${lang}/dashboard/schedule/manage?month=${encodeURIComponent(selectedKey)}`,
    );
  };

  return (
    <div className="container max-w-2xl py-8 space-y-8">
      <Link
        href={`/${lang}/dashboard/schedule`}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t.title ?? "Schedule"}
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.createTitle ?? t.createNew ?? "Create new schedule"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t.createDescription ??
            "Choose the month, then add lessons in the builder."}
        </p>
      </div>

      <div className="space-y-6 rounded-[28px] border border-border/40 bg-muted/10 p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground/70">
            {t.year ?? "Year"}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-xl"
              onClick={() => setYear((value) => Math.max(2000, value - 1))}
            >
              −
            </Button>
            <span className="min-w-16 text-center text-lg font-semibold tabular-nums">
              {year}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-xl"
              onClick={() => setYear((value) => Math.min(2100, value + 1))}
            >
              +
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground/70">
            {t.month ?? "Month"}
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 12 }, (_, index) => {
              const value = index + 1;
              const exists = existing.some(
                (row) => row.year === year && row.month === value,
              );
              const selected = month === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMonth(value)}
                  className={cn(
                    "rounded-2xl border px-3 py-3 text-left transition-colors",
                    selected
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/50 bg-background hover:bg-muted/40",
                  )}
                >
                  <div className="text-sm font-medium">
                    {getMonthName(value, lang)}
                  </div>
                  {exists ? (
                    <div
                      className={cn(
                        "mt-1 text-[10px] uppercase tracking-wide",
                        selected ? "text-background/70" : "text-muted-foreground",
                      )}
                    >
                      {t.exists ?? "Exists"}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {dict?.common?.loading ?? "Loading..."}
          </div>
        ) : alreadyExists ? (
          <p className="text-sm text-muted-foreground">
            {t.alreadyExists ??
              "This month already has a schedule. You can open it and keep editing."}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t.createHint ??
              "The month stays empty until you add the first lesson."}
          </p>
        )}

        <Button
          type="button"
          className="h-11 w-full rounded-2xl"
          onClick={openBuilder}
        >
          <CalendarPlus className="mr-2 h-4 w-4" />
          {alreadyExists
            ? (t.openSchedule ?? "Open schedule")
            : (t.continueCreate ?? "Continue")}
        </Button>
      </div>
    </div>
  );
}
