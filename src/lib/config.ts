import "dotenv/config";

export function requireStravaConfig() {
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  const redirectUri = process.env.STRAVA_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Strava OAuth no configurado. Añade STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET y STRAVA_REDIRECT_URI en .env"
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function requireStravaToken(accessToken: string | undefined | null) {
  if (!accessToken) {
    throw new Error("No hay token de acceso. Conecta con Strava primero.");
  }
  return accessToken;
}
