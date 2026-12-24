import { createRequire } from "node:module";
import path from "node:path";
import type { NextConfig } from "types/next-types";

import * as buildHelper from "../helper.js";

/**
 * Matches the production runtimes that `module.compiled.js` selects from, i.e.
 * `app-page.runtime.prod.js`, `app-page-turbo-experimental.runtime.prod.js`, `pages-turbo.runtime.prod.js`...
 */
const RUNTIME_REGEX =
  /[\\/]next-server[\\/](?:app-page|app-route|pages-api|pages)(-turbo)?(-experimental)?\.runtime\.prod\.js$/;

/**
 * Returns a function telling whether a file is a Next.js runtime that the app never loads.
 *
 * Next.js ships each runtime for webpack and Turbopack, with and without the experimental React.
 * Next.js 15 traces most of them, but the app only loads the ones matching its build.
 */
export function createUnusedRuntimeFilter(
  buildOptions: buildHelper.BuildOptions,
  config: NextConfig,
): (filePath: string) => boolean {
  // `getEnvVarsPatch` only sets `process.env.TURBOPACK` in `module.compiled.js` from Next.js 15
  if (buildHelper.compareSemver(buildOptions.nextVersion, "<", "15.0.0")) {
    return () => false;
  }

  const isTurbopack =
    buildHelper.getBundlerRuntime(buildOptions) === "turbopack";
  const mayUseExperimental = mayUseExperimentalReact(buildOptions, config);

  return (filePath) => {
    const match = filePath.match(RUNTIME_REGEX);
    if (!match) {
      return false;
    }
    const [, turbo, experimental] = match;
    return (
      Boolean(turbo) !== isTurbopack ||
      (Boolean(experimental) && !mayUseExperimental)
    );
  };
}

/**
 * Whether the app may use the experimental React.
 *
 * The options enabling it depend on the Next.js version, so this asks the installed version.
 * It returns `true` when that is not possible: patching an unused runtime is only slower.
 */
function mayUseExperimentalReact(
  { appPath }: buildHelper.BuildOptions,
  config: NextConfig,
): boolean {
  // The Cloudflare adapter uses the experimental React with these options for all the versions
  const { ppr, taint, viewTransition } = (config.experimental ?? {}) as Record<
    string,
    unknown
  >;
  if (ppr || taint || viewTransition) {
    return true;
  }

  try {
    const { needsExperimentalReact } = createRequire(
      path.join(appPath, "package.json"),
    )("next/dist/lib/needs-experimental-react.js");
    return needsExperimentalReact(config);
  } catch {
    return true;
  }
}
