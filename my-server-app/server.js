var express = require("express");
var cors = require("cors");
var db = require("./database.js");

const { router: accounts, customerOnly } = require("./accounts.js");
var app = express();
const HTTP_PORT = 8080;
const clientPort = Number(process.env.PORT || 3000);
const origins = [`http://localhost:${clientPort}`, `http://127.0.0.1:${clientPort}`];

// Reject requests from other sites before handling any data or mutations.
app.use((req, res, next) => {
  const origin = req.get("Origin");
  if (!["localhost", "127.0.0.1"].includes(req.hostname) ||
      (origin && !origins.includes(origin))) {
    return res.sendStatus(403);
  }
  res.set("Cache-Control", "no-store");
  next();
});
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json({ limit: "16kb" }));
app.use((req, res, next) => {
  if (["POST", "PUT"].includes(req.method)) {
    if (!req.is("application/json") || !req.body || typeof req.body !== "object") {
      return res.sendStatus(415);
    }
    if (Object.keys(req.body).some(key => /^(card_|expir_)/i.test(key))) {
      return res.status(400).json({ error: "This demo does not accept card details" });
    }
  }
  next();
});
app.use(accounts);

if (require.main === module) {
  app.listen(HTTP_PORT, "127.0.0.1", () => {
    console.log(`Timber API listening on http://127.0.0.1:${HTTP_PORT}`);
  });
}

// Root endpoint
app.get("/", (req, res, next) => {
  res.json({ message: "Ok. Server is running." });
});

// List all the sale information
app.get("/sale", (req, res, next) => {
  if (req.session.staff !== "SalesTeam") return res.sendStatus(403);
  let sql = `SELECT * FROM sale`;
  var params = [];
  db.all(sql, params, (err, rows) => {
    if (err) {
      res.status(400).json({ error: "Unable to read records" });
      return;
    }
    res.json({
      data: rows,
    });
  });
});

// Show only the current customer’s basket
app.get("/basket", customerOnly, (req, res, next) => {
  let sql = `SELECT * FROM basket WHERE cust_id = ?`;
  var params = [req.session.customerId];
  db.all(sql, params, (err, rows) => {
    if (err) {
      res.status(400).json({ error: "Unable to read records" });
      return;
    }
    res.json({
      data: rows,
    });
  });
});

// Listing all the products information
app.get("/product", (req, res, next) => {
  let sql = `SELECT * FROM product`;
  var params = [];
  db.all(sql, params, (err, rows) => {
    if (err) {
      res.status(400).json({ error: "Unable to read records" });
      return;
    }
    res.json({
      data: rows,
    });
  });
});

// Adding new basket information into the database
app.post("/basket/", customerOnly, (req, res, next) => {
  var errors = [];
  if (!req.body.prod_id) {
    errors.push("Product ID not specified");
  }
  if (errors.length) {
    res.status(400).json({ error: errors.join(",") });
    return;
  }

  var data = {
    bt_img: req.body.bt_img,
    bt_name: req.body.bt_name,
    prod_id: req.body.prod_id,
    cust_id: req.session.customerId,
    bt_size: req.body.bt_size,
    bt_quantity: req.body.bt_quantity,
    bt_price: req.body.bt_price,
    bt_delivery: req.body.bt_delivery,
    bt_oldq: req.body.bt_oldq,
    prod_cost: req.body.prod_cost,
  };
  var sql =
    "INSERT INTO basket(bt_img, bt_name, prod_id, cust_id, bt_size, bt_quantity, bt_price, bt_delivery, bt_oldq, prod_cost) VALUES (?,?,?,?,?,?,?,?,?,?)";
  var params = [
    data.bt_img,
    data.bt_name,
    data.prod_id,
    data.cust_id,
    data.bt_size,
    data.bt_quantity,
    data.bt_price,
    data.bt_delivery,
    data.bt_oldq,
    data.prod_cost,
  ];

  db.run(sql, params, function (err, result) {
    if (err) {
      res.status(400).json({ error: "Invalid record" });
      return;
    }
    res.json({
      message: "success",
      id: this.lastID,
    });
  });
});

// Adding new sale information into the database
app.post("/sale/", customerOnly, (req, res, next) => {
  var errors = [];
  if (!req.body.prod_name) {
    errors.push("Product name not specified");
  }
  if (errors.length) {
    res.status(400).json({ error: errors.join(",") });
    return;
  }

  var data = {
    prod_name: req.body.prod_name,
    cust_name: req.body.cust_name,
    t_quantity: req.body.t_quantity,
    t_cost: req.body.t_cost,
    t_price: req.body.t_price,
    profit: req.body.profit,
  };
  var sql =
    "INSERT INTO sale(prod_name, cust_name, t_quantity, t_cost, t_price, profit) VALUES (?,?,?,?,?,?)";
  var params = [
    data.prod_name,
    data.cust_name,
    data.t_quantity,
    data.t_cost,
    data.t_price,
    data.profit,
  ];

  db.run(sql, params, function (err, result) {
    if (err) {
      res.status(400).json({ error: "Invalid record" });
      return;
    }
    res.json({
      message: "success",
      id: this.lastID,
    });
  });
});

// updating the product quantity
// we use COALESCE function to keep the current value if there is no new value (null)
app.put("/updateProduct/:prod_id", customerOnly, (req, res, next) => {
  var data = {
    prod_quantity: req.body.prod_quantity,
  };
  db.run(
    `UPDATE product set 
    prod_quantity = COALESCE(?,prod_quantity) 
           WHERE prod_id = ?`,
    [data.prod_quantity, req.params.prod_id],
    function (err, result) {
      if (err) {
        res.status(400).json({ error: "Invalid record" });
        return;
      }
      res.json({
        message: "success",
        changes: this.changes,
      });
    }
  );
});

// updating the product table
// we use COALESCE function to keep the current value if there is no new value (null)
app.put("/saveProduct/:prod_id", (req, res, next) => {
  const owner = db.prepare("SELECT prod_gender FROM product WHERE prod_id = ?").get(req.params.prod_id);
  if (!owner || req.session.staff !== (owner.prod_gender === "Female" ? "DeptWomen" : "DeptMen")) {
    return res.sendStatus(403);
  }
  var data = {
    prod_img: req.body.prod_img,
    prod_name: req.body.prod_name,
    prod_desc: req.body.prod_desc,
    prod_quantity: req.body.prod_quantity,
    old_price: req.body.old_price,
    current_price: req.body.current_price,
  };
  db.run(
    `UPDATE product set 
    prod_img = COALESCE(?,prod_img),
    prod_name = COALESCE(?,prod_name),
    prod_desc = COALESCE(?,prod_desc),
    prod_quantity = COALESCE(?,prod_quantity), 
    old_price = COALESCE(?,old_price),
    current_price = COALESCE(?,current_price)
           WHERE prod_id = ?`,
    [
      data.prod_img,
      data.prod_name,
      data.prod_desc,
      data.prod_quantity,
      data.old_price,
      data.current_price,
      req.params.prod_id,
    ],
    function (err, result) {
      if (err) {
        res.status(400).json({ error: "Invalid record" });
        return;
      }
      res.json({
        message: "success",
        changes: this.changes,
      });
    }
  );
});

// updating the customers shipping information
// we use COALESCE function to keep the current value if there is no new value (null)
app.put("/saveAddress/:cust_id", customerOnly, (req, res, next) => {
  var data = {
    address1: req.body.address1,
    address2: req.body.address2,
    city: req.body.city,
    state: req.body.state,
    zip: req.body.zip,
    country: req.body.country,
  };
  db.run(
    `UPDATE customer set 
    address1 = COALESCE(?,address1),
    address2 = COALESCE(?,address2),
    city = COALESCE(?,city), 
    state = COALESCE(?,state),
    zip = COALESCE(?,zip),
    country = COALESCE(?,country)
           WHERE cust_id = ?`,
    [
      data.address1,
      data.address2,
      data.city,
      data.state,
      data.zip,
      data.country,
      req.params.cust_id,
    ],
    function (err, result) {
      if (err) {
        res.status(400).json({ error: "Invalid record" });
        return;
      }
      res.json({
        message: "success",
        changes: this.changes,
      });
    }
  );
});

// deleting a basket from the database
app.delete("/deleteBasket/:bt_id", customerOnly, (req, res, next) => {
  db.run(`DELETE FROM basket WHERE bt_id=? AND cust_id=?`, [req.params.bt_id, req.session.customerId],
    function (err, result) {
      if (err) {
        res.status(400).json({ error: "Invalid record" });
        return;
      }
      res.json({ message: "deleted", changes: this.changes });
    }
  );
});

// Default response for any other request
app.use(function (req, res) {
  res.sendStatus(404);
});

// Avoid including request bodies or database errors in responses and logs.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.status === 400 ? 400 : 500).json({ error: "Request failed" });
});

module.exports = app;
