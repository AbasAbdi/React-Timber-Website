const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { once } = require("node:events");

process.env.TIMBER_DB = ":memory:";
process.env.PORT = "3000";
const app = require("./server.js");
const origin = "http://localhost:3000";
let server;
let base;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
});

after(() => server.close());

async function api(path, method = "GET", data) {
  const response = await fetch(base + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}

test("allow the demo client and refuse other browser origins", async () => {
  assert.equal((await api("/customer")).data[0].fName, "Guest");
  const response = await fetch(base + "/customer", {
    headers: { origin: "https://example.org" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("seed stock and retain fields omitted from a partial update", async () => {
  const products = (await api("/product")).data;
  assert.equal(products.length, 32);
  const { prod_id, prod_desc } = products[0];
  const result = await api("/saveProduct/" + prod_id, "PUT", { prod_quantity: 7 });
  assert.equal(result.changes, 1);
  const updated = (await api("/product")).data.find(p => p.prod_id === prod_id);
  assert.equal(updated.prod_quantity, 7);
  assert.equal(updated.prod_desc, prod_desc);
});

test("report the inserted row ID and acknowledge basket removal", async () => {
  const { id } = await api("/basket", "POST", { prod_id: 11, cust_id: 43 });
  assert.equal((await api("/basket")).data[0].bt_id, id);
  assert.equal((await api("/deleteBasket/" + id, "DELETE")).changes, 1);
  assert.deepEqual((await api("/basket")).data, []);
});
