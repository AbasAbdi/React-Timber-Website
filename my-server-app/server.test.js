const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");

process.env.TIMBER_DB = ":memory:";
process.env.PORT = "3000";
const makeCode = () => randomBytes(16).toString("hex");
process.env.TIMBER_STAFF_CODE = makeCode();
const app = require("./server.js");
const db = require("./database.js");
const origin = "http://localhost:3000";
let server;
let base;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
});

after(() => server.close());

async function api(path, { method = "GET", data, cookie = "", status = 200 } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal(response.status, status, method + " " + path);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.text();
  assert.doesNotMatch(body, /password|scrypt-v1|card_|expir_/i);
  if (data?.password) assert.ok(!body.includes(data.password));
  return {
    ...(body.startsWith("{") ? JSON.parse(body) : {}),
    session: response.headers.get("set-cookie"),
  };
}

async function login(username, password, user = "Customer") {
  const { session } = await api("/session", { method: "POST", data: { username, password, user } });
  assert.match(session, /HttpOnly/i);
  assert.match(session, /SameSite=Strict/i);
  return session.split(";")[0];
}

async function register(email, password) {
  await api("/customer", {
    method: "POST",
    data: { email, password, fName: "Test", demo_balance: 800 },
    status: 201,
  });
}

test("only allow the demo browser origin", async () => {
  assert.equal((await api("/customer")).data[0].fName, "Guest");
  const response = await fetch(base + "/customer", {
    headers: { origin: "https://example.org" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("store salted passphrases and keep demo credentials and card fields private", async () => {
  const email = "one@example.invalid";
  const password = makeCode();
  await register(email, password);
  await register("two@example.invalid", password);
  const rows = db.prepare("SELECT password, card_num, card_cvs FROM customer WHERE cust_id != 43").all();
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0].password, rows[1].password);
  for (const row of rows) {
    assert.match(row.password, /^scrypt-v1:/);
    assert.equal(row.card_num, null);
    assert.equal(row.card_cvs, null);
  }
  await api("/customer", { method: "POST", data: { card_num: "unused" }, status: 400 });
  await api("/session", { method: "POST", data: { username: email, password: makeCode(), user: "Customer" }, status: 401 });
  const cookie = await login(email, password);
  const { data } = await api("/customer", { cookie });
  assert.equal(data.length, 1);
  assert.equal(data[0].demo_balance, 800);
  const id = data[0].cust_id;
  await api("/wallet/" + (id + 1), { cookie, method: "PUT", data: { demo_balance: 1 }, status: 403 });
  await api("/wallet/" + id, { cookie, method: "PUT", data: { demo_balance: 10 } });
  assert.equal((await api("/customer", { cookie })).data[0].demo_balance, 10);
  const updated = makeCode();
  await api("/savePersonal/" + id, { cookie, method: "PUT", data: { email, fName: "Test", password: updated } });
  await api("/session", { method: "DELETE", cookie, status: 204 });
  assert.equal((await api("/customer", { cookie })).data[0].fName, "Guest");
  await login(email, updated);
});

test("ignore legacy plaintext rows and persisted login flags", async () => {
  const email = "legacy@example.invalid";
  const password = makeCode();
  db.prepare("INSERT INTO customer (isLogged, email, password) VALUES ('yes', ?, ?)").run(email, password);
  const { data } = await api("/customer");
  assert.equal(data.length, 1);
  assert.equal(data[0].fName, "Guest");
  await api("/session", { method: "POST", data: { username: email, password, user: "Customer" }, status: 401 });
});

test("reserve catalogue editing for staff while keeping product reads public", async () => {
  const products = (await api("/product")).data;
  assert.equal(products.length, 32);
  const { prod_id, prod_desc } = products[0];
  const change = { method: "PUT", data: { prod_quantity: 7 } };
  await api("/saveProduct/" + prod_id, { ...change, status: 403 });
  const cookie = await login("DeptWomen", process.env.TIMBER_STAFF_CODE, "Staff");
  const result = await api("/saveProduct/" + prod_id, { ...change, cookie });
  assert.equal(result.changes, 1);
  const updated = (await api("/product")).data.find(p => p.prod_id === prod_id);
  assert.equal(updated.prod_quantity, 7);
  assert.equal(updated.prod_desc, prod_desc);
});

test("scope basket reads and writes to the signed-in account", async () => {
  const password = makeCode();
  const email = "basket@example.invalid";
  await register(email, password);
  const cookie = await login(email, password);
  await api("/basket", { status: 401 });
  const { id } = await api("/basket", { cookie, method: "POST", data: { prod_id: 11, cust_id: 43 } });
  const { data } = await api("/basket", { cookie });
  assert.equal(data[0].bt_id, id);
  assert.notEqual(data[0].cust_id, 43);
  assert.equal((await api("/deleteBasket/" + id, { cookie, method: "DELETE" })).changes, 1);
  assert.deepEqual((await api("/basket", { cookie })).data, []);
});
