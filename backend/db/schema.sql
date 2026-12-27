-- Meesho Seller Assistant SQLite Schema (v2)

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sub_order_no TEXT NOT NULL UNIQUE,
  order_date TEXT NOT NULL,
  sku TEXT NOT NULL,
  product_name TEXT DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'DELIVERED',
  courier TEXT DEFAULT 'Unknown',
  state TEXT DEFAULT 'Unknown',
  selling_price REAL NOT NULL DEFAULT 0,
  shipping REAL NOT NULL DEFAULT 0,
  reverse_shipping REAL NOT NULL DEFAULT 0,
  product_cost REAL NOT NULL DEFAULT 0,
  packaging_cost REAL NOT NULL DEFAULT 15,
  commission REAL NOT NULL DEFAULT 0,
  gst_on_fees REAL NOT NULL DEFAULT 0,
  tds REAL NOT NULL DEFAULT 0,
  tcs REAL NOT NULL DEFAULT 0,
  expected_settlement REAL NOT NULL DEFAULT 0,
  settlement_amount REAL DEFAULT NULL,
  bank_credit REAL DEFAULT NULL,
  revenue REAL NOT NULL DEFAULT 0,
  estimated_profit REAL NOT NULL DEFAULT 0,
  report_type TEXT DEFAULT 'orders',
  upload_batch_id TEXT DEFAULT '',
  user_id INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_sku ON orders(sku);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_courier ON orders(courier);
CREATE INDEX IF NOT EXISTS idx_orders_state ON orders(state);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

CREATE TABLE IF NOT EXISTS top_seller_cache (
  category TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_sessions (
  session_token TEXT PRIMARY KEY,
  pairing_code TEXT UNIQUE,
  pairing_expires_at INTEGER DEFAULT 0,
  settings_json TEXT NOT NULL DEFAULT '{}',
  saved_products_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS product_velocity_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_key TEXT NOT NULL,
  category TEXT NOT NULL,
  rating_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  min_price REAL NOT NULL DEFAULT 0,
  captured_date TEXT NOT NULL,
  captured_at INTEGER NOT NULL,
  UNIQUE(product_key, captured_date)
);

CREATE INDEX IF NOT EXISTS idx_velocity_key_date
  ON product_velocity_snapshots(product_key, captured_at);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);


