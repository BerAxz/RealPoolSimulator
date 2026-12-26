import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Person } from "@rps/protocol";

const day = 86400000,
  lasting = 30 * day;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
// Names that look the same are the same person.
export const keyOf = (name: string) =>
  name.normalize("NFKC").toLowerCase().trim();
const work = (password: string, salt: Buffer) =>
  new Promise<Buffer>((done, fail) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      32,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? fail(err) : done(key)),
    ),
  );
// Each password takes 32 MB and a processor for a moment. Many at once wait
// their turn, and too many are refused instead of stopping the games.
export class Busy extends Error {}
let running = 0;
const waiting: (() => void)[] = [];
async function derive(password: string, salt: Buffer) {
  if (running < 2) running++;
  else {
    if (waiting.length >= 20) throw new Busy();
    // Whoever finishes hands over the place, so it is never counted twice.
    await new Promise<void>((go) => waiting.push(go));
  }
  try {
    return await work(password, salt);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}
// The first ones anybody tries. Length does the rest.
const common =
  /^(?:(.)\1+|(?:0?123456789?0?|987654321?0?|12345678|qwerty|qwertyuiop?|asdfghjkl|password|passw0rd|contrase[nñ]a|clave|realpool|billar|iloveyou|teamo|abc|abcd1234)[0-9!.]*)$/i;
export const guessable = (name: string, password: string) =>
  common.test(password) ||
  // Little more than the name itself.
  keyOf(password).split(keyOf(name)).join("").length < 4;
type Row = { id: number; name: string; salt: Uint8Array; hash: Uint8Array };

// Name, derived password and friends. Nothing else is stored, and neither the
// password nor the credential of a session can be read back from the file.
export class Accounts {
  private db: DatabaseSync;
  constructor(path = ":memory:") {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    // Only this user reads what is written from here on.
    process.umask(0o077);
    this.db = new DatabaseSync(path, { allowExtension: false });
    this.db.exec(`
      PRAGMA trusted_schema = OFF;
      PRAGMA secure_delete = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        key TEXT NOT NULL UNIQUE,
        salt BLOB NOT NULL,
        hash BLOB NOT NULL,
        created INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS logins (
        token TEXT PRIMARY KEY,
        account INTEGER NOT NULL REFERENCES accounts ON DELETE CASCADE,
        expires INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS friends (
        sender INTEGER NOT NULL REFERENCES accounts ON DELETE CASCADE,
        target INTEGER NOT NULL REFERENCES accounts ON DELETE CASCADE,
        accepted INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (sender, target)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS requests ON friends (target);
    `);
    this.prune();
  }
  close() {
    this.db.close();
  }
  prune(now = Date.now()) {
    this.db.prepare("DELETE FROM logins WHERE expires <= ?").run(now);
  }
  find(name: string) {
    return this.db
      .prepare("SELECT id, name, salt, hash FROM accounts WHERE key = ?")
      .get(keyOf(name)) as Row | undefined;
  }
  // Nothing when the name is taken.
  async create(name: string, password: string): Promise<Person | undefined> {
    if (this.find(name)) return;
    const salt = randomBytes(16),
      hash = await derive(password, salt);
    const { changes, lastInsertRowid } = this.db
      .prepare(
        "INSERT INTO accounts (name, key, salt, hash, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      )
      .run(name, keyOf(name), salt, hash, Date.now());
    return changes ? { id: Number(lastInsertRowid), name } : undefined;
  }
  async check(name: string, password: string): Promise<Person | undefined> {
    const row = this.find(name);
    // An unknown name takes as long as a wrong password.
    const hash = await derive(
      password,
      row ? Buffer.from(row.salt) : Buffer.alloc(16),
    );
    if (row && timingSafeEqual(hash, row.hash))
      return { id: row.id, name: row.name };
  }
  remove(id: number) {
    this.db.prepare("DELETE FROM accounts WHERE id = ?").run(id);
  }
  login(id: number) {
    const token = randomBytes(32).toString("hex");
    this.db
      .prepare("INSERT INTO logins (token, account, expires) VALUES (?, ?, ?)")
      .run(digest(token), id, Date.now() + lasting);
    // The oldest ones leave: nobody plays from more than ten browsers.
    this.db
      .prepare(
        "DELETE FROM logins WHERE account = ? AND rowid NOT IN (SELECT rowid FROM logins WHERE account = ? ORDER BY rowid DESC LIMIT 10)",
      )
      .run(id, id);
    return token;
  }
  logout(token: string) {
    this.db.prepare("DELETE FROM logins WHERE token = ?").run(digest(token));
  }
  who(token: string): Person | undefined {
    if (!/^[0-9a-f]{64}$/.test(token)) return;
    return this.db
      .prepare(
        "SELECT a.id, a.name FROM logins l JOIN accounts a ON a.id = l.account WHERE l.token = ? AND l.expires > ?",
      )
      .get(digest(token), Date.now()) as Person | undefined;
  }
  private list(sql: string, ...ids: number[]) {
    return this.db.prepare(sql).all(...ids) as Person[];
  }
  friends(id: number) {
    return this.list(
      "SELECT a.id, a.name FROM friends f JOIN accounts a ON a.id = CASE WHEN f.sender = ? THEN f.target ELSE f.sender END WHERE f.accepted = 1 AND (f.sender = ? OR f.target = ?) ORDER BY a.key",
      ...[id, id, id],
    );
  }
  incoming(id: number) {
    return this.list(
      "SELECT a.id, a.name FROM friends f JOIN accounts a ON a.id = f.sender WHERE f.accepted = 0 AND f.target = ? ORDER BY a.key",
      id,
    );
  }
  outgoing(id: number) {
    return this.list(
      "SELECT a.id, a.name FROM friends f JOIN accounts a ON a.id = f.target WHERE f.accepted = 0 AND f.sender = ? ORDER BY a.key",
      id,
    );
  }
  friendly(a: number, b: number) {
    return !!this.db
      .prepare(
        "SELECT 1 FROM friends WHERE accepted = 1 AND ((sender = ? AND target = ?) OR (sender = ? AND target = ?))",
      )
      .get(a, b, b, a);
  }
  ask(sender: number, target: number) {
    // Both asked: they are friends.
    if (this.answer(target, sender, true)) return;
    this.db
      .prepare(
        "INSERT INTO friends (sender, target) VALUES (?, ?) ON CONFLICT DO NOTHING",
      )
      .run(sender, target);
  }
  // Only whoever received a request can answer it.
  answer(sender: number, target: number, accept: boolean) {
    const { changes } = this.db
      .prepare(
        accept
          ? "UPDATE friends SET accepted = 1 WHERE sender = ? AND target = ? AND accepted = 0"
          : "DELETE FROM friends WHERE sender = ? AND target = ? AND accepted = 0",
      )
      .run(sender, target);
    return changes > 0;
  }
  // Also withdraws a request.
  part(a: number, b: number) {
    this.db
      .prepare(
        "DELETE FROM friends WHERE (sender = ? AND target = ?) OR (sender = ? AND target = ?)",
      )
      .run(a, b, b, a);
  }
}
