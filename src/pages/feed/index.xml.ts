import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getAllPosts, getPostExcerpt, getPostSlug } from "../../lib/posts";
import { SITE } from "../../site";

export async function GET(context: APIContext) {
  const posts = await getAllPosts(false);
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: getPostExcerpt(post),
      link: `/archives/${getPostSlug(post)}/`,
    })),
    customData: `<language>zh-cn</language>`,
  });
}
