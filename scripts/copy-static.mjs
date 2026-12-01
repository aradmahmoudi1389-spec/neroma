import { cpSync, existsSync, rmSync } from "node:fs";

// Runs automatically after `next build` (npm "postbuild").
// With output: "standalone", static assets must sit next to server.js.
// Doing this at build time avoids writing into a read-only runtime filesystem.
const target = ".next/standalone";
if (!existsSync(`${target}/server.js`)) {
  throw new Error("standalone build not found; check next.config output setting");
}
rmSync(`${target}/.next/static`, { recursive: true, force: true });
cpSync(".next/static", `${target}/.next/static`, { recursive: true });
if (existsSync("public")) {
  rmSync(`${target}/public`, { recursive: true, force: true });
  cpSync("public", `${target}/public`, { recursive: true });
}
console.log("standalone: static assets copied");
