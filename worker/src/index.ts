// Stateless, zero-log push relay.
// KURAL: Bu dosyada hiçbir console.* çağrısı olmamalı; istek gövdesi, token
// veya hata nesneleri hiçbir yere yazılmaz.

export interface Env {
  EXPO_ACCESS_TOKEN?: string;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_BODY_BYTES = 4096;
const TOKEN_RE = /^ExponentPushToken\[[^\]]+\]$/;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

async function handleRelay(request: Request, env: Env): Promise<Response> {
  const declaredLength = Number(request.headers.get("Content-Length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: "payload_too_large" }, 413);
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json({ error: "payload_too_large" }, 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return json({ error: "invalid_json" }, 400);
  }

  const { expoPushToken, encryptedPayload, iv } = parsed as Record<string, unknown>;

  if (typeof expoPushToken !== "string" || !TOKEN_RE.test(expoPushToken)) {
    return json({ error: "invalid_token" }, 400);
  }
  if (!isNonEmptyString(encryptedPayload) || !isNonEmptyString(iv)) {
    return json({ error: "invalid_payload" }, 400);
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "Content-Type": "application/json",
  };
  if (env.EXPO_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${env.EXPO_ACCESS_TOKEN}`;
  }

  let upstream: Response;
  try {
    upstream = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: expoPushToken,
        sound: "default",
        priority: "high",
        // iOS Notification Service Extension şifreyi cihazda çözüp başlık/metni değiştirir;
        // bu metinler yalnızca çözme başarısız olursa görünür.
        mutableContent: true,
        title: "Yeni SMS",
        body: "Görüntülemek için dokun",
        data: { encryptedPayload, iv },
      }),
    });
  } catch {
    return json({ error: "upstream_error" }, 502);
  }

  if (!upstream.ok) {
    return json({ error: "upstream_error" }, 502);
  }

  let ticket: { status?: string; id?: string; details?: { error?: string } } | undefined;
  try {
    const result = (await upstream.json()) as { data?: unknown };
    ticket = (Array.isArray(result.data) ? result.data[0] : result.data) as typeof ticket;
  } catch {
    return json({ error: "upstream_error" }, 502);
  }

  if (ticket?.status !== "ok") {
    // Expo'nun `message` alanı token'ı içerir; yalnızca hata kodu döndürülür.
    return json({ error: ticket?.details?.error ?? "push_failed" }, 502);
  }

  return json({ ok: true, ticketId: ticket.id });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const { pathname } = new URL(request.url);

    if (pathname === "/health") {
      return request.method === "GET"
        ? json({ status: "ok" })
        : json({ error: "method_not_allowed" }, 405);
    }

    if (pathname === "/relay") {
      if (request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405);
      }
      try {
        return await handleRelay(request, env);
      } catch {
        return json({ error: "internal_error" }, 500);
      }
    }

    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;
