"use client";

import { TrainingType, TRAINING_TYPE_LABELS } from "@/lib/activity-classifier";

interface ActivityFiltersProps {
  selectedType: string;
  onTypeChange: (type: string) => void;
  activityCounts: Record<string, number>;
}

export default function ActivityFilters({
  selectedType,
  onTypeChange,
  activityCounts,
}: ActivityFiltersProps) {
  const types = ["", ...Object.keys(TRAINING_TYPE_LABELS)] as const;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onTypeChange("")}
        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
          selectedType === ""
            ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
            : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
        }`}
      >
        Todos
        {activityCounts[""] != null && (
          <span className="ml-1.5 text-xs opacity-70">
            ({activityCounts[""]})
          </span>
        )}
      </button>
      {types.filter(Boolean).map((type) => (
        <button
          key={type}
          onClick={() => onTypeChange(type)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            selectedType === type
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
          }`}
        >
          {TRAINING_TYPE_LABELS[type as TrainingType]}
          {activityCounts[type] != null && (
            <span className="ml-1.5 text-xs opacity-70">
              ({activityCounts[type]})
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
