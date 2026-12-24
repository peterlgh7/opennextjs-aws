import { Lang, parse } from "@ast-grep/napi";
import {
  parseCode,
  patchCode,
} from "@opennextjs/aws/build/patch/astCodePatcher.js";
import { vi } from "vitest";

vi.mock("@ast-grep/napi", async (importOriginal) => {
  const original = await importOriginal<typeof import("@ast-grep/napi")>();
  return { ...original, parse: vi.fn(original.parse) };
});

const createRule = (from: string, to: string) => `
rule:
  pattern: ${from}
fix: ${to}
`;

describe("parseCode", () => {
  beforeEach(() => {
    parseCode("reset");
    vi.mocked(parse).mockClear();
  });

  test("parses the code once when the patches do not change it", () => {
    const code = "foo(1);";

    expect(patchCode(code, createRule("bar($A)", "baz($A)"))).toBe(code);
    expect(patchCode(code, createRule("qux($A)", "baz($A)"))).toBe(code);
    expect(patchCode(code, createRule("foo($A)", "baz($A)"))).toBe("baz(1);");

    expect(parse).toHaveBeenCalledTimes(1);
  });

  test("parses the code again after a patch changed it", () => {
    const patched = patchCode("foo(1);", createRule("foo($A)", "bar($A)"));

    expect(patchCode(patched, createRule("bar($A)", "baz($A)"))).toBe(
      "baz(1);",
    );
    expect(parse).toHaveBeenCalledTimes(2);
  });

  test("does not reuse the tree of another language", () => {
    parseCode("foo(1);", Lang.TypeScript);
    parseCode("foo(1);", Lang.JavaScript);

    expect(parse).toHaveBeenCalledTimes(2);
  });
});
