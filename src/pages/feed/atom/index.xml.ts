import { getAllPosts, getPostExcerpt, getPostSlug } from "../../../lib/posts";
import { SITE } from "../../../site";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const posts = await getAllPosts(false);
  const updated = posts[0]?.data.date.toISOString() ?? new Date().toISOString();

  const entries = posts
    .map((post) => {
      const url = `${SITE.url}/archives/${getPostSlug(post)}/`;
      const pub = post.data.date.toISOString();
      const upd = (post.data.updated ?? post.data.date).toISOString();
      return `  <entry>
    <title>${escapeXml(post.data.title)}</title>
    <link href="${url}" />
    <id>${url}</id>
    <published>${pub}</published>
    <updated>${upd}</updated>
    <summary>${escapeXml(getPostExcerpt(post))}</summary>
  </entry>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(SITE.title)}</title>
  <subtitle>${escapeXml(SITE.subtitle)}</subtitle>
  <link href="${SITE.url}/feed/atom/index.xml" rel="self" />
  <link href="${SITE.url}/" />
  <id>${SITE.url}/</id>
  <updated>${updated}</updated>
  <author>
    <name>${escapeXml(SITE.author)}</name>
    <email>${escapeXml(SITE.email)}</email>
  </author>
${entries}
</feed>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
  });
}
