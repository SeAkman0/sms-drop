// Stateless, zero-log push relay.
// KURAL: Bu dosyada hiçbir console.* çağrısı olmamalı; istek gövdesi, token
// veya hata nesneleri hiçbir yere yazılmaz.

export interface Env {
  EXPO_ACCESS_TOKEN?: string;
  /** İstemci IP'si (IPv6'da /64) başına sınır; limitler wrangler.jsonc'de. */
  IP_LIMITER: RateLimit;
  /** Push token başına sınır: çok sayıda IP'den tek bir alıcıya bildirim yağdırılamaz. */
  TOKEN_LIMITER: RateLimit;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_BODY_BYTES = 4096;
const TOKEN_RE = /^ExponentPushToken\[[^\]]+\]$/;
// wrangler.jsonc'deki en uzun "period" ile aynı.
const RETRY_AFTER_SECONDS = 60;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function rateLimited(): Response {
  return json({ error: "rate_limited" }, 429, { "Retry-After": String(RETRY_AFTER_SECONDS) });
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

/**
 * IPv4 olduğu gibi; IPv6'nın ilk 64 biti. Tek bir cihaz/ev genelde koca bir /64 bloğu
 * kullanır, adres adres sayılırsa sınır kolayca aşılır.
 */
function clientPrefix(ip: string): string {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1); // ::ffff:1.2.3.4

  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups =
    tail === undefined
      ? left
      : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups
    .slice(0, 4)
    .map((g) => parseInt(g || "0", 16).toString(16))
    .join(":")}::/64`;
}

/**
 * Rate limiter'a ham IP / token yerine özeti verilir; sayaçlar Cloudflare'in belleğinde
 * kısa süre yaşar ama yine de tanımlayıcı veri tutulmaz.
 */
async function limiterKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest, 0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Sınır aşıldıysa false. Rate limiter kendisi hata verirse istek geçirilir: koruma,
 * mesaj iletiminin önüne geçmemeli.
 */
async function withinLimit(limiter: RateLimit, value: string): Promise<boolean> {
  try {
    const { success } = await limiter.limit({ key: await limiterKey(value) });
    return success;
  } catch {
    return true;
  }
}

async function handleRelay(request: Request, env: Env): Promise<Response> {
  // Gövde okunmadan önce: sınırı aşan istemci için hiç iş yapılmaz.
  const ip = clientPrefix(request.headers.get("CF-Connecting-IP") ?? "unknown");
  if (!(await withinLimit(env.IP_LIMITER, ip))) {
    return rateLimited();
  }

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

  const { expoPushToken, encryptedPayload, iv, dataOnly } = parsed as Record<string, unknown>;

  if (typeof expoPushToken !== "string" || !TOKEN_RE.test(expoPushToken)) {
    return json({ error: "invalid_token" }, 400);
  }
  if (!isNonEmptyString(encryptedPayload) || !isNonEmptyString(iv)) {
    return json({ error: "invalid_payload" }, 400);
  }
  if (dataOnly !== undefined && typeof dataOnly !== "boolean") {
    return json({ error: "invalid_payload" }, 400);
  }

  if (!(await withinLimit(env.TOKEN_LIMITER, expoPushToken))) {
    return rateLimited();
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
      body: JSON.stringify(
        dataOnly
          ? {
              // Alıcı Android: başlıksız push FCM'de data mesajı olarak gider; uygulama kapalıyken
              // de alıcıdaki servis çalışır, şifreyi çözüp bildirimi kendisi gösterir.
              to: expoPushToken,
              priority: "high",
              data: { encryptedPayload, iv },
            }
          : {
              to: expoPushToken,
              sound: "default",
              priority: "high",
              // iOS Notification Service Extension şifreyi cihazda çözüp başlık/metni değiştirir;
              // bu metinler yalnızca çözme başarısız olursa görünür.
              mutableContent: true,
              title: "Yeni SMS",
              body: "Görüntülemek için dokun",
              data: { encryptedPayload, iv },
            }
      ),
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
