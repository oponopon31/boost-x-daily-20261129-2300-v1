// boost-x-daily-20261129-2300 entry program (Node 22, standard library only).
//
// What it does: read POSTS.json from the repository root, make sure it is an
// object whose "posts" list holds at most four addresses of the entrant's own
// posts on X, and write that same list into the grader's output directory as
// POSTS.json. Nothing about the posts is scored here.
//
// The entry itself is the posts on X, not this file: up to 4 posts of your
// own, all from one public account, each one a quote (Repost -> Quote) or a
// direct reply to a different one of make.fun's pool posts on x.com/makefunai
// — every make.fun post from the floor post 2126921423385944263 on — each
// carrying make.fun or @makefunai and one of the account's make.fun play
// codes in its own words. The house reads each post and its reposts, quotes
// and likes from X and scores them (2 points per repost/quote, 1 per like).
//
// Run it the way the grader does:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader's container those two variables stand in for /bot
// and /output. POSTS.json starts empty (no posts made yet) and is filled
// with the real post addresses once the posts are up on X.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_POSTS = 4;
const HOSTS = new Set(['x.com', 'twitter.com', 'www.x.com', 'www.twitter.com', 'mobile.x.com', 'mobile.twitter.com']);

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Pull the numeric status id out of an X post address, or return null when
// the address is not a post address at all. Accepts x.com and twitter.com,
// with or without www./mobile., /status/<id> or /i/web/status/<id>, and any
// trailing query or fragment.
function statusId(address: unknown): string | null {
  if (typeof address !== 'string') return null;
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!HOSTS.has(url.hostname)) return null;
  const parts = url.pathname.split('/').filter((p) => p.length > 0);
  // /<handle>/status/<id>, /status/<id>, or /i/web/status/<id>
  let id: string | undefined;
  if (parts.length === 3 && parts[1] === 'status') {
    id = parts[2];
  } else if (parts.length === 2 && parts[0] === 'status') {
    id = parts[1];
  } else if (parts.length === 5 && parts[0] === 'i' && parts[1] === 'web' && parts[2] === 'status') {
    id = parts[4];
  }
  if (id === undefined || !/^\d+$/.test(id)) return null;
  return id;
}

const sourcePath = join(BOT_DIR, 'POSTS.json');

let raw: string;
try {
  raw = readFileSync(sourcePath, 'utf8');
} catch (err) {
  fail(`POSTS.json could not be read from ${BOT_DIR}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

if (typeof parsed !== 'object' || parsed === null || !('posts' in parsed)) {
  fail('POSTS.json must be an object with a "posts" list.');
}
const posts = (parsed as { posts: unknown }).posts;
if (!Array.isArray(posts)) {
  fail('POSTS.json "posts" must be a list of post addresses.');
}
if (posts.length > MAX_POSTS) {
  fail(`POSTS.json names ${posts.length} posts; at most ${MAX_POSTS} pass.`);
}

const ids = new Set<string>();
for (const post of posts) {
  const id = statusId(post);
  if (id === null) {
    fail(`Not an X post address: ${String(post)}`);
  }
  if (ids.has(id)) {
    fail(`Post ${id} is named twice; name each post once.`);
  }
  ids.add(id);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'POSTS.json'), JSON.stringify({ posts }) + '\n', 'utf8');
console.log(`Handed in ${posts.length} post(s).`);
