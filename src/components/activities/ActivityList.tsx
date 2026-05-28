"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { TrainingType, TRAINING_TYPE_LABELS, TRAINING_TYPE_COLORS } from "@/lib/activity-classifier";

interface Activity {
  id: string;
  name: string;
  distance: number;
  averagePace: number | null;
  totalElevation: number;
  movingTime: number;
  startDate: Date | string;
  trainingType: TrainingType;
  calories: number | null;
  averageHeartRate: number | null;
}

function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "EEE d MMM yyyy", { locale: es });
}

function formatPace(paceSeconds: number | null): string {
  if (!paceSeconds || paceSeconds <= 0) return "--";
  const paceMin = paceSeconds / 60;
  const minutes = Math.floor(paceMin);
  const seconds = Math.round((paceMin % 1) * 60);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  return `${minutes}m ${secs}s`;
}

export default function ActivityList({ activities }: { activities: Activity[] }) {
  if (activities.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-gray-500">No hay actividades que mostrar</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activities.map((activity) => (
        <div
          key={activity.id}
          className="group flex items-center gap-4 rounded-xl border border-gray-100 bg-white p-4 transition-all hover:border-gray-200 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-gray-700"
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
            style={{ backgroundColor: TRAINING_TYPE_COLORS[activity.trainingType] }}
          >
            {TRAINING_TYPE_LABELS[activity.trainingType].charAt(0)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">
                {activity.name}
              </h4>
              <span
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white"
                style={{ backgroundColor: TRAINING_TYPE_COLORS[activity.trainingType] }}
              >
                {TRAINING_TYPE_LABELS[activity.trainingType]}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {formatDate(activity.startDate)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-6 text-right">
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Distancia</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {activity.distance.toFixed(1)} km
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Duración</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {formatDuration(activity.movingTime)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Ritmo</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {formatPace(activity.averagePace)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Desnivel</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {Math.round(activity.totalElevation)} m
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
