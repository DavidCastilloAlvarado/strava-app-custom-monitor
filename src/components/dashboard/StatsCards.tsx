"use client";

import { TrainingType, TRAINING_TYPE_COLORS } from "@/lib/activity-classifier";

interface Activity {
  id: string;
  name: string;
  distance: number;
  averagePace: number | null;
  totalElevation: number;
  movingTime: number;
  startDate: Date;
  trainingType: TrainingType;
}

interface StatsData {
  weeklyKm: Record<string, number>;
  monthlyKm: Record<string, number>;
  longestRun: Activity | null;
  totalDistance: number;
  totalActivities: number;
  avgWeeklyKm: number;
  avgPace: number;
  totalElevation: number;
}

interface StatsCardsProps {
  data: StatsData;
}

export default function StatsCards({ data }: StatsCardsProps) {
  const cards = [
    {
      label: "Total Actividades",
      value: data.totalActivities.toString(),
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
        </svg>
      ),
      color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
    },
    {
      label: "Distancia Total",
      value: `${data.totalDistance.toFixed(1)} km`,
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 00-.791.126A6 6 0 000 16.874c0 .302.04.599.116.889.092.34.26.653.464.922A2.55 2.55 0 010 21h1.463c.9 0 1.614-.661 1.79-1.523a3.001 3.001 0 002.686-2.53c.09-.33.16-.67.21-1.022a60.433 60.433 0 00-.791.126M6.6 9.75V6a2.25 2.25 0 012.25-2.25h.75A2.25 2.25 0 0111.85 6v3.75m-3 0V6a2.25 2.25 0 012.25-2.25h.75A2.25 2.25 0 0115 6v3.75m-3 0V6a2.25 2.25 0 012.25-2.25h.75A2.25 2.25 0 0120.25 6v3.75" />
        </svg>
      ),
      color: "bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400",
    },
    {
      label: "KM Semanal Medio",
      value: `${data.avgWeeklyKm.toFixed(1)} km`,
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L12 16.59 21.75 18M2.25 12.001L12 10.59 21.75 12.001M2.25 6L12 4.591 21.75 6" />
        </svg>
      ),
      color: "bg-green-50 text-green-600 dark:bg-green-950/40 dark:text-green-400",
    },
    {
      label: "Desnivel Total",
      value: `${(data.totalElevation / 1000).toFixed(1)} km`,
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6L9 12.75l3-2.25L21.75 21M2.25 6L7.5 10.5 12 6l4.5 4.5L20.25 6" />
        </svg>
      ),
      color: "bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
        >
          <div className={`mb-2 inline-flex rounded-lg p-2 ${card.color}`}>
            {card.icon}
          </div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
            {card.label}
          </p>
          <p className="mt-0.5 text-xl font-bold text-gray-900 dark:text-gray-100">
            {card.value}
          </p>
        </div>
      ))}
    </div>
  );
}
