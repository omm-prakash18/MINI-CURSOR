import { GoogleGenAI } from "@google/genai";
import { exec } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import readline from 'readline';

const asyncExecute = promisify(exec);
const platform = os.platform();

const History = [];
// ⚠️ WARNING: Your API key is exposed! Regenerate it immediately
const ai = new GoogleGenAI({ apiKey: "" });

async function executableCommand(args) {
  try {
    console.log(`⚙️ Executing: ${args.command}`);
    const { stdout, stderr } = await asyncExecute(args.command);
    if (stderr) {
      return `Command executed with warnings: ${stdout || ''} ${stderr}`;
    }
    return stdout || 'Command executed successfully';
  } catch (error) {
    return `Error executing command: ${error.message}`;
  }
}

const executableCommandDeclaration = {
    name: 'executableCommand',
    description: "Execute a single terminal/shell command. Use this to create folders, files, write content, and start web servers.",
    parameters: {
        type: 'OBJECT',
        properties: {
            command: {
                type: 'STRING',
                description: 'A single shell command to execute. Examples: "mkdir my_website", "cd my_website && echo "<h1>Hello</h1>" > index.html", "cd my_website && python3 -m http.server 8000"',
            }
        },
        required: ['command']
    }
};

const availableTools = { executableCommand };

async function runAgent(userProblem) {
  // Add user message to history
  History.push({
    role: 'user',
    parts: [{ text: userProblem }]
  });

  let iterations = 0;
  const MAX_ITERATIONS = 20;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    
    try {
      console.log(`\n🔄 AI Thinking... (Iteration ${iterations})`);
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: History,
        config: {
          systemInstruction: `You are a website builder expert AI agent. You have access to a tool that can execute shell commands.

CURRENT OPERATING SYSTEM: ${platform}

YOUR TASK: Create complete websites by executing commands step by step.

COMMAND EXAMPLES BY OS:

${platform === 'win32' ? 
  `WINDOWS COMMANDS:
  - Create folder: mkdir my-website
  - Create HTML file: cd my-website && type nul > index.html
  - Write to file: cd my-website && echo ^<h1^>Hello^</h1^> > index.html
  - Start server: cd my-website && python -m http.server 8000` : 
  `MAC/LINUX COMMANDS:
  - Create folder: mkdir my-website
  - Create HTML file: cd my-website && touch index.html
  - Write to file: cd my-website && echo '<h1>Hello</h1>' > index.html
  - Start server: cd my-website && python3 -m http.server 8000`}

WEBSITE CREATION PROCESS:
1. Create a project folder
2. Create index.html, style.css, script.js
3. Write complete website code to these files
4. Start a local web server
5. Tell user the URL (http://localhost:8000)

IMPORTANT: Execute ONE command at a time and wait for the result before proceeding.`,
          tools: [{
            functionDeclarations: [executableCommandDeclaration]
          }],
          temperature: 0.7
        }
      });

      const candidate = response.candidates?.[0];
      if (!candidate) {
        console.log('No response from AI');
        break;
      }

      const parts = candidate.content?.parts || [];
      
      // Track if we processed any function calls
      let hasFunctionCall = false;
      
      for (const part of parts) {
        if (part.functionCall) {
          hasFunctionCall = true;
          const functionCall = part.functionCall;
          console.log('🔧 AI wants to execute:', functionCall);

          const { name, args } = functionCall;
          
          // CRITICAL: Capture the thought signature from the request
          const thoughtSignature = functionCall.thoughtSignature;
          
          if (!thoughtSignature) {
            console.log('⚠️ Warning: No thought signature in function call');
          }

          if (name !== 'executableCommand') {
            console.log(`Unknown function: ${name}`);
            continue;
          }

          // Execute the command
          const result = await executableCommand(args);
          console.log('📤 Command result:', result.substring(0, 200) + (result.length > 200 ? '...' : ''));

          // FIXED: Add the function call to history with thought signature
          History.push({
            role: 'model',
            parts: [{
              functionCall: {
                name: name,
                args: args,
                thoughtSignature: thoughtSignature // Include the thought signature
              }
            }]
          });

          // FIXED: Add function response with the SAME thought signature
          // The thought signature MUST be included in the function response
          History.push({
            role: 'function', // Use 'function' role, not 'user'
            parts: [{
              functionResponse: {
                name: name,
                response: {
                  result: result,
                  thoughtSignature: thoughtSignature // CRITICAL: Include thought signature here too
                }
              }
            }]
          });
          
          console.log('✅ Function response added with thought signature');
          
        } else if (part.text) {
          // Handle text response
          console.log('\n🤖 AI Response:', part.text);
          
          History.push({
            role: 'model',
            parts: [{ text: part.text }]
          });

          if (part.text.toLowerCase().includes('http://localhost') || 
              part.text.toLowerCase().includes('website is ready') ||
              part.text.toLowerCase().includes('server running')) {
            console.log('\n✅ Website creation complete! Check http://localhost:8000');
            return;
          }
        }
      }

      if (!hasFunctionCall) {
        console.log('No function calls in response, ending conversation');
        break;
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
      if (error.response) {
        console.error('Response details:', JSON.stringify(error.response, null, 2));
      }
      break;
    }
  }
}

async function main() {
  console.log('🚀 ===== MINI CURSOR WEBSITE BUILDER =====');
  console.log('💻 Operating System:', platform);
  console.log('🤖 AI Model: Gemini 3 Flash');
  console.log('==========================================\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const askQuestion = () => {
    return new Promise((resolve) => {
      rl.question('📝 What website would you like me to build? ', (answer) => {
        resolve(answer);
      });
    });
  };

  const userRequest = await askQuestion();
  rl.close();

  console.log('\n🎨 Building:', userRequest);
  console.log('⏳ This may take a few moments...\n');

  await runAgent(userRequest);
  
  console.log('\n✨ Done! Thanks for using Mini Cursor!');
}

main().catch(error => {
  console.error('💥 Fatal error:', error);
  process.exit(1);
});