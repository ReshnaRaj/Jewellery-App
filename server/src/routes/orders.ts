import express from 'express';
import { getConnection } from '../database/config';
import { authenticateToken, requireCustomer } from '../middleware/auth';
import sql from 'mssql';

const router = express.Router();

// Create order from cart
router.post('/checkout', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { shippingAddress } = req.body;
    const userId = req.user.id;

    // Validation
    if (!shippingAddress) {
      return res.status(400).json({ error: 'Shipping address is required' });
    }

    const pool = await getConnection();

    // Start transaction
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      // Get cart items with current prices
      const cartResult = await transaction.request()
        .input('user_id', sql.Int, userId)
        .query(`
          SELECT 
            c.id as cart_id, c.product_id, c.quantity,
            p.name, p.metal_type, p.weight, p.making_charges
          FROM Carts c
          INNER JOIN Products p ON c.product_id = p.id
          WHERE c.user_id = @user_id AND p.is_active = 1
        `);

      if (cartResult.recordset.length === 0) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Cart is empty' });
      }

      // Get current metal rates
      const ratesResult = await transaction.request()
        .query(`
          SELECT TOP 1 gold_24k, gold_22k, gold_18k, platinum, silver
          FROM MetalRates 
          ORDER BY date DESC, created_at DESC
        `);

      if (ratesResult.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Metal rates not found' });
      }

      const rates = ratesResult.recordset[0];

      // Calculate order total
      let totalAmount = 0;
      const orderItems = [];

      for (const item of cartResult.recordset) {
        // Calculate unit price based on metal type
        let unitPrice = 0;
        switch (item.metal_type) {
          case '24K':
            unitPrice = item.weight * rates.gold_24k + item.making_charges;
            break;
          case '22K':
            unitPrice = item.weight * rates.gold_22k + item.making_charges;
            break;
          case '18K':
            unitPrice = item.weight * rates.gold_18k + item.making_charges;
            break;
          case 'platinum':
            unitPrice = item.weight * rates.platinum + item.making_charges;
            break;
          case 'silver':
            unitPrice = item.weight * rates.silver + item.making_charges;
            break;
        }

        const itemTotal = unitPrice * item.quantity;
        totalAmount += itemTotal;

        orderItems.push({
          productId: item.product_id,
          quantity: item.quantity,
          unitPrice: Math.round(unitPrice * 100) / 100,
          totalPrice: Math.round(itemTotal * 100) / 100
        });
      }

      // Generate order number
      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

      // Create order
      const orderResult = await transaction.request()
        .input('user_id', sql.Int, userId)
        .input('order_number', sql.NVarChar, orderNumber)
        .input('total_amount', sql.Decimal(12,2), Math.round(totalAmount * 100) / 100)
        .input('shipping_address', sql.NVarChar, shippingAddress)
        .query(`
          INSERT INTO Orders (user_id, order_number, total_amount, shipping_address)
          OUTPUT INSERTED.id
          VALUES (@user_id, @order_number, @total_amount, @shipping_address)
        `);

      const orderId = orderResult.recordset[0].id;

      // Create order items
      for (const item of orderItems) {
        await transaction.request()
          .input('order_id', sql.Int, orderId)
          .input('product_id', sql.Int, item.productId)
          .input('quantity', sql.Int, item.quantity)
          .input('unit_price', sql.Decimal(10,2), item.unitPrice)
          .input('total_price', sql.Decimal(12,2), item.totalPrice)
          .query(`
            INSERT INTO OrderItems (order_id, product_id, quantity, unit_price, total_price)
            VALUES (@order_id, @product_id, @quantity, @unit_price, @total_price)
          `);
      }

      // Clear cart
      await transaction.request()
        .input('user_id', sql.Int, userId)
        .query('DELETE FROM Carts WHERE user_id = @user_id');

      // Commit transaction
      await transaction.commit();

      res.status(201).json({
        message: 'Order created successfully',
        order: {
          id: orderId,
          orderNumber,
          totalAmount: Math.round(totalAmount * 100) / 100,
          status: 'pending',
          items: orderItems
        }
      });

    } catch (error) {
      await transaction.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Get user's orders
router.get('/', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const pool = await getConnection();

    // Get total count
    const countResult = await pool.request()
      .input('user_id', sql.Int, userId)
      .query('SELECT COUNT(*) as total FROM Orders WHERE user_id = @user_id');

    const total = countResult.recordset[0].total;

    // Get orders with pagination
    const ordersResult = await pool.request()
      .input('user_id', sql.Int, userId)
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, Number(limit))
      .query(`
        SELECT 
          id, order_number, total_amount, status, shipping_address, created_at, updated_at
        FROM Orders 
        WHERE user_id = @user_id
        ORDER BY created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

    // Get order items for each order
    const orders = [];
    for (const order of ordersResult.recordset) {
      const itemsResult = await pool.request()
        .input('order_id', sql.Int, order.id)
        .query(`
          SELECT 
            oi.quantity, oi.unit_price, oi.total_price,
            p.name, p.metal_type, p.image_url
          FROM OrderItems oi
          INNER JOIN Products p ON oi.product_id = p.id
          WHERE oi.order_id = @order_id
        `);

      orders.push({
        id: order.id,
        orderNumber: order.order_number,
        totalAmount: order.total_amount,
        status: order.status,
        shippingAddress: order.shipping_address,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: itemsResult.recordset
      });
    }

    res.json({
      orders,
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

// Get single order details
router.get('/:orderId', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    const pool = await getConnection();

    // Get order details
    const orderResult = await pool.request()
      .input('order_id', sql.Int, orderId)
      .input('user_id', sql.Int, userId)
      .query(`
        SELECT 
          id, order_number, total_amount, status, shipping_address, created_at, updated_at
        FROM Orders 
        WHERE id = @order_id AND user_id = @user_id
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
        id: order.id,
        orderNumber: order.order_number,
        totalAmount: order.total_amount,
        status: order.status,
        shippingAddress: order.shipping_address,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: itemsResult.recordset
      }
    });

  } catch (error) {
    console.error('Get order details error:', error);
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

// Cancel order (only if status is pending)
router.put('/:orderId/cancel', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    const pool = await getConnection();

    // Check if order exists and belongs to user
    const orderResult = await pool.request()
      .input('order_id', sql.Int, orderId)
      .input('user_id', sql.Int, userId)
      .query('SELECT id, status FROM Orders WHERE id = @order_id AND user_id = @user_id');

    if (orderResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.recordset[0];

    if (order.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending orders can be cancelled' });
    }

    // Update order status
    await pool.request()
      .input('order_id', sql.Int, orderId)
      .query('UPDATE Orders SET status = \'cancelled\', updated_at = GETDATE() WHERE id = @order_id');

    res.json({ message: 'Order cancelled successfully' });

  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

export default router;
