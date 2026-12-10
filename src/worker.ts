interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const CHINESE_REGIONS = new Set(["CN", "HK", "MO", "TW"]);

function parseCookies(cookieHeader: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

function getPrimaryAcceptLang(header: string | null): string | null {
  if (!header) return null;
  let bestTag: string | null = null;
  let bestQ = -1;
  for (const item of header.split(",")) {
    const [rawTag, ...params] = item.trim().split(";");
    const tag = (rawTag || "").trim().toLowerCase();
    if (!tag || tag === "*") continue;
    let q = 1;
    for (const p of params) {
      const m = p.trim().match(/^q=([0-9.]+)$/i);
      if (m) q = parseFloat(m[1]);
    }
    if (q > bestQ) {
      bestQ = q;
      bestTag = tag;
    }
  }
  return bestTag;
}

function resolveLang(request: Request) {
  const cookies = parseCookies(request.headers.get("Cookie") || "");
  if (cookies.souletter_lang === "en" || cookies.souletter_lang === "zh") {
    return { lang: cookies.souletter_lang, explicit: true, country: "" };
  }
  const cf = (request as Request & { cf?: { country?: string } }).cf;
  const country = String(cf?.country || "").toUpperCase();
  const isChineseRegion = country ? CHINESE_REGIONS.has(country) : null;
  const primaryLang = getPrimaryAcceptLang(request.headers.get("Accept-Language"));
  const isBrowserZh = primaryLang ? primaryLang.startsWith("zh") : null;

  let lang: "zh" | "en" = "en";
  if (isChineseRegion === false) {
    lang = "en";
  } else if (isBrowserZh === false) {
    lang = "en";
  } else if (isChineseRegion === true || isBrowserZh === true) {
    lang = "zh";
  }
  return { lang, explicit: false, country };
}

function inferContentType(pathname: string, status: number): string | null {
  if (status === 404) return "text/html; charset=utf-8";
  const lower = pathname.toLowerCase();
  if (lower.endsWith(".css")) return "text/css; charset=utf-8";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript; charset=utf-8";
  if (lower.endsWith(".json")) return "application/json; charset=utf-8";
  if (lower.endsWith(".xml")) return "application/xml; charset=utf-8";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (lower.endsWith(".html") || lower.endsWith("/")) return "text/html; charset=utf-8";
  const lastSeg = lower.split("/").pop() || "";
  if (!lastSeg.includes(".")) return "text/html; charset=utf-8";
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/locale") {
      const info = resolveLang(request);
      return Response.json(info, {
        headers: {
          "Cache-Control": "no-store",
          Vary: "Accept-Language, Cookie",
        },
      });
    }

    const inm = request.headers.get("if-none-match") || "";
    let assetReq = request;
    if (inm && !inm.includes("mimev2-")) {
      const reqHeaders = new Headers(request.headers);
      reqHeaders.delete("if-none-match");
      reqHeaders.delete("if-modified-since");
      assetReq = new Request(request, { headers: reqHeaders });
    }

    const res = await env.ASSETS.fetch(assetReq);
    if (
      res.status === 301 ||
      res.status === 302 ||
      res.status === 303 ||
      res.status === 307 ||
      res.status === 308
    ) {
      return res;
    }

    const headers = new Headers(res.headers);
    const etag = headers.get("etag");
    if (etag && !etag.includes("mimev2-")) {
      headers.set("ETag", etag.replace(/^((?:W\/)?")/, "$1mimev2-"));
    }
    const ct = (headers.get("content-type") || "").toLowerCase();
    if (!ct || ct.startsWith("application/octet-stream")) {
      const fixed = inferContentType(url.pathname, res.status);
      if (fixed) headers.set("Content-Type", fixed);
    }

    if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
    if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    if (!headers.has("Permissions-Policy")) {
      headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    }
    if (url.pathname.startsWith("/_astro/")) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
    }

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
  },
};
