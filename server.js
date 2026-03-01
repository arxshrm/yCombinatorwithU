const express = require("express");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, "venture_swipe.db");
const UPLOADS_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error("Failed to open SQLite database:", err.message);
  }
});

db.run(`PRAGMA journal_mode = WAL`);
db.run(`PRAGMA busy_timeout = 5000`);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('startup', 'investor')),
      created_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS startup_profiles (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      stage TEXT NOT NULL,
      funding_needed INTEGER NOT NULL,
      tags TEXT NOT NULL,
      location_label TEXT,
      location_lat REAL,
      location_lng REAL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS startup_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_user_id TEXT NOT NULL,
      media_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (startup_user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS investor_profiles (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      focus_tags TEXT NOT NULL,
      location_label TEXT,
      location_lat REAL,
      location_lng REAL,
      profile_photo_url TEXT,
      is_angel_public INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS startup_founders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startup_user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      photo_url TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (startup_user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS swipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      investor_id TEXT NOT NULL,
      startup_id TEXT NOT NULL,
      direction TEXT NOT NULL CHECK(direction IN ('left', 'right')),
      created_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      investor_id TEXT NOT NULL,
      startup_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(investor_id, startup_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS chat_threads (
      id TEXT PRIMARY KEY,
      investor_id TEXT NOT NULL,
      startup_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(investor_id, startup_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      text TEXT NOT NULL,
      system INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (thread_id) REFERENCES chat_threads(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS investments (
      id TEXT PRIMARY KEY,
      investor_id TEXT NOT NULL,
      startup_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  const ignoreDuplicateColumn = () => {};
  db.run(`ALTER TABLE startup_profiles ADD COLUMN location_label TEXT`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE startup_profiles ADD COLUMN location_lat REAL`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE startup_profiles ADD COLUMN location_lng REAL`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE investor_profiles ADD COLUMN location_label TEXT`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE investor_profiles ADD COLUMN location_lat REAL`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE investor_profiles ADD COLUMN location_lng REAL`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE investor_profiles ADD COLUMN profile_photo_url TEXT`, ignoreDuplicateColumn);
  db.run(`ALTER TABLE investor_profiles ADD COLUMN is_angel_public INTEGER DEFAULT 0`, ignoreDuplicateColumn);
});

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(__dirname));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed"));
      return;
    }
    cb(null, true);
  }
});

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row || null);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

function nowIso() {
  return new Date().toISOString();
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeLocation(location) {
  if (!location || typeof location !== "object") return null;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    label: String(location.label || `Lat ${lat.toFixed(4)}, Lng ${lng.toFixed(4)}`),
    lat,
    lng
  };
}

async function getStartupProfile(userId) {
  const profile = await get(`SELECT * FROM startup_profiles WHERE user_id = ?`, [userId]);
  if (!profile) return null;
  const mediaRows = await all(
    `SELECT media_url FROM startup_media WHERE startup_user_id = ? ORDER BY id DESC`,
    [userId]
  );
  const founderRows = await all(
    `SELECT id, name, photo_url FROM startup_founders WHERE startup_user_id = ? ORDER BY id ASC`,
    [userId]
  );
  return {
    userId: profile.user_id,
    name: profile.name,
    description: profile.description,
    stage: profile.stage,
    fundingNeeded: profile.funding_needed,
    tags: parseJsonArray(profile.tags),
    location:
      profile.location_lat == null || profile.location_lng == null
        ? null
        : {
            label: profile.location_label || `Lat ${Number(profile.location_lat).toFixed(4)}, Lng ${Number(profile.location_lng).toFixed(4)}`,
            lat: Number(profile.location_lat),
            lng: Number(profile.location_lng)
          },
    founders: founderRows.map((row) => ({
      id: row.id,
      name: row.name,
      photoUrl: row.photo_url || ""
    })),
    mediaUrls: mediaRows.map((row) => row.media_url),
    updatedAt: profile.updated_at
  };
}

async function getInvestorProfile(userId) {
  const profile = await get(`SELECT * FROM investor_profiles WHERE user_id = ?`, [userId]);
  if (!profile) return null;
  return {
    userId: profile.user_id,
    name: profile.name,
    focusTags: parseJsonArray(profile.focus_tags),
    profilePhotoUrl: profile.profile_photo_url || "",
    isAngelPublic: Boolean(profile.is_angel_public),
    location:
      profile.location_lat == null || profile.location_lng == null
        ? null
        : {
            label: profile.location_label || `Lat ${Number(profile.location_lat).toFixed(4)}, Lng ${Number(profile.location_lng).toFixed(4)}`,
            lat: Number(profile.location_lat),
            lng: Number(profile.location_lng)
          },
    updatedAt: profile.updated_at
  };
}

async function getPublicAngelInvestors() {
  const rows = await all(
    `
      SELECT ip.user_id, ip.name, ip.focus_tags, ip.location_label, ip.location_lat, ip.location_lng, ip.updated_at, u.email
      , ip.profile_photo_url
      FROM investor_profiles ip
      INNER JOIN users u ON u.id = ip.user_id
      WHERE ip.is_angel_public = 1
      ORDER BY ip.updated_at DESC
    `
  );
  return rows.map((row) => ({
    userId: row.user_id,
    name: row.name,
    email: row.email,
    profilePhotoUrl: row.profile_photo_url || "",
    focusTags: parseJsonArray(row.focus_tags),
    location:
      row.location_lat == null || row.location_lng == null
        ? null
        : {
            label: row.location_label || `Lat ${Number(row.location_lat).toFixed(4)}, Lng ${Number(row.location_lng).toFixed(4)}`,
            lat: Number(row.location_lat),
            lng: Number(row.location_lng)
          },
    updatedAt: row.updated_at
  }));
}

async function getStartupsForDeck(investorId) {
  const startupRows = await all(
    `
      SELECT sp.*
      FROM startup_profiles sp
      WHERE sp.user_id NOT IN (
        SELECT startup_id FROM swipes WHERE investor_id = ?
      )
      ORDER BY sp.updated_at DESC
    `,
    [investorId]
  );

  const startups = [];
  for (const row of startupRows) {
    const mediaRows = await all(
      `SELECT media_url FROM startup_media WHERE startup_user_id = ? ORDER BY id DESC`,
      [row.user_id]
    );
    const founderRows = await all(
      `SELECT id, name, photo_url FROM startup_founders WHERE startup_user_id = ? ORDER BY id ASC`,
      [row.user_id]
    );
    startups.push({
      userId: row.user_id,
      name: row.name,
      description: row.description,
      stage: row.stage,
      fundingNeeded: row.funding_needed,
      tags: parseJsonArray(row.tags),
      location:
        row.location_lat == null || row.location_lng == null
          ? null
          : {
              label: row.location_label || `Lat ${Number(row.location_lat).toFixed(4)}, Lng ${Number(row.location_lng).toFixed(4)}`,
              lat: Number(row.location_lat),
              lng: Number(row.location_lng)
            },
      founders: founderRows.map((f) => ({
        id: f.id,
        name: f.name,
        photoUrl: f.photo_url || ""
      })),
      mediaUrls: mediaRows.map((m) => m.media_url),
      updatedAt: row.updated_at
    });
  }

  return startups;
}

async function getAllStartupLocations() {
  const rows = await all(
    `
      SELECT user_id, name, location_label, location_lat, location_lng
      FROM startup_profiles
      WHERE location_lat IS NOT NULL AND location_lng IS NOT NULL
    `
  );
  const locations = [];
  for (const row of rows) {
    const founderRows = await all(
      `SELECT id, name, photo_url FROM startup_founders WHERE startup_user_id = ? ORDER BY id ASC`,
      [row.user_id]
    );
    locations.push({
      userId: row.user_id,
      name: row.name,
      location: {
        label: row.location_label || `Lat ${Number(row.location_lat).toFixed(4)}, Lng ${Number(row.location_lng).toFixed(4)}`,
        lat: Number(row.location_lat),
        lng: Number(row.location_lng)
      },
      founders: founderRows.map((f) => ({
        id: f.id,
        name: f.name,
        photoUrl: f.photo_url || ""
      }))
    });
  }
  return locations;
}

async function getStartupDirectory() {
  const rows = await all(
    `
      SELECT user_id, name, description, stage, funding_needed, tags, location_label, location_lat, location_lng, updated_at
      FROM startup_profiles
      ORDER BY updated_at DESC
    `
  );
  const directory = [];
  for (const row of rows) {
    const founderRows = await all(
      `SELECT id, name, photo_url FROM startup_founders WHERE startup_user_id = ? ORDER BY id ASC`,
      [row.user_id]
    );
    directory.push({
      userId: row.user_id,
      name: row.name,
      description: row.description,
      stage: row.stage,
      fundingNeeded: row.funding_needed,
      tags: parseJsonArray(row.tags),
      location:
        row.location_lat == null || row.location_lng == null
          ? null
          : {
              label: row.location_label || `Lat ${Number(row.location_lat).toFixed(4)}, Lng ${Number(row.location_lng).toFixed(4)}`,
              lat: Number(row.location_lat),
              lng: Number(row.location_lng)
            },
      founders: founderRows.map((f) => ({
        id: f.id,
        name: f.name,
        photoUrl: f.photo_url || ""
      })),
      updatedAt: row.updated_at
    });
  }
  return directory;
}

async function getChatsForUser(user) {
  const threadRows = await all(
    `
      SELECT * FROM chat_threads
      WHERE investor_id = ? OR startup_id = ?
      ORDER BY created_at DESC
    `,
    [user.id, user.id]
  );

  const chats = [];
  for (const thread of threadRows) {
    const messages = await all(
      `SELECT * FROM chat_messages WHERE thread_id = ? ORDER BY id ASC`,
      [thread.id]
    );
    const startupProfile = await getStartupProfile(thread.startup_id);
    const investorProfile = await getInvestorProfile(thread.investor_id);

    chats.push({
      id: thread.id,
      investorId: thread.investor_id,
      startupId: thread.startup_id,
      startupName: startupProfile?.name || "Unnamed startup",
      investorName: investorProfile?.name || "Investor",
      createdAt: thread.created_at,
      messages: messages.map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        text: m.text,
        system: Boolean(m.system),
        createdAt: m.created_at
      }))
    });
  }

  return chats;
}

async function getInvestmentsForUser(user) {
  if (user.role === "startup") {
    const offers = await all(
      `
        SELECT i.*, ip.name AS investor_name, u.email AS investor_email
        FROM investments i
        LEFT JOIN investor_profiles ip ON ip.user_id = i.investor_id
        LEFT JOIN users u ON u.id = i.investor_id
        WHERE i.startup_id = ?
        ORDER BY i.created_at DESC
      `,
      [user.id]
    );
    return offers.map((o) => ({
      id: o.id,
      amount: o.amount,
      investorId: o.investor_id,
      investorName: o.investor_name || o.investor_email || "Investor",
      createdAt: o.created_at
    }));
  }

  const sent = await all(
    `
      SELECT i.*, sp.name AS startup_name
      FROM investments i
      LEFT JOIN startup_profiles sp ON sp.user_id = i.startup_id
      WHERE i.investor_id = ?
      ORDER BY i.created_at DESC
    `,
    [user.id]
  );
  return sent.map((s) => ({
    id: s.id,
    amount: s.amount,
    startupId: s.startup_id,
    startupName: s.startup_name || "Startup",
    createdAt: s.created_at
  }));
}

async function getNotifications(userId) {
  const rows = await all(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`,
    [userId]
  );
  const unread = rows.filter((r) => !r.is_read).length;
  return {
    unread,
    items: rows.map((row) => ({
      id: row.id,
      type: row.type,
      payload: safeJson(row.payload) || {},
      isRead: Boolean(row.is_read),
      createdAt: row.created_at
    }))
  };
}

async function getState(userId) {
  const user = await get(`SELECT id, email, role, created_at FROM users WHERE id = ?`, [userId]);
  if (!user) return null;

  const startupProfile = await getStartupProfile(user.id);
  const investorProfile = await getInvestorProfile(user.id);
  const swipeDeck = user.role === "investor" ? await getStartupsForDeck(user.id) : [];
  const startupLocations = user.role === "investor" ? await getAllStartupLocations() : [];
  const startupDirectory = user.role === "investor" ? await getStartupDirectory() : [];
  const angelInvestors = user.role === "startup" ? await getPublicAngelInvestors() : [];
  const chats = await getChatsForUser(user);
  const investments = await getInvestmentsForUser(user);
  const notifications = await getNotifications(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.created_at
    },
    startupProfile,
    investorProfile,
    swipeDeck,
    startupLocations,
    startupDirectory,
    angelInvestors,
    chats,
    investments,
    notifications
  };
}

app.post("/api/auth/register", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const role = req.body.role;

    if (!email || !password || !["startup", "investor"].includes(role)) {
      res.status(400).json({ error: "Invalid signup data" });
      return;
    }

    const existing = await get(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) {
      res.status(409).json({ error: "Email already in use" });
      return;
    }

    const id = crypto.randomUUID();
    await run(
      `INSERT INTO users (id, email, password, role, created_at) VALUES (?, ?, ?, ?, ?)`,
      [id, email, password, role, nowIso()]
    );

    const state = await getState(id);
    res.json(state);
  } catch (error) {
    res.status(500).json({ error: "Failed to register user" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await get(`SELECT * FROM users WHERE email = ? AND password = ?`, [email, password]);
    if (!user) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const state = await getState(user.id);
    res.json(state);
  } catch (error) {
    res.status(500).json({ error: "Failed to login" });
  }
});

app.get("/api/state", async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      res.status(400).json({ error: "Missing userId" });
      return;
    }

    const state = await getState(userId);
    if (!state) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to load state" });
  }
});

app.post("/api/startup/media/upload", upload.single("image"), async (req, res) => {
  try {
    const userId = req.body.userId;
    if (!userId || !req.file) {
      res.status(400).json({ error: "Missing userId or file" });
      return;
    }

    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "startup") {
      res.status(403).json({ error: "Only startup users can upload" });
      return;
    }

    const mediaUrl = `/uploads/${req.file.filename}`;
    await run(
      `INSERT INTO startup_media (startup_user_id, media_url, created_at) VALUES (?, ?, ?)`,
      [userId, mediaUrl, nowIso()]
    );

    res.json({ mediaUrl });
  } catch (error) {
    res.status(500).json({ error: "Upload failed" });
  }
});

app.post("/api/investor/profile-photo/upload", upload.single("image"), async (req, res) => {
  try {
    const userId = req.body.userId;
    if (!userId || !req.file) {
      res.status(400).json({ error: "Missing userId or file" });
      return;
    }

    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "investor") {
      res.status(403).json({ error: "Only investor users can upload profile image" });
      return;
    }

    const mediaUrl = `/uploads/${req.file.filename}`;
    res.json({ mediaUrl });
  } catch {
    res.status(500).json({ error: "Upload failed" });
  }
});

app.post("/api/startup/founder-photo/upload", upload.single("image"), async (req, res) => {
  try {
    const userId = req.body.userId;
    if (!userId || !req.file) {
      res.status(400).json({ error: "Missing userId or file" });
      return;
    }

    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "startup") {
      res.status(403).json({ error: "Only startup users can upload founder image" });
      return;
    }

    const mediaUrl = `/uploads/${req.file.filename}`;
    res.json({ mediaUrl });
  } catch {
    res.status(500).json({ error: "Upload failed" });
  }
});

app.post("/api/startup/profile", async (req, res) => {
  try {
    const userId = req.body.userId;
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();
    const stage = String(req.body.stage || "").trim();
    const fundingNeeded = Number(req.body.fundingNeeded || 0);
    const tags = Array.isArray(req.body.tags) ? req.body.tags : [];
    const mediaUrls = Array.isArray(req.body.mediaUrls) ? req.body.mediaUrls : [];
    const founders = Array.isArray(req.body.founders) ? req.body.founders : [];
    const location = normalizeLocation(req.body.location);

    if (!userId || !name || !description || !stage || !fundingNeeded || tags.length === 0 || !location) {
      res.status(400).json({ error: "Invalid startup profile data" });
      return;
    }

    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "startup") {
      res.status(403).json({ error: "Only startup users can save startup profile" });
      return;
    }

    await run(
      `
      INSERT INTO startup_profiles (
        user_id, name, description, stage, funding_needed, tags, location_label, location_lat, location_lng, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        stage = excluded.stage,
        funding_needed = excluded.funding_needed,
        tags = excluded.tags,
        location_label = excluded.location_label,
        location_lat = excluded.location_lat,
        location_lng = excluded.location_lng,
        updated_at = excluded.updated_at
    `,
      [
        userId,
        name,
        description,
        stage,
        fundingNeeded,
        JSON.stringify(tags),
        location?.label || null,
        location?.lat ?? null,
        location?.lng ?? null,
        nowIso()
      ]
    );

    for (const rawUrl of mediaUrls) {
      const url = String(rawUrl || "").trim();
      if (!url) continue;
      const exists = await get(
        `SELECT id FROM startup_media WHERE startup_user_id = ? AND media_url = ?`,
        [userId, url]
      );
      if (!exists) {
        await run(
          `INSERT INTO startup_media (startup_user_id, media_url, created_at) VALUES (?, ?, ?)`,
          [userId, url, nowIso()]
        );
      }
    }

    await run(`DELETE FROM startup_founders WHERE startup_user_id = ?`, [userId]);
    for (const rawFounder of founders) {
      const founderName = String(rawFounder?.name || "").trim();
      const founderPhotoUrl = String(rawFounder?.photoUrl || "").trim();
      if (!founderName) continue;
      await run(
        `INSERT INTO startup_founders (startup_user_id, name, photo_url, created_at) VALUES (?, ?, ?, ?)`,
        [userId, founderName, founderPhotoUrl || null, nowIso()]
      );
    }

    const state = await getState(userId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to save startup profile" });
  }
});

app.post("/api/investor/profile", async (req, res) => {
  try {
    const userId = req.body.userId;
    const name = String(req.body.name || "").trim();
    const focusTags = Array.isArray(req.body.focusTags) ? req.body.focusTags : [];
    const location = normalizeLocation(req.body.location);
    const profilePhotoUrl = String(req.body.profilePhotoUrl || "").trim();
    const isAngelPublic = req.body.isAngelPublic ? 1 : 0;

    if (!userId || !name || focusTags.length === 0 || !location) {
      res.status(400).json({ error: "Invalid investor profile data" });
      return;
    }

    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "investor") {
      res.status(403).json({ error: "Only investor users can save investor profile" });
      return;
    }

    await run(
      `
      INSERT INTO investor_profiles (
        user_id, name, focus_tags, location_label, location_lat, location_lng, profile_photo_url, is_angel_public, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        name = excluded.name,
        focus_tags = excluded.focus_tags,
        location_label = excluded.location_label,
        location_lat = excluded.location_lat,
        location_lng = excluded.location_lng,
        profile_photo_url = excluded.profile_photo_url,
        is_angel_public = excluded.is_angel_public,
        updated_at = excluded.updated_at
    `,
      [
        userId,
        name,
        JSON.stringify(focusTags),
        location?.label || null,
        location?.lat ?? null,
        location?.lng ?? null,
        profilePhotoUrl || null,
        isAngelPublic,
        nowIso()
      ]
    );

    const state = await getState(userId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to save investor profile" });
  }
});

app.get("/api/angel-investors", async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      res.status(400).json({ error: "Missing userId" });
      return;
    }
    const user = await get(`SELECT id, role FROM users WHERE id = ?`, [userId]);
    if (!user || user.role !== "startup") {
      res.status(403).json({ error: "Only startups can view public angels" });
      return;
    }
    const angels = await getPublicAngelInvestors();
    res.json({ angels });
  } catch {
    res.status(500).json({ error: "Failed to load angel investors" });
  }
});

app.post("/api/chat/startup-initiate", async (req, res) => {
  try {
    const startupId = req.body.userId;
    const investorId = req.body.investorId;
    if (!startupId || !investorId) {
      res.status(400).json({ error: "Invalid request payload" });
      return;
    }

    const startup = await get(`SELECT id, role FROM users WHERE id = ?`, [startupId]);
    const investor = await get(`SELECT id, role FROM users WHERE id = ?`, [investorId]);
    if (!startup || startup.role !== "startup" || !investor || investor.role !== "investor") {
      res.status(403).json({ error: "Invalid actors for chat initiation" });
      return;
    }

    const investorProfileRow = await get(
      `SELECT is_angel_public FROM investor_profiles WHERE user_id = ?`,
      [investorId]
    );
    if (!investorProfileRow || !investorProfileRow.is_angel_public) {
      res.status(403).json({ error: "Investor is not public as angel" });
      return;
    }

    let thread = await get(
      `SELECT * FROM chat_threads WHERE investor_id = ? AND startup_id = ?`,
      [investorId, startupId]
    );

    if (!thread) {
      const id = crypto.randomUUID();
      await run(
        `INSERT INTO chat_threads (id, investor_id, startup_id, created_at) VALUES (?, ?, ?, ?)`,
        [id, investorId, startupId, nowIso()]
      );
      thread = await get(`SELECT * FROM chat_threads WHERE id = ?`, [id]);
      await run(
        `INSERT INTO chat_messages (thread_id, sender_id, text, system, created_at) VALUES (?, ?, ?, 1, ?)`,
        [id, startupId, "Startup initiated chat via AI (Angel Investors).", nowIso()]
      );
    }

    await run(
      `INSERT INTO notifications (id, user_id, type, payload, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
      [
        crypto.randomUUID(),
        investorId,
        "startup_reachout",
        JSON.stringify({
          title: "Startup reached out",
          message: "A startup started a direct chat via AI (Angel Investors)."
        }),
        nowIso()
      ]
    );

    const state = await getState(startupId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to start angel chat" });
  }
});

app.post("/api/swipe", async (req, res) => {
  try {
    const investorId = req.body.userId;
    const startupId = req.body.startupId;
    const direction = req.body.direction;

    if (!investorId || !startupId || !["left", "right"].includes(direction)) {
      res.status(400).json({ error: "Invalid swipe data" });
      return;
    }

    const investor = await get(`SELECT id, role FROM users WHERE id = ?`, [investorId]);
    const startup = await get(`SELECT id, role FROM users WHERE id = ?`, [startupId]);
    if (!investor || investor.role !== "investor" || !startup || startup.role !== "startup") {
      res.status(403).json({ error: "Invalid swipe actors" });
      return;
    }

    await run(
      `INSERT INTO swipes (investor_id, startup_id, direction, created_at) VALUES (?, ?, ?, ?)`,
      [investorId, startupId, direction, nowIso()]
    );

    if (direction === "right") {
      const existingMatch = await get(
        `SELECT id FROM matches WHERE investor_id = ? AND startup_id = ?`,
        [investorId, startupId]
      );

      let threadId = null;
      if (!existingMatch) {
        await run(
          `INSERT INTO matches (id, investor_id, startup_id, created_at) VALUES (?, ?, ?, ?)`,
          [crypto.randomUUID(), investorId, startupId, nowIso()]
        );
      }

      const thread = await get(
        `SELECT id FROM chat_threads WHERE investor_id = ? AND startup_id = ?`,
        [investorId, startupId]
      );

      if (!thread) {
        threadId = crypto.randomUUID();
        await run(
          `INSERT INTO chat_threads (id, investor_id, startup_id, created_at) VALUES (?, ?, ?, ?)`,
          [threadId, investorId, startupId, nowIso()]
        );
      } else {
        threadId = thread.id;
      }

      const suggestedLine = "New match created. Open chat and use a pickup line to break the ice.";
      await run(
        `INSERT INTO chat_messages (thread_id, sender_id, text, system, created_at) VALUES (?, ?, ?, 1, ?)`,
        [threadId, startupId, suggestedLine, nowIso()]
      );

      const investorProfile = await getInvestorProfile(investorId);
      const startupProfile = await getStartupProfile(startupId);

      await run(
        `INSERT INTO notifications (id, user_id, type, payload, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
        [
          crypto.randomUUID(),
          startupId,
          "right_swipe_received",
          JSON.stringify({
            title: "New investor interest",
            message: `${investorProfile?.name || "An investor"} swiped right on ${startupProfile?.name || "your startup"}.`
          }),
          nowIso()
        ]
      );

      await run(
        `INSERT INTO notifications (id, user_id, type, payload, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
        [
          crypto.randomUUID(),
          investorId,
          "right_swipe_sent",
          JSON.stringify({
            title: "Right swipe sent",
            message: `You liked ${startupProfile?.name || "a startup"}. Start the conversation in chat.`
          }),
          nowIso()
        ]
      );
    }

    const state = await getState(investorId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Swipe failed" });
  }
});

app.post("/api/chat/message", async (req, res) => {
  try {
    const userId = req.body.userId;
    const threadId = req.body.threadId;
    const text = String(req.body.text || "").trim();

    if (!userId || !threadId || !text) {
      res.status(400).json({ error: "Invalid message data" });
      return;
    }

    const thread = await get(`SELECT * FROM chat_threads WHERE id = ?`, [threadId]);
    if (!thread || (thread.investor_id !== userId && thread.startup_id !== userId)) {
      res.status(403).json({ error: "Thread access denied" });
      return;
    }

    await run(
      `INSERT INTO chat_messages (thread_id, sender_id, text, system, created_at) VALUES (?, ?, ?, 0, ?)`,
      [threadId, userId, text, nowIso()]
    );

    const receiverId = thread.investor_id === userId ? thread.startup_id : thread.investor_id;
    await run(
      `INSERT INTO notifications (id, user_id, type, payload, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
      [
        crypto.randomUUID(),
        receiverId,
        "chat_message",
        JSON.stringify({
          title: "New chat message",
          message: text.length > 80 ? `${text.slice(0, 80)}...` : text
        }),
        nowIso()
      ]
    );

    const state = await getState(userId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to send message" });
  }
});

app.post("/api/investments", async (req, res) => {
  try {
    const investorId = req.body.userId;
    const threadId = req.body.threadId;
    const amount = Number(req.body.amount || 0);

    if (!investorId || !threadId || !amount || amount < 1000) {
      res.status(400).json({ error: "Invalid investment data" });
      return;
    }

    const investor = await get(`SELECT id, role FROM users WHERE id = ?`, [investorId]);
    if (!investor || investor.role !== "investor") {
      res.status(403).json({ error: "Only investors can submit investments" });
      return;
    }

    const thread = await get(`SELECT * FROM chat_threads WHERE id = ?`, [threadId]);
    if (!thread || thread.investor_id !== investorId) {
      res.status(403).json({ error: "Invalid thread for investment" });
      return;
    }

    const investmentId = crypto.randomUUID();
    await run(
      `INSERT INTO investments (id, investor_id, startup_id, amount, created_at) VALUES (?, ?, ?, ?, ?)`,
      [investmentId, investorId, thread.startup_id, amount, nowIso()]
    );

    await run(
      `INSERT INTO chat_messages (thread_id, sender_id, text, system, created_at) VALUES (?, ?, ?, 0, ?)`,
      [threadId, investorId, `Investment intent submitted: $${amount.toLocaleString()}`, nowIso()]
    );

    await run(
      `INSERT INTO notifications (id, user_id, type, payload, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
      [
        crypto.randomUUID(),
        thread.startup_id,
        "investment_offer",
        JSON.stringify({
          title: "New investment intent",
          message: `An investor submitted $${amount.toLocaleString()} investment intent.`
        }),
        nowIso()
      ]
    );

    const state = await getState(investorId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to submit investment" });
  }
});

app.post("/api/notifications/read-all", async (req, res) => {
  try {
    const userId = req.body.userId;
    if (!userId) {
      res.status(400).json({ error: "Missing userId" });
      return;
    }

    await run(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, [userId]);
    const state = await getState(userId);
    res.json(state);
  } catch {
    res.status(500).json({ error: "Failed to mark notifications as read" });
  }
});

app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError || /image files/i.test(String(err?.message || ""))) {
    res.status(400).json({ error: err.message || "Upload failed" });
    return;
  }
  next(err);
});

app.use((err, req, res, next) => {
  if (req.path && req.path.startsWith("/api/")) {
    res.status(500).json({ error: err?.message || "Internal server error" });
    return;
  }
  next(err);
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Y Cumbinator running on http://localhost:${PORT}`);
});
