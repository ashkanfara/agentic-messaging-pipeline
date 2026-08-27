import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/server/index.js";

async function withServer(envOverrides, fn) {
  const { app, logger } = await buildApp({ env: { LLM_PROVIDER: "mock", ENABLE_RAG: "true", ...envOverrides } });
  const server = app.listen(0);
  const port = server.address().port;
  try {
    await fn(`http://127.0.0.1:${port}`, logger);
  } finally {
    server.close();
  }
}

test("GET /healthz returns ok", async () => {
  await withServer({}, async (base) => {
    const res = await fetch(`${base}/healthz`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
  });
});

test("POST /webhook rejects a malformed body", async () => {
  await withServer({}, async (base) => {
    const res = await fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "1" }),
    });
    assert.equal(res.status, 400);
  });
});

test("POST /webhook answers a factual question grounded in the catalogue when RAG is enabled", async () => {
  await withServer({ ENABLE_RAG: "true" }, async (base) => {
    const res = await fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "1", senderId: "u1", channel: "dm", text: "how much is the payment plan" }),
    });
    const body = await res.json();
    assert.equal(body.outcome, "replied");
    assert.match(body.replyText, /\$240/);
  });
});

test("POST /webhook does not ground factual answers when RAG is disabled", async () => {
  await withServer({ ENABLE_RAG: "false" }, async (base) => {
    const res = await fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "1", senderId: "u1", channel: "dm", text: "how much is the payment plan" }),
    });
    const body = await res.json();
    assert.equal(body.outcome, "replied");
    assert.doesNotMatch(body.replyText, /\$240/);
  });
});

test("GET /metrics reflects handled requests", async () => {
  await withServer({}, async (base) => {
    await fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "1", senderId: "u1", channel: "dm", text: "hi there" }),
    });
    const res = await fetch(`${base}/metrics`);
    const body = await res.json();
    assert.equal(body.total, 1);
  });
});
