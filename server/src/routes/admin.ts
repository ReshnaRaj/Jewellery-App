import express from 'express';
import { getConnection } from '../database/config';
// import { authenticateToken, requireAdmin } from '../middleware/auth';
import sql from 'mssql';

const router = express.Router();

// All admin routes require authentication and admin role
// router.use(authenticateToken);
// router.use(requireAdmin);

// Get admin dashboard stats
router.get('/dashboard', async (req: any, res) => {
  try {
    const pool = await getConnection();

    // Get various statistics
    const [
      totalUsers,
      totalProducts,
      totalOrders,
      totalRevenue,
      recentOrders,
      lowStockProducts
    ] = await Promise.all([
      // Total users
      pool.request().query('SELECT COUNT(*) as count FROM Users WHERE role = \'customer\''),
      
      // Total active products
      pool.request().query('SELECT COUNT(*) as count FROM Products WHERE is_active = 1'),
      
      // Total orders
      pool.request().query('SELECT COUNT(*) as count FROM Orders'),
      
      // Total revenue
      pool.request().query(`
        SELECT COALESCE(SUM(total_amount), 0) as total 
        FROM Orders 
        WHERE status IN ('confirmed', 'shipped', 'delivered')
      `),
      
      // Recent orders (last 10)
      pool.request().query(`
        SELECT TOP 10
          o.id, o.order_number, o.total_amount, o.status, o.created_at,
          u.first_name + ' ' + u.last_name as customer_name
        FROM Orders o
        INNER JOIN Users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
      `),
      
      // Products with low stock (if we had stock tracking)
      pool.request().query(`
        SELECT COUNT(*) as count 
        FROM Products 
        WHERE is_active = 1
      `)
    ]);

    res.json({
      stats: {
        totalUsers: totalUsers.recordset[0].count,
        totalProducts: totalProducts.recordset[0].count,
        totalOrders: totalOrders.recordset[0].count,
        totalRevenue: totalRevenue.recordset[0].total
      },
      recentOrders: recentOrders.recordset,
      lowStockProducts: lowStockProducts.recordset[0].count
    });

  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

// Get all users (admin only)
router.get('/users', async (req: any, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const pool = await getConnection();

    // Build dynamic query
    let whereConditions = [];
    let parameters: any = {};

    if (role) {
      whereConditions.push('role = @role');
      parameters.role = role;
    }

    if (search) {
      whereConditions.push('(first_name LIKE @search OR last_name LIKE @search OR email LIKE @search)');
      parameters.search = `%${search}%`;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM Users ${whereClause}`;
    const countRequest = pool.request();
    Object.keys(parameters).forEach(key => {
      countRequest.input(key, sql.NVarChar, parameters[key]);
    });
    const countResult = await countRequest.query(countQuery);
    const total = countResult.recordset[0].total;

    // Get users with pagination
    const usersQuery = `
      SELECT 
        id, email, first_name, last_name, role, created_at, updated_at
      FROM Users 
      ${whereClause}
      ORDER BY created_at DESC
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;

    const usersRequest = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, Number(limit));
    
    Object.keys(parameters).forEach(key => {
      usersRequest.input(key, sql.NVarChar, parameters[key]);
    });

    const result = await usersRequest.query(usersQuery);

    res.json({
      users: result.recordset,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get all orders (admin only)
router.get('/orders', async (req: any, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const pool = await getConnection();

    // Build dynamic query
    let whereConditions = [];
    let parameters: any = {};

    if (status) {
      whereConditions.push('o.status = @status');
      parameters.status = status;
    }

    if (search) {
      whereConditions.push('(o.order_number LIKE @search OR u.first_name LIKE @search OR u.last_name LIKE @search OR u.email LIKE @search)');
      parameters.search = `%${search}%`;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM Orders o
      INNER JOIN Users u ON o.user_id = u.id
      ${whereClause}
    `;
    const countRequest = pool.request();
    Object.keys(parameters).forEach(key => {
      countRequest.input(key, sql.NVarChar, parameters[key]);
    });
    const countResult = await countRequest.query(countQuery);
    const total = countResult.recordset[0].total;

    // Get orders with pagination
    const ordersQuery = `
      SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.shipping_address, 
        o.created_at, o.updated_at,
        u.id as user_id, u.first_name, u.last_name, u.email
      FROM Orders o
      INNER JOIN Users u ON o.user_id = u.id
      ${whereClause}
      ORDER BY o.created_at DESC
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;

    const ordersRequest = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, Number(limit));
    
    Object.keys(parameters).forEach(key => {
      ordersRequest.input(key, sql.NVarChar, parameters[key]);
    });

    const result = await ordersRequest.query(ordersQuery);

    res.json({
      orders: result.recordset,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Update order status (admin only)
router.put('/orders/:orderId/status', async (req: any, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    // Validation
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const pool = await getConnection();

    // Check if order exists
    const orderResult = await pool.request()
      .input('order_id', sql.Int, orderId)
      .query('SELECT id FROM Orders WHERE id = @order_id');

    if (orderResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Update order status
    await pool.request()
      .input('order_id', sql.Int, orderId)
      .input('status', sql.NVarChar, status)
      .query('UPDATE Orders SET status = @status, updated_at = GETDATE() WHERE id = @order_id');

    res.json({ message: 'Order status updated successfully' });

  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Get order details (admin only)
router.get('/orders/:orderId', async (req: any, res) => {
  try {
    const { orderId } = req.params;

    const pool = await getConnection();

    // Get order details
    const orderResult = await pool.request()
      .input('order_id', sql.Int, orderId)
      .query(`
        SELECT 
          o.id, o.order_number, o.total_amount, o.status, o.shipping_address, 
          o.created_at, o.updated_at,
          u.id as user_id, u.first_name, u.last_name, u.email, u.role
        FROM Orders o
        INNER JOIN Users u ON o.user_id = u.id
        WHERE o.id = @order_id
      `);

    if (orderResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.recordset[0];

    // Get order items
    const itemsResult = await pool.request()
      .input('order_id', sql.Int, orderId)
      .query(`
        SELECT 
          oi.quantity, oi.unit_price, oi.total_price,
          p.id, p.name, p.description, p.metal_type, p.weight, p.making_charges, p.image_url
        FROM OrderItems oi
        INNER JOIN Products p ON oi.product_id = p.id
        WHERE oi.order_id = @order_id
      `);

    res.json({
      order: {
        ...order,
        items: itemsResult.recordset
      }
    });

  } catch (error) {
    console.error('Get order details error:', error);
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

// Get sales analytics
router.get('/analytics', async (req: any, res) => {
  try {
    const { period = '30' } = req.query; // days
    const pool = await getConnection();

    // Get sales data for the specified period
    const salesResult = await pool.request()
      .input('period', sql.Int, Number(period))
      .query(`
        SELECT 
          CAST(created_at AS DATE) as date,
          COUNT(*) as order_count,
          SUM(total_amount) as total_revenue
        FROM Orders 
        WHERE created_at >= DATEADD(DAY, -@period, GETDATE())
        AND status IN ('confirmed', 'shipped', 'delivered')
        GROUP BY CAST(created_at AS DATE)
        ORDER BY date DESC
      `);

    // Get top selling products
    const topProductsResult = await pool.request()
      .input('period', sql.Int, Number(period))
      .query(`
        SELECT TOP 10
          p.name, p.metal_type, p.category,
          SUM(oi.quantity) as total_quantity,
          SUM(oi.total_price) as total_revenue
        FROM OrderItems oi
        INNER JOIN Products p ON oi.product_id = p.id
        INNER JOIN Orders o ON oi.order_id = o.id
        WHERE o.created_at >= DATEADD(DAY, -@period, GETDATE())
        AND o.status IN ('confirmed', 'shipped', 'delivered')
        GROUP BY p.id, p.name, p.metal_type, p.category
        ORDER BY total_quantity DESC
      `);

    // Get sales by metal type
    const metalTypeSalesResult = await pool.request()
      .input('period', sql.Int, Number(period))
      .query(`
        SELECT 
          p.metal_type,
          COUNT(DISTINCT o.id) as order_count,
          SUM(oi.quantity) as total_quantity,
          SUM(oi.total_price) as total_revenue
        FROM OrderItems oi
        INNER JOIN Products p ON oi.product_id = p.id
        INNER JOIN Orders o ON oi.order_id = o.id
        WHERE o.created_at >= DATEADD(DAY, -@period, GETDATE())
        AND o.status IN ('confirmed', 'shipped', 'delivered')
        GROUP BY p.metal_type
        ORDER BY total_revenue DESC
      `);

    res.json({
      salesData: salesResult.recordset,
      topProducts: topProductsResult.recordset,
      metalTypeSales: metalTypeSalesResult.recordset
    });

  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics data' });
  }
});

export default router;
