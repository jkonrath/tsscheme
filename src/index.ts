import { createInterface } from "node:readline";
import { readFile } from "node:fs/promises";
import { stdin as input, stdout as output } from "node:process";
import { Interpreter } from "./interpreter";
import { SchemeError } from "./runtime";

const helpText = `Usage:
  tsscheme                  Start a REPL
  tsscheme --eval EXPR      Evaluate a Scheme expression
  tsscheme FILE.scm         Run a Scheme source file`;

const printResults = (results: string[]): void => {
  for (const result of results) {
    console.log(result);
  }
};

const runEval = async (interpreter: Interpreter, source: string): Promise<void> => {
  printResults(interpreter.evalToString(source));
};

const runFile = async (interpreter: Interpreter, filePath: string): Promise<void> => {
  const source = await readFile(filePath, "utf8");
  await runEval(interpreter, source);
};

const runRepl = async (): Promise<void> => {
  const interpreter = new Interpreter();
  const rl = createInterface({ input, output, prompt: "scheme> " });
  rl.prompt();
  rl.on("line", (line) => {
    try {
      printResults(interpreter.evalToString(line));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Error: ${message}`);
    }
    rl.prompt();
  });
  await new Promise<void>((resolve) => rl.on("close", () => resolve()));
};

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const interpreter = new Interpreter();

  if (args.length === 0) {
    await runRepl();
    return;
  }
  if (args[0] === "--help" || args[0] === "-h") {
    console.log(helpText);
    return;
  }
  if (args[0] === "--eval" || args[0] === "-e") {
    const source = args[1];
    if (!source) {
      throw new SchemeError("missing expression for --eval");
    }
    await runEval(interpreter, source);
    return;
  }
  await runFile(interpreter, args[0]);
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
