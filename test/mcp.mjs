// Talks to the MCP server over stdio like a client would and checks the real power
// assertions after each step. macOS only.  Usage: node test/mcp.mjs
import { spawn, execSync } from "node:child_process";
import { createInterface } from "node:readline";

const count = () => (execSync("pmset -g assertions").toString().match(/\(caffeinate\)/g) || []).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = count();
let failed = 0;
const check = (label, ok) => { console.log(`${ok ? "PASS" : "FAIL"} ${label}`); if (!ok) failed = 1; };

function start() {
  const p = spawn(process.execPath, [new URL("../mcp/server.mjs", import.meta.url).pathname], { stdio: ["pipe", "pipe", "inherit"] });
  const waiting = new Map(); let next = 1;
  createInterface({ input: p.stdout }).on("line", (l) => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
  const call = (method, params) => new Promise((res) => { const id = next++; waiting.set(id, res); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
  return { p, call };
}

let { p, call } = start();
const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
check("initialize names the server", init.result.serverInfo.name === "everferry");
p.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
const list = await call("tools/list", {});
check("three tools", list.result.tools.map((t) => t.name).join() === "keep_awake,allow_sleep,awake_status");

let r = await call("tools/call", { name: "keep_awake", arguments: { hours: 1 } });
await sleep(800);
check("keep_awake holds the Mac and screen awake", count() - base === 3 && !r.result.isError);
r = await call("tools/call", { name: "awake_status", arguments: {} });
check("status says kept awake", /Kept awake with the screen on/.test(r.result.content[0].text));
await call("tools/call", { name: "keep_awake", arguments: { hours: 2, screen: false } });
await sleep(800);
check("calling again replaces it (screen may sleep now)", count() - base === 2);
await call("tools/call", { name: "allow_sleep", arguments: {} });
await sleep(800);
check("allow_sleep releases", count() - base === 0);
r = await call("nope/method", {});
check("unknown method is an error", r.error?.code === -32601);

await call("tools/call", { name: "keep_awake", arguments: {} });
await sleep(800);
check("held again", count() - base === 3);
p.kill("SIGKILL");                       // the client dies without cleaning up
await sleep(1500);
check("server killed: released anyway", count() - base === 0);

console.log(failed ? "SOME FAILED" : "all passed");
process.exit(failed);
