import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { BuildOptions } from "@opennextjs/aws/build/helper.js";
import { createUnusedRuntimeFilter } from "@opennextjs/aws/build/patch/unusedRuntimes.js";

const runtimes = [
  "app-page",
  "app-page-experimental",
  "app-page-turbo",
  "app-page-turbo-experimental",
  "app-route",
  "app-route-turbo",
  "pages",
  "pages-turbo",
  "pages-api",
  "pages-api-turbo",
];

describe("createUnusedRuntimeFilter", () => {
  let appPath: string;

  beforeEach(() => {
    appPath = fs.mkdtempSync(path.join(os.tmpdir(), "unused-runtimes-"));
  });

  afterEach(() => {
    fs.rmSync(appPath, { recursive: true });
  });

  function writeFile(file: string, content = "") {
    const filePath = path.join(appPath, file);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }

  function getUsedRuntimes({
    bundler,
    experimental = {},
    nextVersion = "16.0.0",
    hasNeedsExperimentalReact = true,
  }: {
    bundler: "webpack" | "turbopack";
    experimental?: Record<string, unknown>;
    nextVersion?: string;
    hasNeedsExperimentalReact?: boolean;
  }) {
    writeFile(
      bundler === "webpack"
        ? ".next/server/webpack-runtime.js"
        : ".next/server/chunks/[turbopack]_runtime.js",
    );
    if (hasNeedsExperimentalReact) {
      writeFile(
        "node_modules/next/dist/lib/needs-experimental-react.js",
        "exports.needsExperimentalReact = (config) => Boolean(config.experimental?.newOption);",
      );
    }

    const isUnused = createUnusedRuntimeFilter(
      { appPath, appBuildOutputPath: appPath, nextVersion } as BuildOptions,
      { experimental } as Parameters<typeof createUnusedRuntimeFilter>[1],
    );
    return runtimes.filter(
      (name) =>
        !isUnused(
          `/node_modules/next/dist/compiled/next-server/${name}.runtime.prod.js`,
        ),
    );
  }

  test("webpack", () => {
    expect(getUsedRuntimes({ bundler: "webpack" })).toEqual([
      "app-page",
      "app-route",
      "pages",
      "pages-api",
    ]);
  });

  test("turbopack", () => {
    expect(getUsedRuntimes({ bundler: "turbopack" })).toEqual([
      "app-page-turbo",
      "app-route-turbo",
      "pages-turbo",
      "pages-api-turbo",
    ]);
  });

  test.each(["newOption", "ppr", "taint", "viewTransition"])(
    "keeps the experimental runtimes with `%s`",
    (option) => {
      expect(
        getUsedRuntimes({
          bundler: "webpack",
          experimental: { [option]: true },
        }),
      ).toEqual([
        "app-page",
        "app-page-experimental",
        "app-route",
        "pages",
        "pages-api",
      ]);
    },
  );

  test("keeps the experimental runtimes when Next.js can not tell whether they are used", () => {
    expect(
      getUsedRuntimes({ bundler: "webpack", hasNeedsExperimentalReact: false }),
    ).toContain("app-page-experimental");
  });

  test("keeps all the runtimes before Next.js 15", () => {
    expect(
      getUsedRuntimes({ bundler: "webpack", nextVersion: "14.2.0" }),
    ).toEqual(runtimes);
  });

  test("keeps the other files", () => {
    writeFile(".next/server/webpack-runtime.js");
    const isUnused = createUnusedRuntimeFilter(
      {
        appPath,
        appBuildOutputPath: appPath,
        nextVersion: "16.0.0",
      } as BuildOptions,
      {} as Parameters<typeof createUnusedRuntimeFilter>[1],
    );

    expect(isUnused("/node_modules/next/dist/server/lib/patch-fetch.js")).toBe(
      false,
    );
    expect(
      isUnused(
        "/node_modules/next/dist/compiled/next-server/server.runtime.prod.js",
      ),
    ).toBe(false);
  });
});
