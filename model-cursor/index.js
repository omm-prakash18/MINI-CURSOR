import { GoogleGenAI } from "@google/genai";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import readline from "readline";
import { safePath, confirm } from "./safety.js";

const asyncExecute = promisify(exec);
const platform = os.platform();
const History = [];

// Read the key from the environment; never hardcode it.
if (!process.env.GEMINI_API_KEY) {
  console.error("Set the GEMINI_API_KEY environment variable first.");
  process.exit(1);
}
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// ─── Tool: Run shell commands ──────────────────────────────────────────────
async function executableCommand({ command }) {
  try {
    console.log(`⚙️  The AI wants to run: ${command}`);
    if (!(await confirm("Run this command?"))) return "User declined to run this command.";
    const { stdout, stderr } = await asyncExecute(command, {
      shell: platform === "win32" ? "cmd.exe" : "/bin/bash",
      timeout: 60_000,
    });
    const out = stdout?.trim() || "";
    const err = stderr?.trim() || "";
    if (err) return `stdout: ${out}\nstderr: ${err}`;
    return out || "Command executed successfully";
  } catch (error) {
    return `Error: ${error.message}`;
  }
}

// ─── Tool: Write full file content (reliable, no echo quoting issues) ──────
async function writeFile({ filepath, content }) {
  try {
    const target = safePath(filepath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf-8");
    console.log(`📝 Written: ${filepath}`);
    return `File written successfully: ${filepath}`;
  } catch (error) {
    return `Error writing file: ${error.message}`;
  }
}

// ─── Tool declarations ─────────────────────────────────────────────────────
const toolDeclarations = [
  {
    name: "executableCommand",
    description:
      "Execute a shell command. Use for mkdir, starting servers, etc. Do NOT use for writing file contents — use writeFile instead.",
    parameters: {
      type: "OBJECT",
      properties: {
        command: {
          type: "STRING",
          description: "A single shell command to execute.",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "writeFile",
    description:
      "Write complete content to a file. Always use this to create HTML/CSS/JS files instead of echo commands.",
    parameters: {
      type: "OBJECT",
      properties: {
        filepath: {
          type: "STRING",
          description: "Path to the file, e.g. calculator-app/index.html",
        },
        content: {
          type: "STRING",
          description: "The complete file content to write.",
        },
      },
      required: ["filepath", "content"],
    },
  },
];

const availableTools = { executableCommand, writeFile };

// ─── Agent loop ────────────────────────────────────────────────────────────
async function runAgent(userProblem) {
  History.push({ role: "user", parts: [{ text: userProblem }] });

  const MAX_ITERATIONS = 30;
  let iterations = 0;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    console.log(`\n🔄 AI Thinking... (Iteration ${iterations})`);

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: History,
        config: {
          systemInstruction: `You are an expert website builder AI agent.
PLATFORM: ${platform}

YOUR JOB:
1. Create a project folder using executableCommand (e.g. mkdir calculator-app)
2. Use writeFile to write complete, production-ready HTML/CSS/JS
3. Start a local server: executableCommand "cd folder && python3 -m http.server 8000 &"
4. Tell the user "Website is ready at http://localhost:8000"

RULES:
- ALWAYS use writeFile (never echo) to write file content
- Write beautiful, complete, functional single-file apps when possible
- After starting the server, say "Website is ready at http://localhost:8000"`,
          tools: [{ functionDeclarations: toolDeclarations }],
          temperature: 0.5,
          // ✅ Gemini 3 uses thinking_level (not thinking_budget / includeThoughts)
          thinkingConfig: {
            thinkingLevel: "LOW", // LOW = fast + still uses thought signatures
          },
        },
      });
    } catch (err) {
      console.error("❌ Gemini API error:", err.message);
      break;
    }

    const candidate = response.candidates?.[0];
    if (!candidate) {
      console.log("No candidate in response.");
      break;
    }

    // ✅ THE CRITICAL FIX:
    // Push candidate.content (the full Content object) — NOT just parts.
    // The SDK keeps thoughtSignature inside candidate.content automatically.
    // Pushing only `parts` strips out the signature and causes the 400 error.
    History.push(candidate.content);

    const parts = candidate.content?.parts || [];
    let hasFunctionCall = false;
    const functionResponseParts = [];

    for (const part of parts) {
      // Thought summaries — just log them, already saved via candidate.content above
      if (part.thought) {
        console.log("💭 Thought:", String(part.thought).substring(0, 120) + "...");
        continue;
      }

      if (part.functionCall) {
        hasFunctionCall = true;
        const { name, args } = part.functionCall;
        console.log(`\n🔧 Tool: ${name}`);
        console.log("   Args:", JSON.stringify(args).substring(0, 200));

        const toolFn = availableTools[name];
        const result = toolFn
          ? await toolFn(args)
          : `Unknown tool: ${name}`;
        console.log("📤 Result:", String(result).substring(0, 300));

        functionResponseParts.push({
          functionResponse: { name, response: { result } },
        });
      } else if (part.text) {
        console.log("\n🤖 AI:", part.text);

        if (
          part.text.toLowerCase().includes("http://localhost") ||
          part.text.toLowerCase().includes("website is ready") ||
          part.text.toLowerCase().includes("ready at")
        ) {
          console.log("\n✅ Done! Open http://localhost:8000 in your browser.");
          return;
        }
      }
    }

    // ✅ All function responses go in ONE user turn
    if (functionResponseParts.length > 0) {
      History.push({ role: "user", parts: functionResponseParts });
    }

    if (!hasFunctionCall) {
      console.log("\n✅ Agent finished.");
      break;
    }
  }
}

// ─── Main ──────────────────────────────────────────────────────────────────
async function main() {
  console.log("🚀 ===== MINI CURSOR — Website Builder =====");
  console.log("💻 OS      :", platform);
  console.log("🤖 Model   : gemini-3-flash-preview");
  console.log("============================================\n");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const userRequest = await new Promise((resolve) => {
    rl.question("📝 What would you like me to build? ", (answer) => {
      rl.close();
      resolve(answer);
    });
  });

  console.log(`\n🎨 Building: ${userRequest}\n`);
  await runAgent(userRequest);
  console.log("\n✨ Thanks for using Mini Cursor!");
}

main().catch((err) => {
  console.error("💥 Fatal error:", err);
  process.exit(1);
});