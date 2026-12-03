#!/usr/bin/env node
// npm run note "This is a note": a jothamlim note, its id the local date and
// minute (2026-12-03-1537.md), its date the moment in UTC, its title the
// opening words. Prints the file's path.
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const text = process.argv.slice(2).join(' ').trim();
if (!text) {
  console.error('Usage: npm run note "This is a note"');
  process.exit(1);
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const id = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
const file = fileURLToPath(new URL(`../sites/jothamlim/src/content/notes/${id}.md`, import.meta.url));
if (existsSync(file)) {
  console.error(`${id}.md exists already: wait a minute, or add to it.`);
  process.exit(1);
}

// The first line, cut at a word before 56 characters, as the older notes are.
const line = text.split('\n')[0];
const title = line.length <= 60 ? line : `${line.slice(0, 56).replace(/\s+\S*$/, '')}…`;

writeFileSync(file, `---\ntitle: ${JSON.stringify(title)}\ndate: ${now.toISOString()}\n---\n\n${text}\n`);
console.log(file);
