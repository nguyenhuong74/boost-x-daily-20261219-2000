// Entry program for boost-x-daily-20261219-2000 (Node 22, no dependencies).
//
// The entry itself is the list of quote-post addresses in POSTS.json.
// This program guards that list before handing it over: it must hold
// one to four https://x.com/<handle>/status/<id> addresses, every one
// from the same handle (never @makefunai's own posts, which the bounty
// excludes), with no repeated status id and no placeholder text left
// in. Only then is POSTS.json copied, byte for byte, into
// the output directory, and the copy is compared with the source.
//
//   MAKEFUN_BOT_DIR     where POSTS.json lives   (default ".")
//   MAKEFUN_OUTPUT_DIR  where the copy goes      (default "/output")

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const source = join(botDir, "POSTS.json");
const destination = join(outputDir, "POSTS.json");

const ADDRESS = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;
const UNFINISHED = /[<>]|placeholder|replace|example|todo/i;

function refuse(reason: string): never {
  console.error(`POSTS.json refused: ${reason}`);
  process.exit(1);
}

const bytes = readFileSync(source);

let document: unknown;
try {
  document = JSON.parse(bytes.toString("utf8"));
} catch {
  refuse("not valid JSON");
}

if (typeof document !== "object" || document === null || Array.isArray(document)) {
  refuse("top level is not an object");
}

const posts = (document as { posts?: unknown }).posts;
if (!Array.isArray(posts)) refuse('"posts" is not a list');
if (posts.length < 1 || posts.length > 4) {
  refuse(`"posts" holds ${posts.length} entries, want 1 to 4`);
}

const handles = new Set<string>();
const ids = new Set<string>();

for (const post of posts) {
  if (typeof post !== "string") refuse("an entry is not a string");
  if (UNFINISHED.test(post)) refuse(`placeholder still present: ${post}`);
  const parts = ADDRESS.exec(post);
  if (!parts) refuse(`not an x.com status address: ${post}`);
  if (/^0+$/.test(parts[2])) refuse(`placeholder status id: ${parts[2]}`);
  if (parts[1].toLowerCase() === "makefunai") {
    refuse(`named post belongs to @makefunai itself: ${post}`);
  }
  handles.add(parts[1].toLowerCase());
  if (ids.has(parts[2])) refuse(`status id listed twice: ${parts[2]}`);
  ids.add(parts[2]);
}

if (handles.size !== 1) refuse(`posts span ${handles.size} handles, want one`);

mkdirSync(outputDir, { recursive: true });
copyFileSync(source, destination);

if (!readFileSync(destination).equals(bytes)) {
  refuse("the copy in the output directory differs from the source");
}

console.log(`POSTS.json accepted: ${posts.length} post(s), copied to ${destination}`);
