import Conf from "conf";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { GoogleGenerativeAI } from "@google/generative-ai";

const config = new Conf({ projectName: "sloth" });

export const AVAILABLE_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];

const DEFAULT_MODEL = "gemini-2.5-flash-lite";

let apiKey = process.env.GEMINI_API_KEY || config.get("GEMINI_API_KEY");

if (!apiKey) {
  const inputFromTerminal = readline.createInterface({ input, output });

  apiKey = await inputFromTerminal.question("Enter your Gemini API Key: ");
  inputFromTerminal.close();

  config.set("GEMINI_API_KEY", apiKey);
  console.log("yay! API key saved for future use.");
}


if(!apiKey){
  console.log("Missing Gemini api Key! please export it like export GEMINI_API_KEY=<YOUR KEY>")
}

let genAI = new GoogleGenerativeAI(apiKey);

export function getCurrentModel(){

  return config.get("GEMINI_MODEL") || DEFAULT_MODEL;
}

export function setModel(modelName){
  if (!AVAILABLE_MODELS.includes(modelName)) {

    console.error(`Invalid model. Available models:\n${AVAILABLE_MODELS.map((m, i) => `  ${i + 1}. ${m}`).join("\n")}`);
    process.exit(1);
  }
  config.set("GEMINI_MODEL", modelName);
  console.log(` Model set to: ${modelName}`);
}

export function setApiKey(newKey) {

  config.set("GEMINI_API_KEY", newKey);
  genAI = new GoogleGenerativeAI(newKey);
  console.log("API Key updated.");
}

export async function promptKeySwitch() {

  const r1 = readline.createInterface({input, output});

  console.log("\n API quota exhausted for the current key.");
  const choice = await r1.question("Would you like to switch to a new API Key? (y/n): ");

  if (choice.trim().toLowerCase() !== "y") {
    r1.close();
    console.log("Okay. Waiting until your credits are replenished.");
    return false;
  }

  const newKey = await r1.question("Enter your new Gemini API Key: ");
  r1.close();

  if (!newKey.trim()) {
    console.log("No key entered. Aborting...");
    return false;

  }
  setApiKey(newKey.trim());
  return true;


}

export async function generateCommitMessage(diff) {
  const model = genAI.getGenerativeModel({
  model: getCurrentModel(),
});

  const prompt = `
You are an expert Git assistant.

Output ONLY one commit message.

Rules:
- Conventional commit
- Max 72 chars
- Imperative tense
- Use format: type(scope): message [strictly follow this template]
- Example(format): feat(auth): add refresh token middleware 

Diff:
${diff}
`;
  const result = await model.generateContent(prompt);
  const response = result.response;

  return response.text().trim();
}

export async function generatePRDescription(commitsContext, n) {
  const model = genAI.getGenerativeModel({
    model: getCurrentModel(),
  });

  const prompt = `
You are an expert software engineer reviewing the last ${n} git commits to write a Pull Request summary.

Output ONLY in this exact format (no extra text, no markdown code fences):

Title: <concise PR title, max 72 chars>

Description:
- <change 1>
- <change 2>
- <change 3 (add more as needed)>

Rules:
- Title should follow conventional commit style (e.g. "feat: add user auth flow")
- Description bullets should be short and specific (what changed, not how)
- Max 6 bullet points
- Do NOT include commit hashes or author names

Commits:
${commitsContext}
`;

  const result = await model.generateContent(prompt);
  return result.response.text().trim();
}
