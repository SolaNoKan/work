import { getCollection } from "astro:content";
import { formatDate, getAllPosts, getPostExcerpt, getPostSlug } from "../lib/posts";

export async function GET() {
  const posts = await getAllPosts(false);
  const pages = await getCollection("pages");

  const items = [
    ...posts.map((post) => ({
      title: post.data.title,
      url: `/archives/${getPostSlug(post)}/`,
      date: formatDate(post.data.date),
      excerpt: getPostExcerpt(post),
      text: post.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600),
    })),
    ...pages.map((page) => ({
      title: page.data.title,
      url: `/${page.slug}/`,
      date: formatDate(page.data.date),
      excerpt: page.data.excerpt || "",
      text: page.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600),
    })),
  ];

  return new Response(JSON.stringify(items), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
