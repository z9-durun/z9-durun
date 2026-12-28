import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  ARCADE_GAMES,
  ArcadeRenderer,
} from "../../.tools/arcade/dist/pacman-contribution-graph.min.js";

// 원래 액션은 아이디와 점수를 제작자 서버로 보낸다. 그림 그리는 부분만 직접 불러 쓰면 아무것도 나가지 않는다.
const THEMES = [
  { gameTheme: "github", suffix: "" },
  { gameTheme: "github-dark", suffix: "-dark" },
];

const [, , directory = "dist"] = process.argv;
const { PROFILE_USER: username, GITHUB_TOKEN: accessToken, GAME: game = "pacman" } = process.env;
if (!username || !accessToken) throw new Error("PROFILE_USER와 GITHUB_TOKEN이 필요하다.");
if (!ARCADE_GAMES.includes(game)) {
  throw new Error(`없는 게임이다: ${game}. 고를 수 있는 것: ${ARCADE_GAMES.join(", ")}`);
}

const play = (gameTheme: string): Promise<string> =>
  new Promise((resolve, reject) => {
    let svg = "";
    new ArcadeRenderer({
      game,
      platform: "github",
      username,
      gameTheme,
      githubSettings: { accessToken },
      svgCallback: (result: string) => {
        svg = result;
      },
      gameOverCallback: () => resolve(svg),
      pointsIncreasedCallback: () => {},
    })
      .start()
      .catch(reject);
  });

await mkdir(directory, { recursive: true });
for (const { gameTheme, suffix } of THEMES) {
  const svg = await play(gameTheme);
  if (!svg.startsWith("<svg")) throw new Error(`${game} 그림이 비어 있다.`);
  // 게임을 바꿔도 README를 고치지 않도록 파일 이름은 늘 같다
  await writeFile(join(directory, `game${suffix}.svg`), svg);
}
console.log(`${game} 완료`);
process.exit(0);
