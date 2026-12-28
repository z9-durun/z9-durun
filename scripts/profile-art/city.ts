import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { generateCity } from "../../.tools/gitcity/src/city/cityGenerator.ts";
import { fetchActivity } from "../../.tools/gitcity/src/github/activity.ts";
import { GitHubApiError, GitHubClient } from "../../.tools/gitcity/src/github/client.ts";
import { renderPixels } from "../../.tools/gitcity/src/render/canvasRenderer.ts";
import { encodeGif } from "./gif.ts";

const OPTIONS = { width: 480, height: 270, frames: 24, fps: 12, days: 365, scale: 2 };

// 포크한 레포까지 넣으면 도시 대부분이 폐허가 된다. 직접 만든 레포만 건물로 세운다.
class OwnRepositoriesClient extends GitHubClient {
  override async get<T>(path: string): Promise<T> {
    const result = await super.get<T>(path).catch((error: unknown) => {
      // 커밋이 하나도 없는 레포는 커밋 목록 대신 409를 준다
      const isEmptyRepository =
        error instanceof GitHubApiError && error.status === 409 && path.includes("/commits?");
      if (isEmptyRepository) return [] as T;
      throw error;
    });
    if (!/^\/users\/[^/]+\/repos\?/.test(path)) return result;
    return (result as { fork: boolean }[]).filter(({ fork }) => !fork) as T;
  }
}

const [, , output = "dist/city.gif", snapshotFile] = process.argv;
const user = process.env.PROFILE_USER;
if (!user) throw new Error("PROFILE_USER가 없다.");

const snapshot = snapshotFile
  ? JSON.parse(await readFile(snapshotFile, "utf8"))
  : await fetchActivity(
      new OwnRepositoriesClient(process.env.GITHUB_TOKEN, true),
      user,
      OPTIONS.days,
    );

// 기록을 못 읽은 날에 빈 섬으로 덮어쓰지 않도록 멈춘다. 어제 그림이 그대로 남는다.
if (snapshot.repositories.length === 0 || snapshot.warnings.length > 0) {
  throw new Error(`깃허브 기록을 다 읽지 못했다: ${snapshot.warnings.join(", ")}`);
}

const city = generateCity(snapshot, OPTIONS);
const frames = Array.from({ length: city.frameCount }, (_, index) =>
  renderPixels(city, index),
);
const file = resolve(output);
await mkdir(dirname(file), { recursive: true });
await writeFile(file, encodeGif(frames, city.width, city.height, city.fps));
console.log(`${output}: 레포 ${snapshot.repositories.length}개, 커밋 ${snapshot.totalCommits}개`);
