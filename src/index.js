import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

// ===================== HELPERS =====================

// Password hashing
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'foodorder_salt_2024');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ===================== MIDDLEWARE =====================

app.use('*', cors());

// ===================== API ROUTES =====================
// Note: Cloudflare Assets will handle '/' and '/admin.html' automatically.
// The Worker will only handle routes defined below.

/**
 * GET /menu
 */
app.get('/menu', async (c) => {
  try {
    const { results } = await c.env.DB.prepare("SELECT * FROM Menu ORDER BY Name").all();
    const menu = results.map(item => ({
      ...item,
      Price: parseFloat(item.Price) || 0,
      Available: item.Available === 1,
      Customizations: item.Customizations ? JSON.parse(item.Customizations) : []
    }));
    return c.json(menu);
  } catch (e) {
    return c.json({ error: 'Failed to retrieve menu' }, 500);
  }
});

/**
 * GET /categories
 */
app.get('/categories', async (c) => {
  try {
    const { results } = await c.env.DB.prepare("SELECT DISTINCT Category FROM Menu ORDER BY Category").all();
    return c.json(results.map(row => row.Category));
  } catch (e) {
    return c.json({ error: 'Failed to retrieve categories' }, 500);
  }
});

/**
 * GET /settings
 */
app.get('/settings', async (c) => {
  try {
    const { results } = await c.env.DB.prepare("SELECT * FROM Settings").all();
    const settings = Object.fromEntries(results.map(row => [row.Key, row.Value]));
    return c.json(settings);
  } catch (e) {
    return c.json({ error: 'Failed to retrieve settings' }, 500);
  }
});

/**
 * GET /orders
 */
app.get('/orders', async (c) => {
  const statusFilter = c.req.query('status');
  try {
    let stmt;
    if (statusFilter && statusFilter !== 'All') {
      stmt = c.env.DB.prepare("SELECT * FROM Orders WHERE Status = ? ORDER BY CreatedAt DESC").bind(statusFilter);
    } else {
      stmt = c.env.DB.prepare("SELECT * FROM Orders ORDER BY CreatedAt DESC");
    }
    const { results } = await stmt.all();
    const orders = results.map(o => ({ ...o, Items: JSON.parse(o.Items || '[]') }));
    return c.json(orders);
  } catch (e) {
    return c.json({ error: 'Failed to retrieve orders' }, 500);
  }
});

/**
 * GET /orders/user/:userId
 */
app.get('/orders/user/:userId', async (c) => {
  const userId = c.req.param('userId');
  try {
    const { results } = await c.env.DB.prepare("SELECT * FROM Orders WHERE UserID = ? ORDER BY CreatedAt DESC").bind(userId).all();
    const orders = results.map(o => ({ ...o, Items: JSON.parse(o.Items || '[]') }));
    return c.json(orders);
  } catch (e) {
    return c.json({ error: 'Failed to retrieve user orders' }, 500);
  }
});

/**
 * GET /orders/:orderId
 */
app.get('/orders/:orderId', async (c) => {
  const orderId = c.req.param('orderId');
  try {
    const order = await c.env.DB.prepare("SELECT * FROM Orders WHERE ID = ?").bind(orderId).first();
    if (!order) return c.json({ error: 'Order not found' }, 404);
    order.Items = JSON.parse(order.Items || '[]');
    return c.json(order);
  } catch (e) {
    return c.json({ error: 'Failed to retrieve order' }, 500);
  }
});

/**
 * GET /dashboard-stats
 */
app.get('/dashboard-stats', async (c) => {
  try {
    const today_str = new Date().toISOString().slice(0, 10) + '%';
    const [totalStats, pendingStats, userStats, todayStats] = await Promise.all([
      c.env.DB.prepare("SELECT COUNT(*) as totalOrders, SUM(Total) as totalRevenue FROM Orders").first(),
      c.env.DB.prepare("SELECT COUNT(*) as pendingOrders FROM Orders WHERE Status = 'Pending'").first(),
      c.env.DB.prepare("SELECT COUNT(*) as totalUsers FROM Users").first(),
      c.env.DB.prepare("SELECT COUNT(*) as todayOrders, SUM(Total) as todayRevenue FROM Orders WHERE CreatedAt LIKE ?").bind(today_str).first()
    ]);
    return c.json({
      totalOrders: totalStats?.totalOrders || 0,
      totalRevenue: totalStats?.totalRevenue || 0,
      pendingOrders: pendingStats?.pendingOrders || 0,
      totalUsers: userStats?.totalUsers || 0,
      todayOrders: todayStats?.todayOrders || 0,
      todayRevenue: todayStats?.todayRevenue || 0,
    });
  } catch (e) {
    return c.json({ error: 'Failed to retrieve stats' }, 500);
  }
});

/**
 * POST /register
 */
app.post('/register', async (c) => {
  const { name, email, phone, password, address } = await c.req.json();
  if (!name || !email || !password) return c.json({ error: 'Required fields missing' }, 400);
  try {
    const existingUser = await c.env.DB.prepare("SELECT ID FROM Users WHERE Email = ?").bind(email).first();
    if (existingUser) return c.json({ error: 'Email already registered' }, 409);
    const id = 'U_' + Math.random().toString(36).substr(2, 9);
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();
    await c.env.DB.prepare(
      "INSERT INTO Users (ID, Name, Email, Phone, PasswordHash, Address, CreatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, name, email, phone || '', passwordHash, address || '', now).run();
    return c.json({ success: true, user: { ID: id, Name: name, Email: email } });
  } catch (e) {
    return c.json({ error: 'Registration failed' }, 500);
  }
});

/**
 * POST /login
 */
app.post('/login', async (c) => {
  const { email, password } = await c.req.json();
  try {
    const user = await c.env.DB.prepare("SELECT * FROM Users WHERE Email = ?").bind(email).first();
    const passwordHash = await hashPassword(password);
    if (user && user.PasswordHash === passwordHash) {
      return c.json({ success: true, user: { ID: user.ID, Name: user.Name, Email: user.Email, Phone: user.Phone, Address: user.Address } });
    }
    return c.json({ error: 'Invalid credentials' }, 401);
  } catch (e) {
    return c.json({ error: 'Login failed' }, 500);
  }
});

/**
 * POST /admin/login
 */
app.post('/admin/login', async (c) => {
  const { password } = await c.req.json();
  if (password === 'admin123') return c.json({ success: true });
  return c.json({ error: 'Invalid admin password' }, 401);
});

/**
 * POST /orders
 */
app.post('/orders', async (c) => {
  const data = await c.req.json();
  try {
    const { results } = await c.env.DB.prepare("SELECT * FROM Settings").all();
    const settings = Object.fromEntries(results.map(row => [row.Key, row.Value]));
    const id = 'ORD' + Date.now().toString().slice(-8);
    const subtotal = parseFloat(data.subtotal);
    const deliveryFee = data.orderType === 'delivery' ? parseFloat(settings.DeliveryFee || 3.99) : 0;
    const taxRate = parseFloat(settings.TaxRate || 0.08);
    const tax = Math.round(subtotal * taxRate * 100) / 100;
    const total = Math.round((subtotal + deliveryFee + tax) * 100) / 100;
    const now = new Date().toISOString();
    await c.env.DB.prepare(
      "INSERT INTO Orders (ID, UserID, UserName, UserEmail, UserPhone, Items, Subtotal, DeliveryFee, Tax, Total, Status, OrderType, Address, Notes, CreatedAt, UpdatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      id, data.userId || 'guest', data.userName, data.userEmail,
      data.userPhone, JSON.stringify(data.items), subtotal, deliveryFee,
      tax, total, 'Pending', data.orderType, data.address || '', data.notes || '', now, now
    ).run();
    return c.json({ success: true, orderId: id, total });
  } catch (e) {
    return c.json({ error: 'Order failed' }, 500);
  }
});

/**
 * PUT /orders/:orderId/status
 */
app.put('/orders/:orderId/status', async (c) => {
  const orderId = c.req.param('orderId');
  const status = c.req.query('status');
  if (!orderId || !status) return c.json({ error: 'Order ID and status required' }, 400);
  try {
    const now = new Date().toISOString();
    const info = await c.env.DB.prepare("UPDATE Orders SET Status = ?, UpdatedAt = ? WHERE ID = ?").bind(status, now, orderId).run();
    return info.success ? c.json({ success: true }) : c.json({ error: 'Order not found' }, 404);
  } catch (e) {
    return c.json({ error: 'Failed to update order status' }, 500);
  }
});

/**
 * PUT /menu/:itemId
 */
app.put('/menu/:itemId', async (c) => {
  const itemId = c.req.param('itemId');
  const data = await c.req.json();
  try {
    await c.env.DB.prepare(
      "UPDATE Menu SET Name = ?, Category = ?, Description = ?, Price = ?, ImageURL = ?, Customizations = ? WHERE ID = ?"
    ).bind(
      data.Name, data.Category, data.Description, data.Price, 
      data.ImageURL, JSON.stringify(data.Customizations || []), itemId
    ).run();
    return c.json({ success: true });
  } catch (e) {
    return c.json({ error: 'Failed to update menu item' }, 500);
  }
});

/**
 * PUT /menu/:itemId/availability
 */
app.put('/menu/:itemId/availability', async (c) => {
  const itemId = c.req.param('itemId');
  try {
    const item = await c.env.DB.prepare("SELECT Available FROM Menu WHERE ID = ?").bind(itemId).first();
    if (!item) return c.json({ error: 'Item not found' }, 404);
    const newAvailability = item.Available === 1 ? 0 : 1;
    await c.env.DB.prepare("UPDATE Menu SET Available = ? WHERE ID = ?").bind(newAvailability, itemId).run();
    return c.json({ success: true, available: newAvailability === 1 });
  } catch (e) {
    return c.json({ error: 'Failed to toggle availability' }, 500);
  }
});

/**
 * DELETE /menu/:itemId
 */
app.delete('/menu/:itemId', async (c) => {
  const itemId = c.req.param('itemId');
  try {
    const info = await c.env.DB.prepare("DELETE FROM Menu WHERE ID = ?").bind(itemId).run();
    return info.success ? c.json({ success: true }) : c.json({ error: 'Item not found' }, 404);
  } catch (e) {
    return c.json({ error: 'Failed to delete menu item' }, 500);
  }
});

export default app;
