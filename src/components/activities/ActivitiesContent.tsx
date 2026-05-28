"use client";

import { useEffect, useState, useCallback } from "react";
import ActivityList from "@/components/activities/ActivityList";
import ActivityFilters from "@/components/activities/ActivityFilters";
import { LoadingCards } from "@/components/ui/LoadingSkeleton";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import { TrainingType } from "@/lib/activity-classifier";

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

export default function ActivitiesContent() {
  const [activities, setActivities] = useState<RawActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState("");
  const [allActivities, setAllActivities] = useState<RawActivity[]>([]);
  const [activityCounts, setActivityCounts] = useState<Record<string, number>>({});

  const fetchData = useCallback(async (type: string) => {
    setLoading(true);
    setError(null);

    try {
      const url = type
        ? `/api/activities/filtered?type=${encodeURIComponent(type)}`
        : "/api/activities";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Error al cargar actividades");
      const json = await res.json();
      const data = json.activities as RawActivity[];
      setActivities(data);

      if (!type) {
        setAllActivities(data);
        const counts: Record<string, number> = { "": data.length };
        for (const a of data) {
          counts[a.trainingType] = (counts[a.trainingType] || 0) + 1;
        }
        setActivityCounts(counts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData("");
  }, [fetchData]);

  const handleTypeChange = (type: string) => {
    setSelectedType(type);
    fetchData(type);
  };

  if (loading && activities.length > 0) {
    return <LoadingCards count={5} />;
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-40 animate-pulse rounded-lg bg-gray-200/80 dark:bg-gray-700/50" />
        <LoadingCards count={5} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => fetchData(selectedType)} />;
  }

  if (allActivities.length === 0) {
    return (
      <EmptyState
        title="Sin actividades importadas"
        description="Conecta con Strava para sincronizar tus entrenamientos de running"
        actionLabel="Conectar con Strava"
        onAction={async () => {
          const res = await fetch("/api/strava/sync", { method: "POST" });
          if (res.status === 401) {
            window.location.href = "/api/strava/authorize";
          } else {
            fetchData("");
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
          Todas las actividades
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {allActivities.length} entrenamientos sincronizados
        </p>
      </div>

      <ActivityFilters
        selectedType={selectedType}
        onTypeChange={handleTypeChange}
        activityCounts={activityCounts}
      />

      <ActivityList
        activities={activities.map((a) => ({
          ...a,
          startDate: new Date(a.startDate),
        }))}
      />
    </div>
  );
}
