import express from 'express';
import { getConnection } from '../database/config';
import { authenticateToken, requireCustomer } from '../middleware/auth';
import sql from 'mssql';

const router = express.Router();

// Get user's cart
router.get('/', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const pool = await getConnection();

    // Get current metal rates for price calculation
    const ratesResult = await pool.request()
      .query(`
        SELECT TOP 1 gold_24k, gold_22k, gold_18k, platinum, silver
        FROM MetalRates 
        ORDER BY date DESC, created_at DESC
      `);

    if (ratesResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Metal rates not found' });
    }

    const rates = ratesResult.recordset[0];

    // Get cart items with product details and calculated prices
    const result = await pool.request()
      .input('user_id', sql.Int, userId)
      .query(`
        SELECT 
          c.id as cart_id, c.quantity, c.created_at as added_at,
          p.id, p.name, p.description, p.category, p.metal_type, p.weight, 
          p.making_charges, p.image_url,
          CASE p.metal_type
            WHEN '24K' THEN p.weight * ${rates.gold_24k} + p.making_charges
            WHEN '22K' THEN p.weight * ${rates.gold_22k} + p.making_charges
            WHEN '18K' THEN p.weight * ${rates.gold_18k} + p.making_charges
            WHEN 'platinum' THEN p.weight * ${rates.platinum} + p.making_charges
            WHEN 'silver' THEN p.weight * ${rates.silver} + p.making_charges
          END as unit_price
        FROM Carts c
        INNER JOIN Products p ON c.product_id = p.id
        WHERE c.user_id = @user_id AND p.is_active = 1
        ORDER BY c.created_at DESC
      `);

    // Calculate totals
    let totalItems = 0;
    let totalAmount = 0;

    const cartItems = result.recordset.map(item => {
      const itemTotal = item.unit_price * item.quantity;
      totalItems += item.quantity;
      totalAmount += itemTotal;

      return {
        cartId: item.cart_id,
        product: {
          id: item.id,
          name: item.name,
          description: item.description,
          category: item.category,
          metalType: item.metal_type,
          weight: item.weight,
          makingCharges: item.making_charges,
          imageUrl: item.image_url
        },
        quantity: item.quantity,
        unitPrice: item.unit_price,
        totalPrice: itemTotal,
        addedAt: item.added_at
      };
    });

    res.json({
      items: cartItems,
      summary: {
        totalItems,
        totalAmount: Math.round(totalAmount * 100) / 100 // Round to 2 decimal places
      }
    });

  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Failed to fetch cart' });
  }
});

// Add item to cart
router.post('/add', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const userId = req.user.id;

    // Validation
    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    if (quantity <= 0 || !Number.isInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be a positive integer' });
    }

    const pool = await getConnection();

    // Check if product exists and is active
    const productResult = await pool.request()
      .input('product_id', sql.Int, productId)
      .query('SELECT id, name FROM Products WHERE id = @product_id AND is_active = 1');

    if (productResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found or inactive' });
    }

    // Check if item already exists in cart
    const existingItem = await pool.request()
      .input('user_id', sql.Int, userId)
      .input('product_id', sql.Int, productId)
      .query('SELECT id, quantity FROM Carts WHERE user_id = @user_id AND product_id = @product_id');

    if (existingItem.recordset.length > 0) {
      // Update existing item quantity
      const newQuantity = existingItem.recordset[0].quantity + quantity;
      
      await pool.request()
        .input('user_id', sql.Int, userId)
        .input('product_id', sql.Int, productId)
        .input('quantity', sql.Int, newQuantity)
        .query(`
          UPDATE Carts 
          SET quantity = @quantity, updated_at = GETDATE()
          WHERE user_id = @user_id AND product_id = @product_id
        `);

      res.json({
        message: 'Cart item quantity updated',
        productId,
        newQuantity
      });
    } else {
      // Add new item to cart
      await pool.request()
        .input('user_id', sql.Int, userId)
        .input('product_id', sql.Int, productId)
        .input('quantity', sql.Int, quantity)
        .query(`
          INSERT INTO Carts (user_id, product_id, quantity)
          VALUES (@user_id, @product_id, @quantity)
        `);

      res.status(201).json({
        message: 'Item added to cart',
        productId,
        quantity
      });
    }

  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Failed to add item to cart' });
  }
});

// Update cart item quantity
router.put('/:cartId', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { cartId } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    // Validation
    if (!quantity || quantity <= 0 || !Number.isInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be a positive integer' });
    }

    const pool = await getConnection();

    // Check if cart item exists and belongs to user
    const existingItem = await pool.request()
      .input('cart_id', sql.Int, cartId)
      .input('user_id', sql.Int, userId)
      .query('SELECT id FROM Carts WHERE id = @cart_id AND user_id = @user_id');

    if (existingItem.recordset.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    // Update quantity
    await pool.request()
      .input('cart_id', sql.Int, cartId)
      .input('quantity', sql.Int, quantity)
      .query(`
        UPDATE Carts 
        SET quantity = @quantity, updated_at = GETDATE()
        WHERE id = @cart_id
      `);

    res.json({
      message: 'Cart item quantity updated',
      cartId,
      quantity
    });

  } catch (error) {
    console.error('Update cart item error:', error);
    res.status(500).json({ error: 'Failed to update cart item' });
  }
});

// Remove item from cart
router.delete('/:cartId', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const { cartId } = req.params;
    const userId = req.user.id;

    const pool = await getConnection();

    // Check if cart item exists and belongs to user
    const existingItem = await pool.request()
      .input('cart_id', sql.Int, cartId)
      .input('user_id', sql.Int, userId)
      .query('SELECT id FROM Carts WHERE id = @cart_id AND user_id = @user_id');

    if (existingItem.recordset.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    // Remove item
    await pool.request()
      .input('cart_id', sql.Int, cartId)
      .query('DELETE FROM Carts WHERE id = @cart_id');

    res.json({ message: 'Item removed from cart' });

  } catch (error) {
    console.error('Remove cart item error:', error);
    res.status(500).json({ error: 'Failed to remove cart item' });
  }
});

// Clear entire cart
router.delete('/', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const userId = req.user.id;

    const pool = await getConnection();

    await pool.request()
      .input('user_id', sql.Int, userId)
      .query('DELETE FROM Carts WHERE user_id = @user_id');

    res.json({ message: 'Cart cleared successfully' });

  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ error: 'Failed to clear cart' });
  }
});

// Get cart count (for navbar badge)
router.get('/count', authenticateToken, requireCustomer, async (req: any, res) => {
  try {
    const userId = req.user.id;

    const pool = await getConnection();

    const result = await pool.request()
      .input('user_id', sql.Int, userId)
      .query(`
        SELECT SUM(quantity) as total_items
        FROM Carts c
        INNER JOIN Products p ON c.product_id = p.id
        WHERE c.user_id = @user_id AND p.is_active = 1
      `);

    const totalItems = result.recordset[0].total_items || 0;

    res.json({ count: totalItems });

  } catch (error) {
    console.error('Get cart count error:', error);
    res.status(500).json({ error: 'Failed to get cart count' });
  }
});

export default router;
