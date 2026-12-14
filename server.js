import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(path.join(__dirname, "raseed.db"));

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'مكتمل',
    amount REAL NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income','expense','investment'))
  );
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER,
    name TEXT NOT NULL,
    initial TEXT NOT NULL,
    type TEXT NOT NULL,
    value REAL NOT NULL DEFAULT 0,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'نشط'
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    initial TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'نشط'
  );
  CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    value REAL NOT NULL,
    change REAL NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER,
    name TEXT NOT NULL,
    period TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'مدير النظام',
    phone TEXT,
    company TEXT,
    avatar TEXT,
    status TEXT NOT NULL DEFAULT 'نشط',
    created_at TEXT NOT NULL,
    tenant_id INTEGER,
    owner_account_id INTEGER REFERENCES accounts(id)
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE CASCADE
  );
`);

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some(item => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("transactions", "tenant_id", "INTEGER");
ensureColumn("customers", "tenant_id", "INTEGER");
ensureColumn("assets", "tenant_id", "INTEGER");
ensureColumn("reports", "tenant_id", "INTEGER");
ensureColumn("accounts", "tenant_id", "INTEGER");
ensureColumn("accounts", "owner_account_id", "INTEGER REFERENCES accounts(id)");

const count = db.prepare("SELECT COUNT(*) AS count FROM transactions").get().count;
if (!count) {
  db.prepare("INSERT INTO transactions (name,category,date,status,amount,type) VALUES (?,?,?,?,?,?)").run("دفعة من عميل شركة النور","مبيعات","14 ديسمبر 2026","مكتمل",24500,"income");
  db.prepare("INSERT INTO transactions (name,category,date,status,amount,type) VALUES (?,?,?,?,?,?)").run("اشتراك الخادم السحابي","تشغيل","13 ديسمبر 2026","مكتمل",3200,"expense");
  db.prepare("INSERT INTO transactions (name,category,date,status,amount,type) VALUES (?,?,?,?,?,?)").run("استثمار سندات حكومية","استثمار","12 ديسمبر 2026","قيد التنفيذ",50000,"investment");
  db.prepare("INSERT INTO transactions (name,category,date,status,amount,type) VALUES (?,?,?,?,?,?)").run("عوائد صناديق الاستثمار","استثمارات","11 ديسمبر 2026","مكتمل",18500,"income");
  db.prepare("INSERT INTO transactions (name,category,date,status,amount,type) VALUES (?,?,?,?,?,?)").run("رواتب الفريق","تشغيل","10 ديسمبر 2026","مكتمل",42800,"expense");
}
if (!db.prepare("SELECT COUNT(*) AS count FROM customers").get().count) {
  db.prepare("INSERT INTO customers (name,initial,type,value,date,status) VALUES (?,?,?,?,?,?)").run("شركة النور للاستثمار","ن","شركة",842500,"اليوم، 10:24 ص","نشط");
  db.prepare("INSERT INTO customers (name,initial,type,value,date,status) VALUES (?,?,?,?,?,?)").run("أحمد محمود","أ","فرد",326200,"أمس، 3:45 م","نشط");
  db.prepare("INSERT INTO customers (name,initial,type,value,date,status) VALUES (?,?,?,?,?,?)").run("مجموعة الأمل","أ","شركة",1124800,"12 ديسمبر","نشط");
  db.prepare("INSERT INTO customers (name,initial,type,value,date,status) VALUES (?,?,?,?,?,?)").run("سارة علي","س","فرد",198600,"10 ديسمبر","معلق");
}
if (!db.prepare("SELECT COUNT(*) AS count FROM users").get().count) {
  db.prepare("INSERT INTO users (name,initial,email,role,status) VALUES (?,?,?,?,?)").run("يوسف أحمد","ي","youssef@raseed.com","مدير النظام","نشط");
  db.prepare("INSERT INTO users (name,initial,email,role,status) VALUES (?,?,?,?,?)").run("مريم حسن","م","mariam@raseed.com","محاسب","نشط");
  db.prepare("INSERT INTO users (name,initial,email,role,status) VALUES (?,?,?,?,?)").run("عمر خالد","ع","omar@raseed.com","مدير محفظة","نشط");
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

if (!db.prepare("SELECT COUNT(*) AS count FROM accounts").get().count) {
  const demo = hashPassword("Raseed@123");
  db.prepare("INSERT INTO accounts (name,email,password_hash,password_salt,role,phone,company,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .run("يوسف أحمد","youssef@raseed.com",demo.hash,demo.salt,"مدير النظام","+20 100 123 4567","RASEED","نشط",new Date().toISOString());
}

db.prepare("UPDATE accounts SET tenant_id = id WHERE tenant_id IS NULL AND owner_account_id IS NULL").run();
const defaultTenant = db.prepare("SELECT tenant_id FROM accounts WHERE email = ?").get("youssef@raseed.com")?.tenant_id;
if (defaultTenant) {
  for (const table of ["transactions", "customers", "assets", "reports"]) {
    db.prepare(`UPDATE ${table} SET tenant_id = ? WHERE tenant_id IS NULL`).run(defaultTenant);
  }
}

function accountPermissions(account) {
  const isAdmin = !account.owner_account_id || account.role === "مدير الحساب";
  if (isAdmin) return { admin: true, transactions: true, customers: true, portfolio: true, reports: true };
  if (account.role === "محاسب") return { admin: false, transactions: true, customers: true, portfolio: false, reports: true };
  if (account.role === "مدير محفظة") return { admin: false, transactions: false, customers: true, portfolio: true, reports: true };
  if (account.role === "قراءة فقط") return { admin: false, transactions: true, customers: true, portfolio: true, reports: true };
  return { admin: false, transactions: false, customers: false, portfolio: false, reports: false };
}

function canModify(account, area) {
  if (!account.owner_account_id || account.role === "مدير الحساب") return true;
  if (account.role === "محاسب") return ["transactions", "customers", "reports"].includes(area);
  if (account.role === "مدير محفظة") return area === "portfolio";
  return false;
}

function publicAccount(account) {
  if (!account) return null;
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    phone: account.phone,
    company: account.company,
    avatar: account.avatar,
    status: account.status,
    created_at: account.created_at,
    tenant_id: account.tenant_id,
    owner_account_id: account.owner_account_id,
    permissions: accountPermissions(account)
  };
}

function getCookie(req, name) {
  const match = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

function currentAccount(req) {
  const token = getCookie(req, "raseed_session");
  if (!token) return null;
  const session = db.prepare("SELECT * FROM sessions WHERE token = ?").get(token);
  if (!session || new Date(session.expires_at).getTime() <= Date.now()) {
    if (session) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  const account = db.prepare("SELECT id,name,email,role,phone,company,avatar,status,created_at,tenant_id,owner_account_id FROM accounts WHERE id = ?").get(session.account_id);
  return account?.status === "نشط" ? account : null;
}

function createSession(accountId, res) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (token,account_id,expires_at) VALUES (?,?,?)").run(token, accountId, expires);
  res.setHeader("Set-Cookie", `raseed_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${7 * 24 * 60 * 60}`);
  return token;
}

function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

async function body(req) {
  let text = "";
  for await (const chunk of req) text += chunk;
  return text ? JSON.parse(text) : {};
}

function rows(table) {
  return db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all();
}

function can(account, permission) {
  return accountPermissions(account)[permission] === true;
}

function ownerId(account) {
  return account.owner_account_id || account.id;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (url.pathname === "/api/auth/me" && req.method === "GET") {
      const account = currentAccount(req);
      return account ? json(res, 200, { account: publicAccount(account) }) : json(res, 401, { error: "غير مسجل الدخول" });
    }
    if (url.pathname === "/api/auth/register" && req.method === "POST") {
      const data = await body(req);
      const name = String(data.name || "").trim();
      const email = String(data.email || "").trim().toLowerCase();
      const password = String(data.password || "");
      if (name.length < 2) return json(res, 400, { error: "الاسم مطلوب" });
      if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: "البريد الإلكتروني غير صالح" });
      if (password.length < 8) return json(res, 400, { error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" });
      if (db.prepare("SELECT id FROM accounts WHERE email = ?").get(email)) return json(res, 409, { error: "هذا البريد مسجل بالفعل" });
      const { salt, hash } = hashPassword(password);
      const result = db.prepare("INSERT INTO accounts (name,email,password_hash,password_salt,role,phone,company,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)")
        .run(name,email,hash,salt,"مدير النظام",data.phone || "",data.company || "", "نشط",new Date().toISOString());
      db.prepare("UPDATE accounts SET tenant_id = ? WHERE id = ?").run(Number(result.lastInsertRowid), Number(result.lastInsertRowid));
      createSession(Number(result.lastInsertRowid), res);
      const account = db.prepare("SELECT id,name,email,role,phone,company,avatar,status,created_at,tenant_id,owner_account_id FROM accounts WHERE id = ?").get(result.lastInsertRowid);
      return json(res, 201, { account: publicAccount(account) });
    }
    if (url.pathname === "/api/auth/login" && req.method === "POST") {
      const data = await body(req);
      const email = String(data.email || "").trim().toLowerCase();
      const password = String(data.password || "");
      const stored = db.prepare("SELECT * FROM accounts WHERE email = ?").get(email);
      if (!stored || stored.status !== "نشط" || !verifyPassword(password, stored.password_salt, stored.password_hash)) return json(res, 401, { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
      createSession(stored.id, res);
      const account = db.prepare("SELECT id,name,email,role,phone,company,avatar,status,created_at,tenant_id,owner_account_id FROM accounts WHERE id = ?").get(stored.id);
      return json(res, 200, { account: publicAccount(account) });
    }
    if (url.pathname === "/api/auth/logout" && req.method === "POST") {
      const token = getCookie(req, "raseed_session");
      if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
      res.setHeader("Set-Cookie", "raseed_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0");
      return json(res, 200, { ok: true });
    }
    if (url.pathname === "/api/account" && req.method === "PUT") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      const data = await body(req);
      const name = String(data.name || account.name).trim();
      const phone = String(data.phone ?? account.phone ?? "").trim();
      const company = String(data.company ?? account.company ?? "").trim();
      db.prepare("UPDATE accounts SET name=?,phone=?,company=? WHERE id=?").run(name,phone,company,account.id);
      if (data.password) {
        if (String(data.password).length < 8) return json(res, 400, { error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" });
        const { salt, hash } = hashPassword(String(data.password));
        db.prepare("UPDATE accounts SET password_hash=?,password_salt=? WHERE id=?").run(hash,salt,account.id);
      }
      const updated = db.prepare("SELECT id,name,email,role,phone,company,avatar,status,created_at,tenant_id,owner_account_id FROM accounts WHERE id = ?").get(account.id);
      return json(res, 200, { account: publicAccount(updated) });
    }
    if (url.pathname === "/api/health") return json(res, 200, { status: "ok", database: "sqlite", file: "raseed.db" });
    if (url.pathname === "/api/transactions" && req.method === "GET") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "transactions")) return json(res, 403, { error: "لا تملك صلاحية عرض الحركات" });
      return json(res, 200, db.prepare("SELECT * FROM transactions WHERE tenant_id = ? ORDER BY id DESC").all(account.tenant_id));
    }
    if (url.pathname === "/api/transactions" && req.method === "POST") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!canModify(account, "transactions")) return json(res, 403, { error: "لا تملك صلاحية إضافة الحركات" });
      const data = await body(req);
      if (!data.name || !data.amount) return json(res, 400, { error: "اسم الحركات والمبلغ مطلوبان" });
      const result = db.prepare("INSERT INTO transactions (tenant_id,name,category,date,status,amount,type) VALUES (?,?,?,?,?,?,?)")
        .run(account.tenant_id, data.name, data.category || "نثريات", data.date || "14 ديسمبر 2026", data.status || "مكتمل", Number(data.amount), data.type || "expense");
      return json(res, 201, db.prepare("SELECT * FROM transactions WHERE id = ?").get(result.lastInsertRowid));
    }
    if (url.pathname === "/api/customers" && req.method === "GET") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "customers")) return json(res, 403, { error: "لا تملك صلاحية عرض العملاء" });
      return json(res, 200, db.prepare("SELECT * FROM customers WHERE tenant_id = ? ORDER BY id DESC").all(account.tenant_id));
    }
    if (url.pathname === "/api/customers" && req.method === "POST") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!canModify(account, "customers")) return json(res, 403, { error: "لا تملك صلاحية إضافة العملاء" });
      const data = await body(req);
      const name = String(data.name || "").trim();
      if (!name) return json(res, 400, { error: "اسم العميل مطلوب" });
      const result = db.prepare("INSERT INTO customers (tenant_id,name,initial,type,value,date,status) VALUES (?,?,?,?,?,?,?)")
        .run(account.tenant_id, name, [...name][0] || "ع", data.type || "فرد", Number(data.value || 0), data.date || "اليوم", data.status || "نشط");
      return json(res, 201, db.prepare("SELECT * FROM customers WHERE id = ?").get(result.lastInsertRowid));
    }
    if (url.pathname === "/api/staff" && req.method === "GET") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "admin")) return json(res, 403, { error: "إدارة الموظفين متاحة لمدير الحساب فقط" });
      const staff = db.prepare("SELECT id,name,substr(name,1,1) AS initial,email,role,status,created_at FROM accounts WHERE tenant_id = ? AND owner_account_id = ? ORDER BY id DESC").all(account.tenant_id, ownerId(account));
      return json(res, 200, staff);
    }
    if (url.pathname === "/api/staff" && req.method === "POST") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "admin") || account.owner_account_id) return json(res, 403, { error: "إضافة الموظفين متاحة لمالك الحساب فقط" });
      const data = await body(req);
      const name = String(data.name || "").trim();
      const email = String(data.email || "").trim().toLowerCase();
      const role = String(data.role || "قراءة فقط");
      const allowedRoles = ["مدير الحساب", "محاسب", "مدير محفظة", "قراءة فقط"];
      if (name.length < 2) return json(res, 400, { error: "اسم الموظف مطلوب" });
      if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: "البريد الإلكتروني غير صالح" });
      if (!allowedRoles.includes(role)) return json(res, 400, { error: "الدور الوظيفي غير صالح" });
      if (db.prepare("SELECT id FROM accounts WHERE email = ?").get(email)) return json(res, 409, { error: "هذا البريد مسجل بالفعل" });
      const temporaryPassword = randomBytes(9).toString("base64url");
      const credentials = hashPassword(temporaryPassword);
      const result = db.prepare("INSERT INTO accounts (name,email,password_hash,password_salt,role,status,created_at,tenant_id,owner_account_id) VALUES (?,?,?,?,?,?,?,?,?)")
        .run(name,email,credentials.hash,credentials.salt,role,"نشط",new Date().toISOString(),account.tenant_id,account.id);
      const employee = db.prepare("SELECT id,name,substr(name,1,1) AS initial,email,role,status,created_at FROM accounts WHERE id = ?").get(result.lastInsertRowid);
      return json(res, 201, { employee, temporary_password: temporaryPassword });
    }
    const staffStatusMatch = url.pathname.match(/^\/api\/staff\/(\d+)$/);
    if (staffStatusMatch && req.method === "PATCH") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "admin") || account.owner_account_id) return json(res, 403, { error: "إدارة الموظفين متاحة لمالك الحساب فقط" });
      const data = await body(req);
      if (!["نشط", "موقوف"].includes(data.status)) return json(res, 400, { error: "الحالة غير صالحة" });
      const employee = db.prepare("SELECT id FROM accounts WHERE id = ? AND tenant_id = ? AND owner_account_id = ?")
        .get(Number(staffStatusMatch[1]), account.tenant_id, account.id);
      if (!employee) return json(res, 404, { error: "الموظف غير موجود" });
      db.prepare("UPDATE accounts SET status = ? WHERE id = ?").run(data.status, employee.id);
      if (data.status !== "نشط") db.prepare("DELETE FROM sessions WHERE account_id = ?").run(employee.id);
      return json(res, 200, { ok: true, status: data.status });
    }
    if (url.pathname === "/api/assets" && req.method === "GET") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "portfolio")) return json(res, 403, { error: "لا تملك صلاحية عرض المحفظة" });
      return json(res, 200, db.prepare("SELECT * FROM assets WHERE tenant_id = ? ORDER BY id DESC").all(account.tenant_id));
    }
    if (url.pathname === "/api/assets" && req.method === "POST") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!canModify(account, "portfolio")) return json(res, 403, { error: "لا تملك صلاحية تعديل المحفظة" });
      const data = await body(req);
      if (!data.name || !data.value) return json(res, 400, { error: "اسم الأصل والقيمة مطلوبان" });
      const result = db.prepare("INSERT INTO assets (tenant_id,name,category,value,change) VALUES (?,?,?,?,?)")
        .run(account.tenant_id, data.name, data.category || "أصول", Number(data.value), Number(data.change || 0));
      return json(res, 201, db.prepare("SELECT * FROM assets WHERE id = ?").get(result.lastInsertRowid));
    }
    if (url.pathname === "/api/reports" && req.method === "GET") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!can(account, "reports")) return json(res, 403, { error: "لا تملك صلاحية عرض التقارير" });
      return json(res, 200, db.prepare("SELECT * FROM reports WHERE tenant_id = ? ORDER BY id DESC").all(account.tenant_id));
    }
    if (url.pathname === "/api/reports" && req.method === "POST") {
      const account = currentAccount(req);
      if (!account) return json(res, 401, { error: "غير مسجل الدخول" });
      if (!canModify(account, "reports")) return json(res, 403, { error: "لا تملك صلاحية إنشاء التقارير" });
      const data = await body(req);
      if (!data.name) return json(res, 400, { error: "اسم التقرير مطلوب" });
      const result = db.prepare("INSERT INTO reports (tenant_id,name,period,created_at) VALUES (?,?,?,?)")
        .run(account.tenant_id, data.name, data.period || "الشهر الحالي", new Date().toISOString());
      return json(res, 201, db.prepare("SELECT * FROM reports WHERE id = ?").get(result.lastInsertRowid));
    }

    let relative = decodeURIComponent(url.pathname === "/" ? "index.html" : url.pathname.slice(1));
    const file = path.resolve(__dirname, relative);
    if (!file.startsWith(__dirname)) return json(res, 403, { error: "Forbidden" });
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return json(res, 404, { error: "Not found" });
    const ext = path.extname(file);
    const types = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".png": "image/png", ".svg": "image/svg+xml" };
    res.writeHead(200, { "Content-Type": (types[ext] || "application/octet-stream") + "; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    json(res, 500, { error: error.message });
  }
});

server.listen(4173, "127.0.0.1", () => console.log("RASEED running at http://127.0.0.1:4173"));
