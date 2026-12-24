// Imported first by every hosted suite: stops the run before anything is made unless its settings reach only the test
// project (bun run test:<name>) or this machine's local stack (bun run local:test -- <name>).
import { readEnvFile } from "./env-files";
import { readSettings, targetProblem } from "./test-project-guard";

const { test, live } = readSettings(readEnvFile);
const problem = targetProblem(process.env, test, live);
if (problem) {
  console.error(problem);
  process.exit(1);
}
