// Itty-router is a lightweight router for Cloudflare Workers
// Run `npm install itty-router` to add it to your project.
import { Router, error, json } from 'itty-router';

const router = Router();

// ===================== HELPERS =====================
// Helper to add CORS headers to a response
const withCORS = (response) => {
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return response;
};

// Handle preflight OPTIONS requests for CORS
router.options('*', () => {
  const response = new Response(null, { status: 204 });
  // We don't need to call withCORS here because the fetch handler does it
  return response;
});


// ===================== API ENDPOINTS =====================

/**
 * GET /menu
 * Retrieves all available menu items from the D1 database.
 */
router.get('/menu', async (request, env) => {
  try {
    const { results } = await env.DB.prepare("SELECT * FROM Menu ORDER BY Name").all();

    // Process results to match the frontend's expected format
    const menu = results.map(item => ({
      ...item,
      Price: parseFloat(item.Price) || 0,
      Available: item.Available === 1,
      // The customizations are stored as a JSON string, so we parse it
      Customizations: item.Customizations ? JSON.parse(item.Customizations) : []
    }));

    return json(menu);

  } catch (e) {
    console.error(e);
    // Use the itty-router error helper for a consistent error response
    return error(500, { message: 'Failed to retrieve menu.', error: e.message });
  }
});

/**
 * GET /categories
 * Retrieves all unique menu item categories.
 */
router.get('/categories', async (request, env) => {
  try {
    // DISTINCT is more efficient than processing in Javascript
    const { results } = await env.DB.prepare("SELECT DISTINCT Category FROM Menu ORDER BY Category").all();

    const categories = results.map(row => row.Category);
    return json(categories);

  } catch (e) {
    console.error(e);
    return error(500, { message: 'Failed to retrieve categories.', error: e.message });
  }
});

/**
 * GET /settings
 * Retrieves application settings as a key-value object.
 */
router.get('/settings', async (request, env) => {
  try {
    const { results } = await env.DB.prepare("SELECT * FROM Settings").all();
    const settings = {};
    results.forEach(row => {
      settings[row.Key] = row.Value;
    });
    return json(settings);
  } catch (e) {
    console.error(e);
    return error(500, { message: 'Failed to retrieve settings.', error: e.message });
  }
});

/**
 * GET /orders
 * Retrieves all orders, with an optional status filter for the admin panel.
 * e.g., /orders?status=Pending
 */
router.get('/orders', async ({ query }, env) => {
  const statusFilter = query.status;
  try {
    let stmt;
    if (statusFilter && statusFilter !== 'All') {
      stmt = env.DB.prepare("SELECT * FROM Orders WHERE Status = ? ORDER BY CreatedAt DESC").bind(statusFilter);
    } else {
      stmt = env.DB.prepare("SELECT * FROM Orders ORDER BY CreatedAt DESC");
    }
    const { results } = await stmt.all();
    // Parse the JSON string for items in each order
    const orders = results.map(o => ({ ...o, Items: JSON.parse(o.Items || '[]') }));
    return json(orders);
  } catch (e) {
    console.error(e);
    return error(500, { message: 'Failed to retrieve orders.', error: e.message });
  }
});

/**
 * GET /orders/user/:userId
 * Retrieves all orders for a specific user.
 */
router.get('/orders/user/:userId', async ({ params }, env) => {
  const userId = params.userId;
  if (!userId) return error(400, 'User ID is required.');

  try {
    const { results } = await env.DB.prepare("SELECT * FROM Orders WHERE UserID = ? ORDER BY CreatedAt DESC").bind(userId).all();
    const orders = results.map(o => ({ ...o, Items: JSON.parse(o.Items || '[]') }));
    return json(orders);
  } catch (e) {
    console.error(e);
    return error(500, { message: 'Failed to retrieve user orders.', error: e.message });
  }
});

/**
 * GET /orders/:orderId
 * Retrieves a single order by its ID.
 */
router.get('/orders/:orderId', async ({ params }, env) => {
  const orderId = params.orderId;
  if (!orderId) return error(400, 'Order ID is required.');

  try {
    const order = await env.DB.prepare("SELECT * FROM Orders WHERE ID = ?").bind(orderId).first();
    if (!order) return error(404, 'Order not found.');
    
    // Parse the JSON string for items
    order.Items = JSON.parse(order.Items || '[]');
    return json(order);
  } catch (e) {
    console.error(e);
    return error(500, { message: 'Failed to retrieve order.', error: e.message });
  }
});

/**
 * GET /dashboard-stats
 * Retrieves statistics for the admin dashboard.
 */
router.get('/dashboard-stats', async (request, env) => {
    try {
        const today_str = new Date().toISOString().slice(0, 10) + '%';
        
        // Batch all D1 queries for performance
        const D1_REPORTS = [
            env.DB.prepare("SELECT COUNT(*) as totalOrders, SUM(Total) as totalRevenue FROM Orders").first(),
            env.DB.prepare("SELECT COUNT(*) as pendingOrders FROM Orders WHERE Status = 'Pending'").first(),
            env.DB.prepare("SELECT COUNT(*) as totalUsers FROM Users").first(),
            env.DB.prepare("SELECT COUNT(*) as todayOrders, SUM(Total) as todayRevenue FROM Orders WHERE CreatedAt LIKE ?").bind(today_str).first()
        ];
        
        const [totalStats, pendingStats, userStats, todayStats] = await Promise.all(D1_REPORTS);
        
        const stats = {
            totalOrders: totalStats?.totalOrders || 0,
            totalRevenue: totalStats?.totalRevenue || 0,
            pendingOrders: pendingStats?.pendingOrders || 0,
            totalUsers: userStats?.totalUsers || 0,
            todayOrders: todayStats?.todayOrders || 0,
            todayRevenue: todayStats?.todayRevenue || 0,
        };
        return json(stats);
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to retrieve dashboard stats.', error: e.message });
    }
});


// ===================== USER & AUTH ENDPOINTS =====================

/**
 * POST /register
 * Registers a new user.
 */
router.post('/register', async (request, env) => {
    const { name, email, phone, password, address } = await request.json();
    if (!name || !email || !password) {
        return error(400, 'Name, email, and password are required.');
    }

    try {
        const existingUser = await env.DB.prepare("SELECT ID FROM Users WHERE Email = ?").bind(email).first();
        if (existingUser) {
            return error(409, 'Email already registered.');
        }

        const id = generateId('U');
        const passwordHash = await hashPassword(password);
        const now = new Date().toISOString();

        await env.DB.prepare(
            "INSERT INTO Users (ID, Name, Email, Phone, PasswordHash, Address, CreatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(id, name, email, phone || '', passwordHash, address || '', now).run();
        
        const user = { ID: id, Name: name, Email: email, Phone: phone || '', Address: address || '' };
        return json({ success: true, user });

    } catch (e) {
        console.error(e);
        return error(500, { message: 'Registration failed.', error: e.message });
    }
});

/**
 * POST /login
 * Logs in a user.
 */
router.post('/login', async (request, env) => {
    const { email, password } = await request.json();
    if (!email || !password) {
        return error(400, 'Email and password are required.');
    }

    try {
        const user = await env.DB.prepare("SELECT * FROM Users WHERE Email = ?").bind(email).first();
        const passwordHash = await hashPassword(password);

        if (user && user.PasswordHash === passwordHash) {
            const userData = { ID: user.ID, Name: user.Name, Email: user.Email, Phone: user.Phone, Address: user.Address };
            return json({ success: true, user: userData });
        } else {
            return error(401, 'Invalid email or password.');
        }
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Login failed.', error: e.message });
    }
});

/**
 * POST /admin/login
 * Simple password check for the admin panel.
 */
router.post('/admin/login', async (request, env) => {
    const { password } = await request.json();
    // In a real app, this should be a secure comparison, not a hardcoded string.
    if (password === 'admin123') {
        return json({ success: true });
    }
    return error(401, 'Invalid admin password.');
});


// ===================== ORDER ENDPOINTS =====================

/**
 * POST /orders
 * Places a new order.
 */
router.post('/orders', async (request, env) => {
    const orderData = await request.json();
    if (!orderData || !orderData.items || orderData.items.length === 0) {
        return error(400, 'Order data and items are required.');
    }

    try {
        const settingsRes = await env.DB.prepare("SELECT * FROM Settings").all();
        const settings = {};
        settingsRes.results.forEach(row => { settings[row.Key] = row.Value; });

        const id = 'ORD' + new Date().getTime().toString().slice(-8);
        const subtotal = parseFloat(orderData.subtotal);
        const deliveryFee = orderData.orderType === 'delivery' ? parseFloat(settings.DeliveryFee || 3.99) : 0;
        const taxRate = parseFloat(settings.TaxRate || 0.08);
        const tax = Math.round(subtotal * taxRate * 100) / 100;
        const total = Math.round((subtotal + deliveryFee + tax) * 100) / 100;
        const now = new Date().toISOString();

        await env.DB.prepare(
            "INSERT INTO Orders (ID, UserID, UserName, UserEmail, UserPhone, Items, Subtotal, DeliveryFee, Tax, Total, Status, OrderType, Address, Notes, CreatedAt, UpdatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(
            id, orderData.userId || 'guest', orderData.userName, orderData.userEmail,
            orderData.userPhone, JSON.stringify(orderData.items), subtotal, deliveryFee,
            tax, total, 'Pending', orderData.orderType, orderData.address || '', orderData.notes || '', now, now
        ).run();

        return json({ success: true, orderId: id, total, deliveryFee, tax });
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to place order.', error: e.message });
    }
});

/**
 * PUT /orders/:orderId/status
 * Updates the status of an order (for admin).
 */
router.put('/orders/:orderId/status', async ({ params, query }, env) => {
    const orderId = params.orderId;
    const status = query.status;
    if (!orderId || !status) {
        return error(400, 'Order ID and status are required.');
    }
    try {
        const now = new Date().toISOString();
        const info = await env.DB.prepare("UPDATE Orders SET Status = ?, UpdatedAt = ? WHERE ID = ?").bind(status, now, orderId).run();

        if (info.changes > 0) {
            return json({ success: true });
        } else {
            return error(404, 'Order not found or status not changed.');
        }
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to update order status.', error: e.message });
    }
});


// ===================== MENU MANAGEMENT (ADMIN) =====================

/**
 * POST /menu
 * Adds a new item to the menu.
 */
router.post('/menu', async (request, env) => {
    const item = await request.json();
    if (!item || !item.Name || !item.Category || !item.Price) {
        return error(400, 'Name, Category, and Price are required.');
    }
    try {
        const id = generateId('M');
        const customStr = JSON.stringify(item.Customizations || []);
        await env.DB.prepare(
            "INSERT INTO Menu (ID, Category, Name, Description, Price, ImageURL, Available, Customizations) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(id, item.Category, item.Name, item.Description, item.Price, item.ImageURL || '', 1, customStr).run();

        return json({ success: true, id: id });
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to add menu item.', error: e.message });
    }
});

/**
 * PUT /menu/:itemId
 * Updates an existing menu item.
 */
router.put('/menu/:itemId', async (request, env) => {
    const itemId = request.params.itemId;
    const item = await request.json();
    if (!item) return error(400, 'Item data is required.');
    
    try {
        const customStr = JSON.stringify(item.Customizations || []);
        const info = await env.DB.prepare(
            "UPDATE Menu SET Category=?, Name=?, Description=?, Price=?, ImageURL=?, Available=?, Customizations=? WHERE ID = ?"
        ).bind(item.Category, item.Name, item.Description, item.Price, item.ImageURL, item.Available ? 1 : 0, customStr, itemId).run();

        if (info.changes > 0) {
            return json({ success: true });
        } else {
            return error(404, 'Item not found or data is the same.');
        }
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to update menu item.', error: e.message });
    }
});

/**
 * PUT /menu/:itemId/availability
 * Toggles the availability of a menu item.
 */
router.put('/menu/:itemId/availability', async (request, env) => {
    const itemId = request.params.itemId;
    try {
        const item = await env.DB.prepare("SELECT Available FROM Menu WHERE ID = ?").bind(itemId).first();
        if (!item) return error(404, 'Item not found.');

        const newAvailability = item.Available === 1 ? 0 : 1;
        await env.DB.prepare("UPDATE Menu SET Available = ? WHERE ID = ?").bind(newAvailability, itemId).run();
        
        return json({ success: true, available: newAvailability === 1 });
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to toggle availability.', error: e.message });
    }
});

/**
 * DELETE /menu/:itemId
 * Deletes a menu item.
 */
router.delete('/menu/:itemId', async ({ params }, env) => {
    const itemId = params.itemId;
    try {
        const info = await env.DB.prepare("DELETE FROM Menu WHERE ID = ?").bind(itemId).run();
        if (info.changes > 0) {
            return json({ success: true });
        } else {
            return error(404, 'Item not found.');
        }
    } catch (e) {
        console.error(e);
        return error(500, { message: 'Failed to delete menu item.', error: e.message });
    }
});


// ===================== WORKER-SPECIFIC HELPERS =====================

/**
 * Generates a unique ID with a given prefix.
 */
function generateId(prefix) {
  return prefix + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
}

/**
 * Hashes a password using SHA-256 (via Web Crypto API).
 * This matches the algorithm used in the original Google Apps Script.
 */
async function hashPassword(password) {
  const encoder = new TextEncoder();
  // The 'salt' should ideally be unique per user and stored in the DB
  const data = encoder.encode(password + 'foodorder_salt_2024');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}



// ===================== BOILERPLATE =====================

// Catch-all for 404s
router.all('*', () => error(404, 'Not Found'));

export default {
  // The main fetch handler for the Worker
  async fetch(request, env, ctx) {
    let response;
    try {
      // Handle the request with the router
      response = await router.handle(request, env, ctx);
    } catch (err) {
      // If the router throws an error, generate a response from it
      console.error("Caught error in fetch handler:", err);
      response = error(err);
    }
    // Add CORS headers to all responses
    return withCORS(response);
  },
};
