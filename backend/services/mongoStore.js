const { MongoClient } = require('mongodb');

let client = null;
let dbHandle = null;
let connectingPromise = null;

function isEnabled() {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

function isConnected() {
  return Boolean(dbHandle);
}

async function connectMongo() {
  if (!isEnabled()) return null;
  if (dbHandle) return dbHandle;
  if (connectingPromise) return connectingPromise;

  connectingPromise = (async () => {
    try {
      const uri = process.env.MONGODB_URI.trim();
      client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      await client.connect();
      const db = client.db();
      await Promise.all([
        db.collection('users').createIndex({ email: 1 }, { unique: true }),
        db.collection('users').createIndex({ id: 1 }, { unique: true }),
        db.collection('orders').createIndex({ user_id: 1, sub_order_no: 1 }, { unique: true }),
        db.collection('orders').createIndex({ user_id: 1 }),
      ]);
      dbHandle = db;
      console.log('[mongo] Connected to MongoDB Atlas database:', db.databaseName);
      return dbHandle;
    } catch (err) {
      console.error('[mongo] Connection failed:', err.message);
      dbHandle = null;
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

/**
 * Restores persisted users and per-account orders from MongoDB Atlas into SQLite on boot.
 */
async function hydrateSqliteFromMongo(sqliteDb) {
  const mdb = await connectMongo();
  if (!mdb || !sqliteDb) return { users: 0, orders: 0 };

  let usersCount = 0;
  let ordersCount = 0;

  try {
    const users = await mdb.collection('users').find({}).toArray();
    const upsertUser = sqliteDb.prepare(`
      INSERT INTO users (id, email, name, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        name = excluded.name,
        password_hash = excluded.password_hash
    `);
    for (const u of users) {
      if (!u.email || !u.password_hash) continue;
      upsertUser.run(Number(u.id), u.email, u.name || '', u.password_hash, Number(u.created_at) || Date.now());
      usersCount += 1;
    }

    const orders = await mdb.collection('orders').find({}).toArray();
    const upsertOrder = sqliteDb.prepare(`
      INSERT INTO orders (
        sub_order_no, order_date, sku, product_name, quantity, status,
        courier, state, selling_price, shipping, reverse_shipping,
        product_cost, packaging_cost, commission, gst_on_fees, tds, tcs,
        expected_settlement, settlement_amount, bank_credit,
        revenue, estimated_profit, report_type, upload_batch_id, user_id
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?
      )
      ON CONFLICT(sub_order_no) DO UPDATE SET
        user_id = excluded.user_id,
        order_date = excluded.order_date,
        sku = excluded.sku,
        product_name = excluded.product_name,
        quantity = excluded.quantity,
        status = excluded.status,
        courier = excluded.courier,
        state = excluded.state,
        selling_price = excluded.selling_price,
        shipping = excluded.shipping,
        reverse_shipping = excluded.reverse_shipping,
        product_cost = excluded.product_cost,
        packaging_cost = excluded.packaging_cost,
        commission = excluded.commission,
        gst_on_fees = excluded.gst_on_fees,
        tds = excluded.tds,
        tcs = excluded.tcs,
        expected_settlement = excluded.expected_settlement,
        settlement_amount = excluded.settlement_amount,
        bank_credit = excluded.bank_credit,
        revenue = excluded.revenue,
        estimated_profit = excluded.estimated_profit,
        report_type = excluded.report_type,
        upload_batch_id = excluded.upload_batch_id
    `);
    sqliteDb.exec('BEGIN');
    try {
      for (const o of orders) {
        if (!o.sub_order_no) continue;
        upsertOrder.run(
          o.sub_order_no,
          o.order_date || '',
          o.sku || '',
          o.product_name || '',
          Number(o.quantity) || 1,
          o.status || 'DELIVERED',
          o.courier || 'Unknown',
          o.state || 'Unknown',
          Number(o.selling_price) || 0,
          Number(o.shipping) || 0,
          Number(o.reverse_shipping) || 0,
          Number(o.product_cost) || 0,
          Number(o.packaging_cost) || 15,
          Number(o.commission) || 0,
          Number(o.gst_on_fees) || 0,
          Number(o.tds) || 0,
          Number(o.tcs) || 0,
          Number(o.expected_settlement) || 0,
          o.settlement_amount ?? null,
          o.bank_credit ?? null,
          Number(o.revenue) || 0,
          Number(o.estimated_profit) || 0,
          o.report_type || 'orders',
          o.upload_batch_id || '',
          Number(o.user_id) || 0
        );
        ordersCount += 1;
      }
      sqliteDb.exec('COMMIT');
    } catch (e) {
      sqliteDb.exec('ROLLBACK');
      throw e;
    }

    console.log(`[mongo] Hydrated SQLite from Atlas: ${usersCount} users, ${ordersCount} orders`);
  } catch (err) {
    console.error('[mongo] Hydration error:', err.message);
  }

  return { users: usersCount, orders: ordersCount };
}

async function syncUserToMongo(userRow) {
  const mdb = await connectMongo();
  if (!mdb || !userRow || !userRow.email) return;
  try {
    await mdb.collection('users').updateOne(
      { email: userRow.email },
      {
        $set: {
          id: Number(userRow.id),
          email: userRow.email,
          name: userRow.name || '',
          password_hash: userRow.password_hash,
          created_at: Number(userRow.created_at) || Date.now(),
          updated_at: Date.now(),
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.error('[mongo] syncUser error:', err.message);
  }
}

async function syncUserOrdersToMongo(sqliteDb, userId) {
  const mdb = await connectMongo();
  if (!mdb || !sqliteDb) return;
  const uid = Number(userId) || 0;
  try {
    const rows = sqliteDb.prepare('SELECT * FROM orders WHERE user_id = ?').all(uid);
    const col = mdb.collection('orders');
    await col.deleteMany({ user_id: uid });
    if (rows.length > 0) {
      await col.insertMany(
        rows.map((r) => ({ ...r, user_id: uid, synced_at: Date.now() })),
        { ordered: false }
      );
    }
  } catch (err) {
    console.error('[mongo] syncUserOrders error:', err.message);
  }
}

async function clearUserOrdersInMongo(userId) {
  const mdb = await connectMongo();
  if (!mdb) return;
  try {
    await mdb.collection('orders').deleteMany({ user_id: Number(userId) || 0 });
  } catch (err) {
    console.error('[mongo] clearUserOrders error:', err.message);
  }
}

module.exports = {
  isEnabled,
  isConnected,
  connectMongo,
  hydrateSqliteFromMongo,
  syncUserToMongo,
  syncUserOrdersToMongo,
  clearUserOrdersInMongo,
};
