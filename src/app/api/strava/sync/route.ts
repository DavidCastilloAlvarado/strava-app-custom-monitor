import { NextRequest, NextResponse } from "next/server";
import {
  exchangeCodeForToken,
  refreshToken as refreshStravaToken,
  getActivities,
  StravaActivity,
} from "@/lib/strava";
import { requireStravaConfig } from "@/lib/config";
import prisma from "@/lib/prisma";
import { classifyTraining } from "@/lib/activity-classifier";

export async function POST(request: NextRequest) {
  try {
    requireStravaConfig();

    const refreshTokenVal = request.cookies.get("strava_refresh_token")?.value;
    const expiresAt = parseInt(request.cookies.get("strava_token_expires_at")?.value || "0");
    let accessToken = request.cookies.get("strava_access_token")?.value;

    if (!accessToken || Date.now() / 1000 > expiresAt) {
      if (!refreshTokenVal) {
        return NextResponse.json(
          { needsAuth: true },
          { status: 401 }
        );
      }

      console.log("[Sync] Token expired, refreshing...");
      const newToken = await refreshStravaToken(refreshTokenVal);
      accessToken = newToken.access_token;
      const newExpiresAt = Math.floor(Date.now() / 1000) + (newToken.expires_in || 3600);

      console.log("[Sync] Token refreshed OK");
    } else {
      console.log("[Sync] Using cached token");
    }

    const allActivities = await fetchAllActivities(accessToken!);
    console.log(`[Sync] Fetched ${allActivities.length} total activities from Strava`);

    const runningActivities = allActivities.filter((a) =>
      ["Run", "Trail Run", "Mountain Run"].includes(a.type)
    );
    console.log(`[Sync] Running activities: ${runningActivities.length}`);

    const existingIds = await prisma.stravaActivity.findMany({
      select: { stravaId: true },
    });
    const existingIdSet = new Set(existingIds.map((e: { stravaId: bigint }) => Number(e.stravaId)));
    console.log(`[Sync] Existing in DB: ${existingIdSet.size}`);

    let created = 0;
    let updated = 0;

    for (const activity of runningActivities) {
      const isNew = !existingIdSet.has(activity.id);

      const training = classifyTraining(
        activity.name,
        activity.distance,
        activity.moving_time,
        activity.average_speed,
        activity.max_speed,
        activity.total_elevation_gain,
        activity.workout_type
      );

      const avgPace =
        activity.distance > 0 ? activity.moving_time / (activity.distance / 1000) : null;

      await prisma.stravaActivity.upsert({
        where: { stravaId: BigInt(activity.id) },
        create: {
          stravaId: BigInt(activity.id),
          name: activity.name,
          type: activity.type,
          subtype: activity.sport_type,
          distance: activity.distance / 1000,
          duration: activity.elapsed_time,
          movingTime: activity.moving_time,
          elapsed: activity.elapsed_time,
          totalElevation: activity.total_elevation_gain,
          averageSpeed: activity.average_speed,
          maxSpeed: activity.max_speed,
          averagePace: avgPace,
          maxHeartRate: activity.max_heartrate ?? null,
          averageHeartRate: activity.average_heartrate ?? null,
          calories: activity.calories ?? null,
          startDate: new Date(activity.start_date),
          startLatitude: activity.start_latlng?.[0] ?? null,
          startLongitude: activity.start_latlng?.[1] ?? null,
          timezone: activity.timezone,
          description: activity.description ?? null,
          athleteId: BigInt(activity.athlete.id),
          trainingType: training.type,
          createdAt: new Date(activity.start_date),
        },
        update: {
          name: activity.name,
          type: activity.type,
          subtype: activity.sport_type,
          distance: activity.distance / 1000,
          duration: activity.elapsed_time,
          movingTime: activity.moving_time,
          elapsed: activity.elapsed_time,
          totalElevation: activity.total_elevation_gain,
          averageSpeed: activity.average_speed,
          maxSpeed: activity.max_speed,
          averagePace: avgPace,
          maxHeartRate: activity.max_heartrate ?? null,
          averageHeartRate: activity.average_heartrate ?? null,
          calories: activity.calories ?? null,
          startDate: new Date(activity.start_date),
          timezone: activity.timezone,
          description: activity.description ?? null,
          trainingType: training.type,
          createdAt: new Date(activity.start_date),
        },
      });

      if (isNew) {
        created++;
      } else {
        updated++;
      }
    }

    console.log(`[Sync] DB: ${created} created, ${updated} updated`);

    const response = NextResponse.json({
      synced: true,
      created,
      updated,
    });

    if (accessToken) {
      const tokenExpiresAt = parseInt(request.cookies.get("strava_token_expires_at")?.value || "0");
      const newToken = Date.now() / 1000 > tokenExpiresAt;

      if (newToken || true) {
        const expiresAtTs = newToken
          ? Math.floor(Date.now() / 1000) + 3600
          : tokenExpiresAt;

        response.cookies.set("strava_access_token", accessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 3600,
          path: "/",
        });
        response.cookies.set("strava_token_expires_at", String(expiresAtTs), {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 365 * 24 * 3600,
          path: "/",
        });
      }
    }

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error("Strava sync error:", error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

async function fetchAllActivities(
  accessToken: string,
  page = 1,
  all: StravaActivity[] = []
): Promise<StravaActivity[]> {
  const activities = await getActivities(accessToken, page, 200);

  if (activities.length === 0) {
    console.log(`[Sync] Page ${page}: 0 activities, done`);
    return all;
  }

  const merged = [...all, ...activities];
  console.log(`[Sync] Page ${page}: got ${activities.length} activities (total: ${merged.length})`);

  if (activities.length < 200) return merged;

  return fetchAllActivities(accessToken, page + 1, merged);
}
