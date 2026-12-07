import net from "node:net";
import { spawn, spawnSync } from "node:child_process";

const free = (port) => new Promise((res) => {
  const s = net.createServer().once("error", () => res(false)).once("listening", () => s.close(() => res(true)));
  s.listen(port);
});

let port = Number(process.env.PORT) || 3000;
while (!(await free(port))) { console.log(`Port ${port} is busy, trying ${port + 1}...`); port++; }

const build = spawnSync("npx", ["next", "build"], { stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);
console.log(`\nKnowledge Center running at http://localhost:${port}\n`);
spawn("npx", ["next", "start", "-p", String(port)], { stdio: "inherit", shell: true });
