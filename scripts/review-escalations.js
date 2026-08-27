#!/usr/bin/env node
// Human-escalation review CLI — consumer #1 of the escalation queue.
// Talks to the running server's HTTP API, the same way any real support
// tool would (not sharing in-process memory with the server).
//
// Usage:
//   node scripts/review-escalations.js list
//   node scripts/review-escalations.js resolve esc_1 "called the customer back"

const base = process.env.PIPELINE_BASE_URL || "http://localhost:8080";
const [, , cmd, ...args] = process.argv;

async function main() {
  if (cmd === "list") {
    const res = await fetch(`${base}/escalations`);
    const items = await res.json();
    if (items.length === 0) {
      console.log("No open escalations.");
      return;
    }
    for (const item of items) {
      console.log(`${item.id}  [${item.channel}]  sender=${item.senderId}  reason=${item.reason}  since=${new Date(item.createdAt).toISOString()}`);
    }
    return;
  }
  if (cmd === "resolve") {
    const [id, ...noteParts] = args;
    if (!id) {
      console.error("Usage: resolve <id> [note]");
      process.exit(1);
    }
    const res = await fetch(`${base}/escalations/${id}/resolve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: noteParts.join(" ") || null }),
    });
    if (res.status === 404) {
      console.error(`No escalation found with id ${id}`);
      process.exit(1);
    }
    console.log(`Resolved ${id}.`);
    return;
  }
  console.error("Usage: node scripts/review-escalations.js list | resolve <id> [note]");
  process.exit(1);
}

main();
