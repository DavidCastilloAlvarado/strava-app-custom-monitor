import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForToken, getActivities, StravaActivity } from "@/lib/strava";
import { requireStravaConfig } from "@/lib/config";
import prisma from "@/lib/prisma";
import { classifyTraining } from "@/lib/activity-classifier";

export async function GET(request: NextRequest) {
  try {
    requireStravaConfig();

    const { searchParams: params } = new URL(request.url);
    const code = params.get("code");
    const state = params.get("state");
    const error = params.get("error");

    if (error) {
      const errorDesc = params.get("error_description") || "Error desconocido";
      return NextResponse.redirect(
        new URL(`/?strava_error=${encodeURIComponent(errorDesc)}`, request.url)
      );
    }

    if (!code || !state) {
      return NextResponse.redirect(new URL("/?strava_error=Code+no+proporcionado", request.url));
    }

    const cookieState = request.cookies.get("strava_state")?.value;
    if (state !== cookieState) {
      return NextResponse.redirect(new URL("/?strava_error=Estado+inválido", request.url));
    }

    const tokenData = await exchangeCodeForToken(code);
    const accessToken = tokenData.access_token;
    const refreshToken = tokenData.refresh_token;
    const expiresAt = Math.floor(Date.now() / 1000) + (tokenData.expires_in || 3600);

    console.log("[Sync] Exchanging token... OK");

    const allActivities = await fetchAllActivities(accessToken);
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

    const resultParams = new URLSearchParams({
      synced: "true",
      created: String(created),
      updated: String(updated),
    });
    const resultUrl = new URL(`/?${resultParams.toString()}`, request.url);

    const response = NextResponse.redirect(resultUrl);
    response.cookies.set("strava_refresh_token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 365 * 24 * 3600,
      path: "/",
    });
    response.cookies.set("strava_access_token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 3600,
      path: "/",
    });
    response.cookies.set("strava_token_expires_at", String(expiresAt), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 365 * 24 * 3600,
      path: "/",
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error("Strava callback error:", error);
    return NextResponse.redirect(
      new URL(`/?strava_error=${encodeURIComponent(message)}`, request.url)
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
