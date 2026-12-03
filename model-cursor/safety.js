import path from "path";
import readline from "readline";

// Resolve a model-supplied path and refuse anything outside the working folder.
export function safePath(filepath, root = process.cwd()) {
  const full = path.resolve(root, filepath);
  const rel = path.relative(root, full);
  if (!rel || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) {
    throw new Error(`Path is outside the working folder: ${filepath}`);
  }
  return full;
}

// Model-generated shell commands only run after an explicit "y".
export function confirm(question, input = process.stdin, output = process.stdout) {
  const rl = readline.createInterface({ input, output });
  return new Promise((resolve) => {
    rl.question(`${question} [y/N] `, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === "y");
    });
  });
}
