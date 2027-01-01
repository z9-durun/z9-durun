import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseAppLinks } from "./apps.ts";
import { parsePost, type Post } from "./post.ts";

const PROJECT_CATEGORY = "Side Project";
const MAX_PROJECTS = 6;
const MAX_POSTS = 3;

const [, , blogDirectory, readmePath = "README.md"] = process.argv;
if (!blogDirectory) throw new Error("블로그 폴더 경로가 필요하다.");

const postsDirectory = join(blogDirectory, "_posts");
const appLinks = parseAppLinks(await readFile(join(blogDirectory, "_data/apps.yml"), "utf8"));

const escape = (text: string): string => text.replace(/[[\]\\]/g, "\\$&");
const link = (text: string, url: string): string => `[${escape(text)}](${url})`;

// "붕어빵 한 봉지: 한마디 숨겨…"처럼 제목이 이름으로 시작하면 이름이 두 번 나오지 않게 뗀다.
// 이름의 괄호는 빼고 비교한다. 취향(醉香)의 글은 "취향 플레이리스트: …"다.
function withoutName(title: string, name: string): string {
  const [head, ...rest] = title.split(": ");
  const baseName = name.replace(/\s*\(.*\)$/, "");
  return rest.length > 0 && head!.startsWith(baseName) ? rest.join(": ") : title;
}

// 토스 미니앱처럼 따로 적어 둔 주소가 있으면 글의 첫 링크 대신 그리로 보낸다.
const projectLine = ({ slug, title, url, firstLink }: Post): string =>
  firstLink
    ? `- **${link(firstLink.name, appLinks.get(slug) ?? firstLink.url)}**: ${link(withoutName(title, firstLink.name), url)}`
    : `- ${link(title, url)}`;
const postLine = ({ title, url }: Post): string => `- ${link(title, url)}`;

function fill(readme: string, tag: string, lines: string[]): string {
  const start = `<!-- ${tag}:START -->`;
  const end = `<!-- ${tag}:END -->`;
  const from = readme.indexOf(start);
  const to = readme.indexOf(end);
  if (from === -1 || to < from) throw new Error(`README에 ${tag} 자리가 없다.`);
  return `${readme.slice(0, from + start.length)}\n${lines.join("\n")}\n${readme.slice(to)}`;
}

const files = (await readdir(postsDirectory)).filter((name) => name.endsWith(".md"));
const posts = (
  await Promise.all(
    files.map(async (name) => parsePost(name, await readFile(join(postsDirectory, name), "utf8"))),
  )
)
  .filter((post): post is Post => post !== null && post.publishedAt <= new Date())
  .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

const isProject = ({ categories }: Post): boolean => categories.includes(PROJECT_CATEGORY);
const projects = posts.filter(isProject).slice(0, MAX_PROJECTS);
const writings = posts.filter((post) => !isProject(post)).slice(0, MAX_POSTS);
// 글을 못 읽은 날에 빈 목록으로 덮어쓰지 않는다
if (projects.length === 0 || writings.length === 0) throw new Error("읽은 글이 없다.");

const readme = await readFile(readmePath, "utf8");
const updated = fill(
  fill(readme, "PROJECTS", projects.map(projectLine)),
  "POSTS",
  writings.map(postLine),
);
if (updated !== readme) await writeFile(readmePath, updated);
console.log(`만든 것 ${projects.length}개, 글 ${writings.length}개`);
