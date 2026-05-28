const STRAVA_BASE_URL = "https://www.strava.com";
const STRAVA_API_URL = "https://www.strava.com/api/v3";

export interface StravaToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  athlete?: StravaAthlete;
}

export interface StravaAthlete {
  id: number;
  username: string;
  resourceState: number;
  firstname: string;
  lastname: string;
  bio: string;
  city: string;
  state: string;
  country: string;
  sex: string;
  createdAt: string;
  updatedAt: string;
  profile: string;
  profileMedium: string;
  profileLarge: string;
  friend: string | null;
  follower: string | null;
  approvedForChallenge: boolean;
  email: string;
  agreeGlz: boolean;
  subscriptionPermissions: string[];
}

export interface StravaActivity {
  id: number;
  athlete: { id: number };
  name: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  total_elevation_gain: number;
  type: string;
  sport_type: string;
  workout_type?: number;
  start_date: string;
  start_date_local: string;
  timezone: string;
  average_speed: number;
  max_speed: number;
  average_heartrate?: number;
  max_heartrate?: number;
  calories?: number;
  description?: string;
  trainer: boolean;
  commute: boolean;
  utc_offset: number;
  location_city?: string;
  location_state?: string;
  location_country?: string;
  start_latlng?: [number, number];
  end_latlng?: [number, number];
}

export async function getAuthorizationUrl(state: string): Promise<string> {
  const params = new URLSearchParams({
    client_id: String(process.env.STRAVA_CLIENT_ID),
    response_type: "code",
    redirect_uri: process.env.STRAVA_REDIRECT_URI!,
    approval_prompt: "force",
    scope: "read_all,profile:read_all,activity:read_all",
    state,
  });

  return `${STRAVA_BASE_URL}/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(
  code: string
): Promise<StravaToken> {
  const body = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID!,
    client_secret: process.env.STRAVA_CLIENT_SECRET!,
    code,
    grant_type: "authorization_code",
  }).toString();

  const res = await stravaFetch(`${STRAVA_BASE_URL}/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Strava token exchange failed: ${error}`);
  }

  return res.json() as Promise<StravaToken>;
}

export async function refreshToken(refreshTokenValue: string): Promise<StravaToken> {
  const body = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID!,
    client_secret: process.env.STRAVA_CLIENT_SECRET!,
    refresh_token: refreshTokenValue,
    grant_type: "refresh_token",
  }).toString();

  const res = await stravaFetch(`${STRAVA_BASE_URL}/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Strava token refresh failed: ${error}`);
  }

  return res.json() as Promise<StravaToken>;
}

async function stravaFetch(
  url: string,
  options: RequestInit,
  retries = 0
): Promise<Response> {
  const maxRetries = 3;
  const parsed = new URL(url);
  const path = parsed.pathname + parsed.search;
  console.log(`[Strava API ${retries > 0 ? `retry ${retries}` : "req"}] ${path}`);

  const res = await fetch(url, options);

  if (res.status === 429 && retries < maxRetries) {
    const retryAfter = res.headers.get("Retry-After");
    const xRateLimit = res.headers.get("X-RateLimit-Remaining");
    const wait = retryAfter ? parseInt(retryAfter, 10) * 1000 : 15000;
    console.log(`[Strava API] 429 on ${path} | Retry-After: ${retryAfter ?? "N/A"} | Remaining: ${xRateLimit ?? "N/A"} | waiting ${wait}ms (attempt ${retries + 1}/${maxRetries})`);
    await new Promise((resolve) => setTimeout(resolve, wait));

    return stravaFetch(url, options, retries + 1);
  }

  console.log(`[Strava API] ${path} -> ${res.status}`);
  return res;
}

export async function getActivities(
  accessToken: string,
  page: number = 1,
  perPage: number = 200
): Promise<StravaActivity[]> {
  const threeYearsAgo = Math.floor((Date.now() / 1000) - (3 * 365.25 * 24 * 3600));

  const params = new URLSearchParams({
    per_page: String(perPage),
    page: String(page),
    after: String(threeYearsAgo),
  });

  const res = await stravaFetch(
    `${STRAVA_API_URL}/athlete/activities?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Failed to fetch activities: ${error}`);
  }

  return res.json() as Promise<StravaActivity[]>;
}

export async function getAthlete(
  accessToken: string
): Promise<StravaAthlete> {
  const res = await fetch(`${STRAVA_API_URL}/athlete`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Failed to fetch athlete: ${error}`);
  }

  return res.json() as Promise<StravaAthlete>;
}

export function isRunningActivity(type: string): boolean {
  return ["Run", "Trail Run", "Mountain Run"].includes(type);
}

export function paceFromSpeed(speed: number): number {
  if (speed <= 0) return 0;
  const secPerKm = 1000 / speed;
  return secPerKm / 60;
}

export function formatPace(paceSeconds: number): string {
  if (paceSeconds <= 0) return "--";
  const minutes = Math.floor(paceSeconds / 60);
  const seconds = Math.round(paceSeconds % 60);
  return `${minutes}'${seconds}"`;
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}min ${secs}s`;
  }
  return `${minutes}min ${secs}s`;
}
