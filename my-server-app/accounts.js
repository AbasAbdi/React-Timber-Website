const express = require("express");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const db = require("./database.js");

const router = express.Router();
const derive = promisify(scrypt);
const hashOptions = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const digestFormat = /^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{64})$/;
const validCode = code => typeof code === "string" && code.length >= 8 && code.length <= 128;
const normalizeEmail = value => typeof value === "string" ? value.trim().toLowerCase() : "";
const validEmail = value => value.length <= 254 && /^[^@\s]+@[^@\s]+$/.test(value);

async function hashCode(code) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(code, salt, 32, hashOptions);
  return "scrypt-v1:" + salt + ":" + key.toString("hex");
}

async function verifyCode(code, digest) {
  // Only accept accounts created here. Never authenticate old plaintext rows.
  const parsed = digestFormat.exec(digest || "");
  const salt = parsed ? parsed[1] : randomBytes(16).toString("hex");
  const actual = await derive(code, salt, 32, hashOptions);
  return !!parsed && timingSafeEqual(actual, Buffer.from(parsed[2], "hex"));
}

// Local demo sessions expire after 30 minutes and never survive a restart.
const cookieName = "timber.sid";
router.use(session({
  name: cookieName,
  secret: randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", maxAge: 30 * 60 * 1000 },
}));

const limit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const staffNames = ["DeptWomen", "DeptMen", "SalesTeam"];
const staffCode = process.env.TIMBER_STAFF_CODE;
const staffDigest = validCode(staffCode) ? hashCode(staffCode) : null;
const accountByEmail = db.prepare(
  "SELECT cust_id, password FROM customer WHERE lower(email) = ? AND cust_id <> 43"
);
const error = (res, status, message) => res.status(status).json({ error: message });

router.post("/session", limit, async (req, res) => {
  const { user, username, password } = req.body;
  const denied = () => error(res, 401, "Incorrect sign-in details");
  if (!validCode(password)) return denied();
  let identity;
  if (user === "Staff") {
    if (!staffNames.includes(username) || !(await verifyCode(password, await staffDigest))) {
      return denied();
    }
    identity = { staff: username };
  } else if (user === "Customer") {
    const row = accountByEmail.get(normalizeEmail(username));
    if (!(await verifyCode(password, row?.password))) return denied();
    identity = { customerId: row.cust_id };
  } else {
    return denied();
  }
  await promisify(req.session.regenerate.bind(req.session))();
  Object.assign(req.session, identity);
  res.json({ role: identity.staff || "Customer" });
});

router.delete("/session", async (req, res) => {
  await promisify(req.session.destroy.bind(req.session))();
  res.clearCookie(cookieName);
  res.sendStatus(204);
});

router.get("/customer", (req, res) => {
  // Preserve the account view's array interface, but only send the caller's row.
  if (!req.session.customerId) {
    return res.json({ data: [{ cust_id: 43, isLogged: "yes", fName: "Guest",
      staff: req.session.staff || null }] });
  }
  const row = db.prepare(`
    SELECT cust_id, 'yes' AS isLogged, fName, lName, address1, address2, city,
           state, zip, country, card_amount AS demo_balance
      FROM customer WHERE cust_id = ?
  `).get(req.session.customerId);
  res.json({ data: row ? [row] : [] });
});

function customerOnly(req, res, next) {
  if (!req.session.customerId) return error(res, 401, "Please sign in");
  if (req.params.cust_id && String(req.session.customerId) !== req.params.cust_id) {
    return error(res, 403, "Access denied");
  }
  next();
}

function walletAmount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000000;
}

router.post("/customer", limit, async (req, res) => {
  const { fName, lName, phone_number, password, address1, address2, city, state, zip,
    country, demo_balance = 0 } = req.body;
  const email = normalizeEmail(req.body.email);
  if (!fName || !validEmail(email) || !validCode(password) || !walletAmount(demo_balance)) {
    return error(res, 400, "Check your demo email, passphrase and balance");
  }
  const digest = await hashCode(password);
  if (accountByEmail.get(email)) return error(res, 409, "Could not register this email");
  const values = [fName, lName, email, phone_number, digest, address1, address2, city,
    state, zip, country, demo_balance];
  db.prepare(`INSERT INTO customer (isLogged, fName, lName, email, phone_number, password,
    address1, address2, city, state, zip, country, card_amount)
    VALUES ('no', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...values.map(v => v ?? null));
  res.sendStatus(201);
});

router.put("/savePersonal/:cust_id", customerOnly, limit, async (req, res) => {
  const { fName, lName, phone_number, password } = req.body;
  const email = normalizeEmail(req.body.email);
  if (!fName || !validEmail(email) || !validCode(password)) {
    return error(res, 400, "Check your demo email and passphrase");
  }
  const id = req.session.customerId;
  const digest = await hashCode(password);
  const existing = accountByEmail.get(email);
  if (existing && existing.cust_id !== id) return error(res, 409, "Could not update this email");
  db.prepare(`UPDATE customer SET fName=?, lName=?, email=?, phone_number=?, password=?
    WHERE cust_id=?`).run(fName, lName ?? null, email, phone_number ?? null, digest, id);
  res.json({ message: "Profile updated" });
});

router.put("/wallet/:cust_id", customerOnly, (req, res) => {
  const amount = req.body.demo_balance;
  if (!walletAmount(amount)) return error(res, 400, "Invalid demo balance");
  db.prepare("UPDATE customer SET card_amount = ? WHERE cust_id = ?")
    .run(amount, req.session.customerId);
  res.json({ message: "Demo balance updated" });
});

module.exports = { router, customerOnly };
