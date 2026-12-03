import { test } from "node:test";
import assert from "node:assert";
import path from "path";
import { PassThrough } from "stream";
import { safePath, confirm } from "./safety.js";

test("allows paths inside the folder", () => {
  assert.strictEqual(safePath("app/index.html", "/w"), path.resolve("/w", "app/index.html"));
});
test("rejects escapes", () => {
  for (const p of ["../x", "app/../../x", path.resolve("/etc/passwd"), "."]) {
    assert.throws(() => safePath(p, path.resolve("/w")));
  }
});
test("only y confirms", async () => {
  for (const [reply, want] of [["y\n", true], ["\n", false], ["no\n", false]]) {
    const input = new PassThrough();
    const result = confirm("run?", input, new PassThrough());
    input.write(reply);
    assert.strictEqual(await result, want);
  }
});
