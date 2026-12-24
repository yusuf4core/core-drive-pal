// Imported first by every hosted suite: stops the run before anything is made if its settings reach the live project.
// Hosted suites run on the test project (bun run test:<name>) or the local stack (bun run local:test -- <name>).
import { readEnvFile } from "./env-files";
import { liveTargetProblem } from "./test-project-guard";

const problem = liveTargetProblem(process.env, readEnvFile(".env"));
if (problem) {
  console.error(problem);
  process.exit(1);
}
