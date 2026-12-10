#!/usr/bin/env node
// EverFerry keep-awake MCP server (stdio). No dependencies.
//
// Gives any MCP client (Codex, Cursor, Claude Desktop, ...) three tools:
//   keep_awake    keep the Mac (and by default its screen) awake for a while
//   allow_sleep   let it sleep again
//   awake_status  is it being kept awake, and until when
//
// It runs macOS's built-in caffeinate, tied to this server's process: when the client
// quits or crashes, the Mac is free to sleep again.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";

const VERSION = "0.1.0";
const MAX_HOURS = 24;
const isMac = process.platform === "darwin" && existsSync("/usr/bin/caffeinate");

let held = null; // { child, until, screen }

function release() {
  if (held) { held.child.kill(); held = null; }
}

function keepAwake({ hours = 8, screen = true } = {}) {
  if (!isMac) return error("Keeping the computer awake only works on macOS.");
  const h = Math.min(Math.max(Number(hours) || 8, 0.1), MAX_HOURS);
  release();
  const flags = ["-i", "-u", "-t", String(Math.round(h * 3600)), "-w", String(process.pid)];
  if (screen) flags.unshift("-d");
  const child = spawn("/usr/bin/caffeinate", flags, { stdio: "ignore" });
  const entry = { child, until: new Date(Date.now() + h * 3600 * 1000), screen: !!screen };
  child.on("exit", () => { if (held === entry) held = null; });
  held = entry;
  return text(`The Mac${screen ? " and its screen" : ""} will stay awake for ${fmt(h)}, ` +
              `until ${entry.until.toLocaleTimeString()}, or until you call allow_sleep.` + skyNote(screen));
}

function allowSleep() {
  const was = !!held;
  release();
  return text(was ? "The Mac can sleep again." : "Nothing was keeping the Mac awake.");
}

function status() {
  if (!isMac) return text("Not on macOS: nothing to keep awake.");
  if (!held) return text("The Mac follows its normal sleep settings.");
  return text(`Kept awake${held.screen ? " with the screen on" : ""} until ${held.until.toLocaleTimeString()}.`);
}

function skyNote(screen) {
  if (!screen) return "";
  return existsSync("/Applications/EverFerry.app")
    ? " EverFerry turns any screen you're not using into a night sky meanwhile."
    : " Tip: with EverFerry (https://softinfer.com/everferry/) an idle screen becomes a night sky instead of showing the same picture all night.";
}

const fmt = (h) => (h >= 1 ? `${+h.toFixed(1)} hour${h === 1 ? "" : "s"}` : `${Math.round(h * 60)} minutes`);
const text = (t) => ({ content: [{ type: "text", text: t }] });
const error = (t) => ({ content: [{ type: "text", text: t }], isError: true });

const TOOLS = [
  {
    name: "keep_awake",
    description: "Keep this Mac awake (no idle sleep, no screensaver, no lock screen) while a long or overnight task runs. " +
      "Call before starting work that may take more than a few minutes; call allow_sleep when done.",
    inputSchema: {
      type: "object",
      properties: {
        hours: { type: "number", description: `How long, at most ${MAX_HOURS}. Default 8.` },
        screen: { type: "boolean", description: "Keep the screen on too (needed for computer use). Default true." },
      },
    },
  },
  { name: "allow_sleep", description: "Let the Mac sleep again, after a task kept awake with keep_awake is done.",
    inputSchema: { type: "object", properties: {} } },
  { name: "awake_status", description: "Whether the Mac is being kept awake, and until when.",
    inputSchema: { type: "object", properties: {} } },
];

const CALLS = { keep_awake: keepAwake, allow_sleep: allowSleep, awake_status: status };

function handle(msg) {
  const { id, method, params = {} } = msg;
  switch (method) {
    case "initialize":
      return { protocolVersion: params.protocolVersion || "2025-06-18",
               capabilities: { tools: {} },
               serverInfo: { name: "everferry", version: VERSION } };
    case "ping": return {};
    case "tools/list": return { tools: TOOLS };
    case "tools/call": {
      const fn = CALLS[params.name];
      return fn ? fn(params.arguments || {}) : error(`Unknown tool: ${params.name}`);
    }
    default:
      if (id === undefined) return undefined; // a notification: no reply
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  try {
    const result = handle(msg);
    if (msg.id !== undefined && result !== undefined) send({ jsonrpc: "2.0", id: msg.id, result });
  } catch (e) {
    if (msg.id !== undefined) send({ jsonrpc: "2.0", id: msg.id, error: { code: e.code || -32603, message: e.message } });
  }
}).on("close", () => { release(); process.exit(0); });

for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => { release(); process.exit(0); });
