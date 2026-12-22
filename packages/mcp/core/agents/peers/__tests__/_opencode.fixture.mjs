/**
 * @module test/core/agents/peers/opencode-fixture
 *
 * The fake OpenCode runtime: sessions in memory, ids remembered, and a 409 when a
 * prompt id is reused. Test support, kept apart so the cases stay readable.
 */

import { createServer } from "node:http";

/** The fake runtime: sessions in memory, ids remembered, 409 on reuse. */
export async function fakeRuntime() {
  const state = {
    rows: [
      {
        id: "ses_parent",
        title: "Video Engine",
        location: { directory: "/projects/a" },
        time: { busy: 2, idle: 1 },
        metadata: { intercom: { chat: "video-engine", role: "backend" } },
      },
      { id: "ses_sub", title: "Video Engine", parentID: "ses_parent", location: { directory: "/projects/a" }, time: {} },
      { id: "ses_twin_a", title: "Twin", location: { directory: "/projects/a" }, time: {} },
      { id: "ses_twin_b", title: "Twin", location: { directory: "/projects/a" }, time: {} },
    ],
    prompts: new Map(),
    interrupted: [],
    posts: [],
  };

  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const send = (status, body) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    const path = url.pathname;

    if (request.method === "GET" && path === "/api/session") {
      const directory = url.searchParams.get("directory");
      send(200, { data: directory === null ? state.rows : state.rows.filter((row) => row.location?.directory === directory) });

      return;
    }

    if (request.method === "POST" && path === "/api/session") {
      let body = "";

      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        const created = JSON.parse(body);
        state.rows.push({ id: created.id, title: created.title, location: created.location, time: {}, metadata: created.metadata });
        send(200, { data: { id: created.id } });
      });

      return;
    }

    if (request.method === "GET" && path === "/api/session/active") {
      send(200, { data: { ses_parent: { type: "running" } } });

      return;
    }

    if (request.method === "GET" && path.endsWith("/permission")) {
      send(200, { data: [{ id: "per_1", sessionId: "ses_parent", type: "edit", title: "Write docs/analysis/intercom.md" }] });

      return;
    }

    if (request.method === "GET" && path.startsWith("/api/session/ses_")) {
      const row = state.rows.find((candidate) => candidate.id === decodeURIComponent(path.slice("/api/session/".length)));

      send(row ? 200 : 404, row ? { data: row } : { error: "not found" });

      return;
    }

    if (request.method === "POST" && path.endsWith("/interrupt")) {
      state.interrupted.push(decodeURIComponent(path.split("/", 4)[3]));
      send(200, { data: {} });

      return;
    }

    if (request.method === "POST" && path.endsWith("/prompt")) {
      let body = "";

      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        const prompt = JSON.parse(body);

        state.posts.push({ method: request.method, path, body: prompt });

        // The real server validates the id shape before it looks at anything else.
        if (typeof prompt.id !== "string" || !prompt.id.startsWith("msg_")) {
          send(400, { error: 'Expected a string starting with "msg_"' });

          return;
        }

        if (state.prompts.has(prompt.id)) {
          send(409, { error: "prompt id already used" });

          return;
        }

        state.prompts.set(prompt.id, prompt);
        send(200, { data: { id: prompt.id, delivery: prompt.delivery, resume: prompt.resume } });
      });

      return;
    }

    send(404, { error: `no route for ${request.method} ${path}` });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const { port } = server.address();

  return { state, baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}
