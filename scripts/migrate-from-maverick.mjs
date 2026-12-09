import fs from "node:fs";
import path from "node:path";

const SOURCE_DIR = "d:\\GC\\Daily\\.tmp-souletter-work\\src";
const OUT_POSTS_DIR = "d:\\GC\\Daily\\work-blog\\src\\content\\posts";
const OUT_PAGES_DIR = "d:\\GC\\Daily\\work-blog\\src\\content\\pages";

fs.mkdirSync(OUT_POSTS_DIR, { recursive: true });
fs.mkdirSync(OUT_PAGES_DIR, { recursive: true });

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: raw };
  }
  const yamlText = match[1];
  const body = match[2];
  const data = {};
  const lines = yamlText.split(/\r?\n/);
  let currentListKey = null;

  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentListKey) {
      data[currentListKey].push(stripQuotes(listMatch[1].trim()));
      continue;
    }
    const kvMatch = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1];
      const val = kvMatch[2].trim();
      if (val === "") {
        data[key] = [];
        currentListKey = key;
      } else {
        data[key] = stripQuotes(val);
        currentListKey = null;
      }
    }
  }
  return { data, body };
}

function stripQuotes(s) {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function normalizeDate(val) {
  if (!val) return undefined;
  const s = String(val).trim().replace(/\//g, "-");
  // Handle YYYY-MM-DD HH:MM or YYYY-MM-DD HH:MM:SS -> ISO-like with +08:00
  const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?/);
  if (!m) return s;
  const datePart = m[1];
  const timePart = m[2] || "00:00";
  const secPart = m[3] || "00";
  return `${datePart}T${timePart}:${secPart}+08:00`;
}

function normalizeCategory(cat) {
  const c = String(cat).trim();
  if (!c) return null;
  const map = {
    photograph: "Photograph",
    movie: "Movie",
    music: "Music",
    theory: "Theory",
    impressions: "Impressions",
    literature: "Literature",
    maverick: "Maverick",
    dev: "Dev",
    design: "Design",
    typography: "Typography",
  };
  return map[c.toLowerCase()] || c;
}

function dedupeCategories(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const norm = normalizeCategory(item);
    if (norm && !seen.has(norm.toLowerCase())) {
      seen.add(norm.toLowerCase());
      out.push(norm);
    }
  }
  return out;
}

async function headOk(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, { method: "HEAD", redirect: "follow", signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function yamlStr(val) {
  const s = String(val);
  return JSON.stringify(s);
}

function buildFrontmatter(obj) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) {
        lines.push(`${k}: []`);
      } else {
        lines.push(`${k}:`);
        for (const item of v) {
          lines.push(`  - ${yamlStr(item)}`);
        }
      }
    } else if (typeof v === "boolean") {
      lines.push(`${k}: ${v}`);
    } else {
      lines.push(`${k}: ${yamlStr(v)}`);
    }
  }
  lines.push("---");
  return lines.join("\n");
}

async function main() {
  const files = fs.readdirSync(SOURCE_DIR).filter((f) => f.endsWith(".md"));
  const parsed = files.map((file) => {
    const raw = fs.readFileSync(path.join(SOURCE_DIR, file), "utf8");
    return { file, ...parseFrontmatter(raw) };
  });

  // Collect all unique a2.mikusa.cn paths and external banner URLs
  const mikusaPaths = new Set();
  const mikusaRe = /https?:\/\/a2\.mikusa\.cn\/([^\s)"'<>#]+)(?:#[^\s)"'<>]*)?/g;
  const externalBanners = new Set();

  for (const item of parsed) {
    const combined = `${item.data.banner || ""}\n${item.body}`;
    for (const m of combined.matchAll(mikusaRe)) {
      mikusaPaths.add(m[1]);
    }
    if (item.data.banner && !String(item.data.banner).includes("a2.mikusa.cn")) {
      externalBanners.add(String(item.data.banner));
    }
  }

  // Test all a2.mikusa.cn paths against souletter.com/usr/uploads/
  const rescuedMap = new Map();
  const stillMissing = [];
  for (const p of [...mikusaPaths].sort()) {
    const candidate = `https://souletter.com/usr/uploads/${p}`;
    const ok = await headOk(candidate);
    if (ok) {
      rescuedMap.set(p, candidate);
    } else {
      stillMissing.push({ original: `https://a2.mikusa.cn/${p}`, candidate });
    }
  }

  // Test external banners
  const bannerOkMap = new Map();
  for (const b of externalBanners) {
    bannerOkMap.set(b, await headOk(b));
  }

  console.log(`Total unique a2.mikusa.cn URLs: ${mikusaPaths.size}`);
  console.log(`Rescued via souletter.com/usr/uploads: ${rescuedMap.size}`);
  console.log(`Still missing: ${stillMissing.length}`);
  if (stillMissing.length > 0) {
    console.log("Missing list:", stillMissing);
  }
  for (const [b, ok] of bannerOkMap.entries()) {
    console.log(`External banner check: ${b} -> ${ok ? "OK" : "DEAD (omitted)"}`);
  }

  let postCount = 0;
  let pageCount = 0;

  for (const item of parsed) {
    const d = item.data;
    const layout = String(d.layout || "post").trim().toLowerCase();
    const slug = String(d.slug || path.basename(item.file, ".md")).trim();
    const isHidden = String(d.status || "publish").trim().toLowerCase() === "hidden";

    // Rewrite body
    let body = item.body.replace(/\r\n/g, "\n");

    // 1. Rewrite rescued a2.mikusa.cn URLs (stripping #vwid=...&vhei=...)
    body = body.replace(/https?:\/\/a2\.mikusa\.cn\/([^\s)"'<>#]+)(?:#[^\s)"'<>]*)?/g, (full, p) => {
      return rescuedMap.get(p) || full;
    });

    // 2. Rewrite ./images/ -> /images/
    body = body.replace(/(\]\(|:\s*)\.\/images\//g, "$1/images/");

    // 3. Upgrade protocol-relative Bilibili player URLs & wrap in responsive video-embed
    body = body.replace(/src=(["'])\/\/player\.bilibili\.com\//g, "src=$1https://player.bilibili.com/");
    body = body.replace(/<iframe\b([^>]*player\.bilibili\.com[^>]*)>\s*<\/iframe>/gi, (_m, attrs) => {
      const cleanAttrs = attrs
        .replace(/\s+border=["'][^"']*["']/gi, "")
        .replace(/\s+frameborder=["'][^"']*["']/gi, "")
        .replace(/\s+framespacing=["'][^"']*["']/gi, "")
        .replace(/\s+width=["'][^"']*["']/gi, "")
        .trim();
      return `<div class="video-embed"><iframe ${cleanAttrs} loading="lazy" allowfullscreen></iframe></div>`;
    });

    // 4. Convert Maverick [notice] and [photos] shortcodes
    body = body.replace(/\[notice\]/g, '<div class="notice">\n');
    body = body.replace(/\[\/notice\]/g, "\n</div>");
    body = body.replace(/\[photos\]/g, '<div class="photo-grid">\n');
    body = body.replace(/\[\/photos\]/g, "\n</div>");

    // Clean up banner
    let banner = d.banner ? String(d.banner).trim() : undefined;
    if (banner) {
      const m = banner.match(/^https?:\/\/a2\.mikusa\.cn\/([^\s#]+)(?:#.*)?$/);
      if (m) {
        banner = rescuedMap.get(m[1]) || undefined;
      } else if (bannerOkMap.has(banner) && !bannerOkMap.get(banner)) {
        banner = undefined;
      }
    }

    const fmObj = {
      title: String(d.title || slug),
      slug,
      date: normalizeDate(d.date),
      ...(d.updated ? { updated: normalizeDate(d.updated) } : {}),
      author: String(d.author || "娲"),
      ...(d.excerpt ? { excerpt: String(d.excerpt) } : {}),
      ...(layout === "post"
        ? {
            categories: dedupeCategories(d.categories),
            tags: dedupeCategories(d.tags),
            ...(isHidden ? { hidden: true } : {}),
          }
        : {}),
      ...(banner ? { banner } : {}),
    };

    const output = `${buildFrontmatter(fmObj)}\n\n${body.trimStart()}`;
    const outPath =
      layout === "page"
        ? path.join(OUT_PAGES_DIR, `${slug}.md`)
        : path.join(OUT_POSTS_DIR, `${slug}.md`);

    fs.writeFileSync(outPath, output.endsWith("\n") ? output : output + "\n", "utf8");
    if (layout === "page") pageCount++;
    else postCount++;
  }

  console.log(`Migrated ${postCount} posts and ${pageCount} pages.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
