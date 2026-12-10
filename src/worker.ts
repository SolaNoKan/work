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

export default {
  fetch(request: Request): Response {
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
    return new Response("Not Found", { status: 404 });
  },
};
