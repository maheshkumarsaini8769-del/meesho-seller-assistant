const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

let dbInstance = null;

/**
 * Returns a singleton SQLite DatabaseSync instance and ensures schema is applied.
 * @param {string} [customPath] Optional DB path (e.g., ':memory:' for tests)
 * @returns {DatabaseSync}
 */
function getDb(customPath) {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const dbPath =
    customPath ||
    process.env.DB_PATH ||
    path.join(__dirname, 'meesho_assistant.sqlite');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  // If orders table already exists from v1, add new v2 columns before schema.sql creates indexes on them
  const hasOrders = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='orders'")
    .get();

  if (hasOrders) {
    const cols = db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
    const migrations = [
      ['courier', "TEXT DEFAULT 'Unknown'"],
      ['state', "TEXT DEFAULT 'Unknown'"],
      ['reverse_shipping', 'REAL NOT NULL DEFAULT 0'],
      ['tds', 'REAL NOT NULL DEFAULT 0'],
      ['tcs', 'REAL NOT NULL DEFAULT 0'],
      ['expected_settlement', 'REAL NOT NULL DEFAULT 0'],
      ['bank_credit', 'REAL DEFAULT NULL'],
      ['report_type', "TEXT DEFAULT 'orders'"],
      ['user_id', 'INTEGER NOT NULL DEFAULT 0'],
    ];
    for (const [colName, colDef] of migrations) {
      if (!cols.includes(colName)) {
        db.exec(`ALTER TABLE orders ADD COLUMN ${colName} ${colDef}`);
      }
    }
  }

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schemaSql);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

module.exports = {
  getDb,
};
