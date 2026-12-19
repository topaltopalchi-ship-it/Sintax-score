import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("docs/index.html", "utf8");
const match = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
assert.ok(match, "The main inline application script must exist.");
new Function(match[1]);
console.log("Inline application JavaScript syntax is valid.");
