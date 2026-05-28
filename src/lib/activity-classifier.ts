export type TrainingType = "suave" | "series" | "tirada_larga" | "carrera";

export interface TrainingClassification {
  type: TrainingType;
  confidence: number;
  reason: string;
}

export function classifyTraining(
  name: string,
  distance: number,
  duration: number,
  avgSpeed: number,
  maxSpeed: number,
  elevation: number,
  workoutType?: number
): TrainingClassification {
  const pace = distance > 0 ? (duration / distance) / 60 : 0;
  const speedRatio = avgSpeed > 0 ? avgSpeed / maxSpeed : 0;
  const lowerName = name.toLowerCase();

  const nameScore: Record<string, TrainingType> = {
    series: "series",
    interval: "series",
    tempo: "carrera",
    fartlek: "series",
    velocidad: "series",
    "alt. velocidad": "series",
    "entreno series": "series",
    "pista": "series",
    "repeticion": "series",
    "repeticiones": "series",
    "suave": "suave",
    "recuperacion": "suave",
    "recovery": "suave",
    "easy": "suave",
    "larga": "tirada_larga",
    "long": "tirada_larga",
    "long run": "tirada_larga",
    "tirada": "tirada_larga",
    "slow": "suave",
  };

  let nameType: TrainingType | null = null;
  for (const [keyword, type] of Object.entries(nameScore)) {
    if (lowerName.includes(keyword)) {
      nameType = type;
      break;
    }
  }

  if (workoutType === 3 || workoutType === 4) {
    return {
      type: "series",
      confidence: 0.9,
      reason: "Strava workout type indica series/intervals",
    };
  }

  if (nameType) {
    return {
      type: nameType,
      confidence: 0.85,
      reason: `Detectado por nombre: "${name}"`,
    };
  }

  if (distance >= 18) {
    return {
      type: "tirada_larga",
      confidence: 0.8,
      reason: `Distancia >= 18km (${distance.toFixed(1)}km)`,
    };
  }

  if (speedRatio < 0.72 && pace > 5.5) {
    return {
      type: "suave",
      confidence: 0.75,
      reason: `Ritmo suave (ratio velocidad ${speedRatio.toFixed(2)}, pace ${pace.toFixed(1)} min/km)`,
    };
  }

  if (speedRatio > 0.85 && pace < 5) {
    return {
      type: "series",
      confidence: 0.7,
      reason: `Alta intensidad detectada (ratio velocidad ${speedRatio.toFixed(2)})`,
    };
  }

  if (distance >= 10 && distance < 18) {
    return {
      type: "tirada_larga",
      confidence: 0.6,
      reason: `Distancia intermedia-larga (${distance.toFixed(1)}km)`,
    };
  }

  return {
    type: "carrera",
    confidence: 0.5,
    reason: `Clasificación por defecto (distance: ${distance.toFixed(1)}km, pace: ${pace.toFixed(1)} min/km)`,
  };
}

export const TRAINING_TYPE_LABELS: Record<TrainingType, string> = {
  suave: "Suave",
  series: "Series",
  tirada_larga: "Tirada Larga",
  carrera: "Carrera",
};

export const TRAINING_TYPE_COLORS: Record<TrainingType, string> = {
  suave: "#22c55e",
  series: "#ef4444",
  tirada_larga: "#f59e0b",
  carrera: "#3b82f6",
};
