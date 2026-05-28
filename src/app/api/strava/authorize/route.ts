import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getAuthorizationUrl } from "@/lib/strava";
import { requireStravaConfig } from "@/lib/config";

export async function GET(request: NextRequest) {
  try {
    requireStravaConfig();

    const state = crypto.randomBytes(16).toString("hex");
    const stravaUrl = await getAuthorizationUrl(state);

    const response = NextResponse.redirect(new URL(stravaUrl));
    response.cookies.set("strava_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
