import { getAllPosts, getPostSlug, slugifyTaxonomy } from "../lib/posts";
import { SITE } from "../site";

export async function GET() {
  const posts = await getAllPosts(false);
  const urls = new Set<string>([
    `${SITE.url}/`,
    `${SITE.url}/archives/`,
    `${SITE.url}/about/`,
    `${SITE.url}/history/`,
  ]);

  const totalPages = Math.max(1, Math.ceil(posts.length / SITE.pageSize));
  for (let i = 2; i <= totalPages; i++) {
    urls.add(`${SITE.url}/page/${i}/`);
  }

  for (const post of posts) {
    urls.add(`${SITE.url}/archives/${getPostSlug(post)}/`);
    for (const c of post.data.categories) {
      urls.add(`${SITE.url}/category/${slugifyTaxonomy(c)}/`);
    }
    for (const t of post.data.tags) {
      urls.add(`${SITE.url}/tag/${slugifyTaxonomy(t)}/`);
    }
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...urls]
  .map((u) => `  <url><loc>${u}</loc></url>`)
  .join("\n")}
</urlset>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
