export interface Post {
  slug: string;
  title: string;
  url: string;
  publishedAt: Date;
  categories: string[];
  /** 본문에서 처음 나오는 바깥 링크. 만든 것을 소개하는 글에서는 만든 것의 이름과 주소다. */
  firstLink: { name: string; url: string } | null;
}

const BLOG = "https://durun.dev";

const field = (frontMatter: string, key: string): string | undefined =>
  frontMatter
    .match(new RegExp(`^${key}:[ \\t]*(.+)$`, "m"))?.[1]
    ?.trim()
    .replace(/^(["'])(.*)\1$/, "$2");

const list = (frontMatter: string, key: string): string[] =>
  (frontMatter.match(new RegExp(`^${key}:[ \\t]*\\n((?:[ \\t]+-.*\\n?)+)`, "m"))?.[1] ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*-\s*/, "").replace(/^(["'])(.*)\1$/, "$2").trim())
    .filter(Boolean);

// "2026-12-28", "2026-12-28 17:12:00 +0900". 시간대가 없으면 블로그 설정대로 한국 시간이다.
function parseDate(value: string): Date {
  const [, day, time = "00:00:00", hours = "+09", minutes = "00"] =
    value.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}:\d{2}))?(?:\s*([+-]\d{2}):?(\d{2}))?/) ?? [];
  return new Date(`${day}T${time}${hours}:${minutes}`);
}

export function parsePost(fileName: string, source: string): Post | null {
  const [, slug] = fileName.match(/^\d{4}-\d{2}-\d{2}-(.+)\.md$/) ?? [];
  const [, frontMatter, body] =
    source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?\n)---\n([\s\S]*)$/) ?? [];
  if (!slug || !frontMatter || body === undefined) return null;
  if (field(frontMatter, "published") === "false") return null;

  const title = field(frontMatter, "title");
  const publishedAt = parseDate(field(frontMatter, "date") ?? fileName.slice(0, 10));
  if (!title || Number.isNaN(publishedAt.getTime())) return null;

  const link = body.match(/(?<!!)\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/);
  return {
    slug,
    title,
    url: `${BLOG}/posts/${slug}/`,
    publishedAt,
    categories: list(frontMatter, "categories"),
    firstLink: link ? { name: link[1]!, url: link[2]! } : null,
  };
}
