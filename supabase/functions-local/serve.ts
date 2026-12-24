// Serves this branch's edge functions on this machine, against the linked project's database, without Docker or a
// deploy: each function on its own port (ports.json). For testing a branch before it merges, while deploys go live
// only from main. Usage: bun run functions:local, then FUNCTIONS=local bun run test:functions.
// No OPENAI_API_KEY here: test accounts use the fake OpenAI, and AI moderation passes on the word filter alone.
import ports from "./ports.json" with { type: "json" };

const only = Deno.args.length ? Deno.args : Object.keys(ports);
// FUNCTIONS_PORT_OFFSET moves every port (tests read the same offset in packages/api/tests/local-functions.ts), so two
// worktrees can serve their own functions at once.
const offset = Number(Deno.env.get("FUNCTIONS_PORT_OFFSET") ?? 0) || 0;
const realServe = Deno.serve.bind(Deno);
for (const name of only) {
  const port = (ports as Record<string, number>)[name]! + offset;
  if (!(ports as Record<string, number>)[name]) throw new Error(`No port for ${name} in ports.json`);
  // Each function calls Deno.serve(handler) once as it loads: give that call its port.
  Object.defineProperty(Deno, "serve", { configurable: true, writable: true, value: (handler: Deno.ServeHandler) => realServe({ port, hostname: "127.0.0.1", onListen: () => console.log(`${name} on http://127.0.0.1:${port}`) }, handler) });
  await import(`../functions/${name}/index.ts`);
}
Object.defineProperty(Deno, "serve", { configurable: true, writable: true, value: realServe });
