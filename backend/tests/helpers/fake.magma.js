// Server MAGMA palsu untuk tes: menghitung login dan bisa diatur responsnya.
// Tes TIDAK PERNAH memanggil MAGMA asli (login dibatasi 1x/jam).
const http = require("node:http");

const defaultResponse = (n) => ({
  status: 200,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ token: `tok-${n}`, type: "Bearer", days_remaining: 900, expired_at: "2099-01-01 00:00:00" }),
});

const toResponse = (status, body, headers = {}) => {
  const isText = typeof body === "string";
  return {
    status,
    headers: { "Content-Type": isText ? "text/html" : "application/json", ...headers },
    body: isText ? body : JSON.stringify(body),
  };
};

async function startFakeMagma() {
  let logins = 0;
  let override = null;
  let lastQuery = null;
  // GET /api/v2/* dan /api/public/*: respons per path (antrean; respons terakhir dipakai ulang).
  let apiResponses = new Map();
  let apiCalls = [];

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://fake.magma");
    if (req.method === "GET" && /^\/api\/(v2|public)\//.test(url.pathname)) {
      apiCalls.push({
        path: url.pathname,
        authorization: req.headers.authorization,
        query: Object.fromEntries(url.searchParams),
      });
      const queue = apiResponses.get(url.pathname);
      const r = queue?.length > 1 ? queue.shift() : queue?.[0];
      if (!r) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(r.status, r.headers).end(r.body);
      return;
    }
    if (req.method !== "POST" || url.pathname !== "/api/login/stakeholder") {
      res.writeHead(404).end();
      return;
    }
    logins += 1;
    lastQuery = Object.fromEntries(url.searchParams);
    const r = override ?? defaultResponse(logins);
    res.writeHead(r.status, r.headers).end(r.body);
  });

  server.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    get logins() {
      return logins;
    },
    get lastQuery() {
      return lastQuery;
    },
    get apiCalls() {
      return apiCalls;
    },
    setResponse(status, body, headers = {}) {
      override = toResponse(status, body, headers);
    },
    // Dipanggil berulang untuk path yang sama → respons diberikan berurutan.
    setApiResponse(path, status, body, headers = {}) {
      if (!apiResponses.has(path)) apiResponses.set(path, []);
      apiResponses.get(path).push(toResponse(status, body, headers));
    },
    reset() {
      logins = 0;
      override = null;
      lastQuery = null;
      apiResponses = new Map();
      apiCalls = [];
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

module.exports = { startFakeMagma };
