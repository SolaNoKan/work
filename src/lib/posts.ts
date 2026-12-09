import { getCollection, type CollectionEntry } from "astro:content";

export type PostEntry = CollectionEntry<"posts">;

export function getPostSlug(post: PostEntry): string {
  return post.slug;
}

export async function getAllPosts(includeHidden = false): Promise<PostEntry[]> {
  const posts = await getCollection("posts");
  return posts
    .filter((p) => includeHidden || !p.data.hidden)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function slugifyTaxonomy(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, "-");
}

export function getPostExcerpt(post: PostEntry): string {
  if (post.data.excerpt) return post.data.excerpt;
  const plain = post.body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.slice(0, 120) + (plain.length > 120 ? "…" : "");
}
