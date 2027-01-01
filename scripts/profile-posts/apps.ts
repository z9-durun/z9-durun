/**
 * 블로그 _data/apps.yml에서 앱마다 적어 둔 link만 읽는다. 키는 글 주소의 마지막 부분이다.
 * 블로그 첫 화면 앱 카드와 같은 파일을 봐서, 주소는 그 파일 한 곳만 고치면 된다.
 */
export function parseAppLinks(source: string): Map<string, string> {
  const links = new Map<string, string>();
  let slug = "";
  for (const line of source.split(/\r?\n/)) {
    slug = line.match(/^([\w-]+):/)?.[1] ?? slug;
    const link = line.match(/^\s+link:\s*["']?(https:\/\/[^\s"']+)/)?.[1];
    if (link) links.set(slug, link);
  }
  return links;
}
