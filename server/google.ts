/**
 * Google API access for the Cursor-hosted functions.
 *
 * Plain access tokens (GOOGLE_DRIVE_ACCESS_TOKEN / GOOGLE_GMAIL_ACCESS_TOKEN) expire after
 * about an hour, which silently broke Drive sync, the resume inbox and newsletter prefs.
 * Preferred setup: GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + GOOGLE_REFRESH_TOKEN (scopes
 * drive + gmail.readonly). A fresh access token is minted and cached until shortly before
 * it expires. The old static-token variables still work as a fallback.
 */

type Cached = { token: string; expiresAt: number };
let cached: Cached | null = null;
let inflight: Promise<string | null> | null = null;

function hasRefreshConfig(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN,
  );
}

async function refreshAccessToken(): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN || "",
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  cached = {
    token: data.access_token,
    // Refresh a minute early so a request never starts with a token about to lapse.
    expiresAt: Date.now() + Math.max(60, (data.expires_in || 3600) - 60) * 1000,
  };
  return cached.token;
}

/** Access token for Drive or Gmail calls, or undefined when Google is not configured. */
export async function googleAccessToken(kind: "drive" | "gmail"): Promise<string | undefined> {
  if (hasRefreshConfig()) {
    if (cached && cached.expiresAt > Date.now()) return cached.token;
    inflight ??= refreshAccessToken().finally(() => {
      inflight = null;
    });
    const token = await inflight;
    if (token) return token;
  }
  return kind === "gmail"
    ? process.env.GOOGLE_GMAIL_ACCESS_TOKEN || process.env.GOOGLE_DRIVE_ACCESS_TOKEN
    : process.env.GOOGLE_DRIVE_ACCESS_TOKEN || process.env.GOOGLE_GMAIL_ACCESS_TOKEN;
}

/** Drive/Gmail fetch with a timeout so one slow Google call cannot hang a function. */
export function googleFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: { ...(init?.headers || {}), authorization: `Bearer ${token}` },
    signal: init?.signal ?? AbortSignal.timeout(25_000),
  });
}

/** Base64 of a byte array without building a giant intermediate string one char at a time. */
export function bytesToBase64(buf: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) {
    binary += String.fromCharCode(...buf.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
