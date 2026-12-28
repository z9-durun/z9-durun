// GitCity 소스는 "./x.js"로 불러오지만 실제 파일은 "./x.ts"다. 빌드 없이 그대로 실행하려고 바꿔 준다.
export async function resolve(specifier, context, next) {
  const fromGitCity = context.parentURL?.includes("/.tools/gitcity/src/");
  if (fromGitCity && specifier.startsWith(".") && specifier.endsWith(".js")) {
    return next(`${specifier.slice(0, -3)}.ts`, context);
  }
  return next(specifier, context);
}
