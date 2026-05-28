"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import WeeklyKmChart from "@/components/charts/WeeklyKmChart";
import PaceEvolutionChart from "@/components/charts/PaceEvolutionChart";
import TypeDistributionChart from "@/components/charts/TypeDistributionChart";
import MonthlyVolumeChart from "@/components/charts/MonthlyVolumeChart";
import StatsCards from "@/components/dashboard/StatsCards";
import ActivityList from "@/components/activities/ActivityList";
import LoadingChart from "@/components/ui/LoadingSkeleton";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import { TRAINING_TYPE_LABELS, TRAINING_TYPE_COLORS, TrainingType } from "@/lib/activity-classifier";
import { format, startOfWeek, startOfMonth } from "date-fns";
import { es } from "date-fns/locale";

interface RawActivity {
  id: string;
  name: string;
  distance: number;
  averagePace: number | null;
  totalElevation: number;
  movingTime: number;
  startDate: string;
  trainingType: TrainingType;
  calories: number | null;
  averageHeartRate: number | null;
}

interface DashboardData {
  activities: RawActivity[];
  weeklyKm: { week: string; km: number }[];
  monthlyKm: { month: string; km: number }[];
  paceEvolution: { date: string; pace: number }[];
  typeDistribution: { name: string; value: number; color: string }[];
  longestRun: RawActivity | null;
  totalDistance: number;
  totalActivities: number;
  avgWeeklyKm: number;
  avgPace: number;
  totalElevation: number;
}

export default function DashboardContent() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [synced, setSynced] = useState<string | null>(null);
  const [stravaError, setStravaError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("synced") === "true") {
      const created = params.get("created") || "0";
      const updated = params.get("updated") || "0";
      setSynced(`Sincronizado: ${created} nuevos, ${updated} actualizados`);
      params.delete("synced");
      params.delete("created");
      params.delete("updated");
      const newUrl = window.location.pathname + "?" + params.toString();
      window.history.replaceState({}, "", newUrl);
    }
    if (params.get("strava_error")) {
      setStravaError(params.get("strava_error")!);
      params.delete("strava_error");
      const newUrl = window.location.pathname + "?" + params.toString();
      window.history.replaceState({}, "", newUrl);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/activities");
      if (!res.ok) throw new Error("Error al cargar datos");
      const json = await res.json();
      const activities = json.activities as RawActivity[];

      const weeklyMap = new Map<string, number>();
      const monthlyMap = new Map<string, number>();
      const paceData: { date: string; pace: number; sortKey: string }[] = [];
      const typeCounts = new Map<string, number>();
      let totalDist = 0;
      let totalEl = 0;
      let totalPace = 0;
      let paceCount = 0;
      let longest: RawActivity | null = null;

      for (const a of activities) {
        const d = new Date(a.startDate);
        const weekStart = startOfWeek(d, { weekStartsOn: 1 });
        const weekKey = format(weekStart, "ww-'yy", { locale: es });
        const weekSort = format(weekStart, "yyyy-MM-dd");
        const monthKey = format(startOfMonth(d), "MMM yyyy", { locale: es });
        const monthSort = format(startOfMonth(d), "yyyy-MM");

        weeklyMap.set(weekSort + "|" + weekKey, (weeklyMap.get(weekSort + "|" + weekKey) || 0) + a.distance);
        monthlyMap.set(monthSort + "|" + monthKey, (monthlyMap.get(monthSort + "|" + monthKey) || 0) + a.distance);

        if (a.averagePace && a.averagePace > 0) {
          paceData.push({
            date: format(d, "dd/MM", { locale: es }),
            pace: a.averagePace / 60,
            sortKey: format(d, "yyyy-MM-dd"),
          });
          totalPace += a.averagePace;
          paceCount++;
        }

        typeCounts.set(a.trainingType, (typeCounts.get(a.trainingType) || 0) + 1);
        totalDist += a.distance;
        totalEl += a.totalElevation;

        if (!longest || a.distance > longest.distance) {
          longest = a;
        }
      }

      const weeklyKm = Array.from(weeklyMap.entries())
        .map(([key, km]) => ({ week: `Sem ${key.split("|")[1]}`, km: Math.round(km * 10) / 10, sortKey: key.split("|")[0] }))
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
        .map(({ week, km }) => ({ week, km }));

      const monthlyKm = Array.from(monthlyMap.entries())
        .map(([key, km]) => ({ month: key.split("|")[1], km: Math.round(km * 10) / 10, sortKey: key.split("|")[0] }))
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
        .map(({ month, km }) => ({ month, km }));

      const typeDistribution = Object.entries(TRAINING_TYPE_LABELS).map(
        ([key, label]) => ({
          name: label,
          value: typeCounts.get(key) || 0,
          color: TRAINING_TYPE_COLORS[key as TrainingType],
        })
      ).filter((d) => d.value > 0);

      const paceSorted = paceData
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
        .slice(-30)
        .map(({ date, pace }) => ({ date, pace }));

      const weeks = weeklyMap.size || 1;

      setData({
        activities,
        weeklyKm,
        monthlyKm,
        paceEvolution: paceSorted,
        typeDistribution,
        longestRun: longest,
        totalDistance: Math.round(totalDist * 10) / 10,
        totalActivities: activities.length,
        avgWeeklyKm: Math.round((totalDist / weeks) * 10) / 10,
        avgPace: paceCount > 0 ? Math.round(((totalPace / paceCount) / 60) * 100) / 100 : 0,
        totalElevation: totalEl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatPace = (p: number | null) => {
    if (!p || p <= 0) return "--";
    const paceMin = p / 60;
    const m = Math.floor(paceMin);
    const s = Math.round((paceMin % 1) * 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-gray-200/80 dark:bg-gray-700/50" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-xl bg-gray-200/80 dark:bg-gray-700/50" />
          <div className="h-72 animate-pulse rounded-xl bg-gray-200/80 dark:bg-gray-700/50" />
          <div className="h-72 animate-pulse rounded-xl bg-gray-200/80 dark:bg-gray-700/50" />
          <div className="h-72 animate-pulse rounded-xl bg-gray-200/80 dark:bg-gray-700/50" />
        </div>
      </div>
    );
  }

  if (stravaError) {
    return (
      <ErrorState
        title="Error al conectar con Strava"
        message={stravaError}
        onRetry={() => {
          fetch("/api/strava/sync", { method: "POST" })
            .then((res) => {
              if (res.status === 401) {
                window.location.href = "/api/strava/authorize";
              } else {
                router.refresh();
              }
            });
        }}
      />
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  if (!data || data.totalActivities === 0) {
    return (
      <EmptyState
        title="Sin datos de entrenamiento"
        description="Conecta con Strava para importar tus actividades de running"
        actionLabel="Conectar con Strava"
        onAction={async () => {
          const res = await fetch("/api/strava/sync", { method: "POST" });
          if (res.status === 401) {
            router.push("/api/strava/authorize");
          } else {
            fetchData();
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {synced && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-800 dark:bg-green-950/30 dark:text-green-400">
          {synced}
        </div>
      )}

      <StatsCards
        data={{
          totalActivities: data.totalActivities,
          totalDistance: data.totalDistance,
          avgWeeklyKm: data.avgWeeklyKm,
          totalElevation: data.totalElevation,
          weeklyKm: {},
          monthlyKm: {},
          longestRun: null,
          avgPace: data.avgPace,
        }}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Kilómetros por semana
          </h3>
          <WeeklyKmChart data={data.weeklyKm} />
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Evolución del ritmo medio
          </h3>
          <PaceEvolutionChart data={data.paceEvolution} />
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Distribución por tipo
          </h3>
          <TypeDistributionChart data={data.typeDistribution} />
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Volumen mensual
          </h3>
          <MonthlyVolumeChart data={data.monthlyKm} />
        </div>
      </div>

      {data.longestRun && (
        <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h3 className="mb-3 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Tirada más larga
          </h3>
          <div className="flex items-center gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
              style={{ backgroundColor: TRAINING_TYPE_COLORS[data.longestRun.trainingType] }}
            >
              {data.longestRun.distance.toFixed(1)}
            </div>
            <div className="flex-1">
              <p className="font-semibold text-gray-900 dark:text-gray-100">
                {data.longestRun.name}
              </p>
              <p className="text-sm text-gray-500">
                {data.longestRun.distance.toFixed(1)} km · {formatDuration(data.longestRun.movingTime)} · Ritmo {formatPace(data.longestRun.averagePace)}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
          Últimas actividades
        </h3>
        <ActivityList activities={data.activities.slice(0, 10).map((a) => ({ ...a, startDate: new Date(a.startDate) }))} />
      </div>
    </div>
  );
}
