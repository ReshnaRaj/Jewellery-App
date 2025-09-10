import express from 'express';
import { getConnection } from '../database/config';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import sql from 'mssql';

const router = express.Router();

// Get all products with filters (public endpoint)
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 12, 
      category, 
      metalType, 
      minPrice, 
      maxPrice, 
      search,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    const offset = (Number(page) - 1) * Number(limit);
    const pool = await getConnection();

    // Build dynamic query
    let whereConditions = ['p.is_active = 1'];
    let parameters: any = {};

    if (category) {
      whereConditions.push('p.category = @category');
      parameters.category = category;
    }

    if (metalType) {
      whereConditions.push('p.metal_type = @metalType');
      parameters.metalType = metalType;
    }

    if (search) {
      whereConditions.push('(p.name LIKE @search OR p.description LIKE @search)');
      parameters.search = `%${search}%`;
    }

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

    // Build price filter conditions
    if (minPrice || maxPrice) {
      const priceConditions = [];
      
      // Calculate price for each metal type
      const metalTypes = ['24K', '22K', '18K', 'platinum', 'silver'];
      const rateFields = ['gold_24k', 'gold_22k', 'gold_18k', 'platinum', 'silver'];
      
      for (let i = 0; i < metalTypes.length; i++) {
        const priceCalc = `(p.weight * ${rates[rateFields[i]]} + p.making_charges)`;
        priceConditions.push(`(p.metal_type = '${metalTypes[i]}' AND ${priceCalc})`);
      }
      
      const priceCondition = `(${priceConditions.join(' OR ')})`;
      
      if (minPrice) {
        whereConditions.push(`(${priceCondition} >= @minPrice)`);
        parameters.minPrice = Number(minPrice);
      }
      
      if (maxPrice) {
        whereConditions.push(`(${priceCondition} <= @maxPrice)`);
        parameters.maxPrice = Number(maxPrice);
      }
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Validate sort parameters
    const allowedSortFields = ['name', 'created_at', 'category', 'metal_type'];
    const sortField = allowedSortFields.includes(sortBy as string) ? sortBy : 'created_at';
    const sortDirection = sortOrder === 'ASC' ? 'ASC' : 'DESC';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM Products p
      ${whereClause}
    `;

    const countRequest = pool.request();
    Object.keys(parameters).forEach(key => {
      countRequest.input(key, sql.NVarChar, parameters[key]);
    });
    const countResult = await countRequest.query(countQuery);
    const total = countResult.recordset[0].total;

    // Get products with calculated prices
    const productsQuery = `
      SELECT 
        p.id, p.name, p.description, p.category, p.metal_type, p.weight, 
        p.making_charges, p.image_url, p.created_at,
        CASE p.metal_type
          WHEN '24K' THEN p.weight * ${rates.gold_24k} + p.making_charges
          WHEN '22K' THEN p.weight * ${rates.gold_22k} + p.making_charges
          WHEN '18K' THEN p.weight * ${rates.gold_18k} + p.making_charges
          WHEN 'platinum' THEN p.weight * ${rates.platinum} + p.making_charges
          WHEN 'silver' THEN p.weight * ${rates.silver} + p.making_charges
        END as current_price
      FROM Products p
      ${whereClause}
      ORDER BY p.${sortField} ${sortDirection}
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;

    const productsRequest = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, Number(limit));
    
    Object.keys(parameters).forEach(key => {
      productsRequest.input(key, sql.NVarChar, parameters[key]);
    });

    const result = await productsRequest.query(productsQuery);

    // Get unique categories and metal types for filters
    const filtersResult = await pool.request()
      .query(`
        SELECT DISTINCT category, metal_type
        FROM Products 
        WHERE is_active = 1
      `);

    const categories = [...new Set(filtersResult.recordset.map(r => r.category))];
    const metalTypes = [...new Set(filtersResult.recordset.map(r => r.metal_type))];

    res.json({
      products: result.recordset,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      },
      filters: {
        categories,
        metalTypes
      }
    });

  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get single product by ID (public endpoint)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await getConnection();

    // Get product details
    const productResult = await pool.request()
      .input('id', sql.Int, id)
      .query(`
        SELECT 
          p.id, p.name, p.description, p.category, p.metal_type, p.weight, 
          p.making_charges, p.image_url, p.created_at, p.updated_at,
          u.first_name + ' ' + u.last_name as created_by_name
        FROM Products p
        INNER JOIN Users u ON p.created_by = u.id
        WHERE p.id = @id AND p.is_active = 1
      `);

    if (productResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = productResult.recordset[0];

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

    // Calculate current price
    let currentPrice = 0;
    switch (product.metal_type) {
      case '24K':
        currentPrice = product.weight * rates.gold_24k + product.making_charges;
        break;
      case '22K':
        currentPrice = product.weight * rates.gold_22k + product.making_charges;
        break;
      case '18K':
        currentPrice = product.weight * rates.gold_18k + product.making_charges;
        break;
      case 'platinum':
        currentPrice = product.weight * rates.platinum + product.making_charges;
        break;
      case 'silver':
        currentPrice = product.weight * rates.silver + product.making_charges;
        break;
    }

    res.json({
      product: {
        ...product,
        currentPrice,
        metalRate: rates[`${product.metal_type.toLowerCase().replace('k', '_k')}`] || 
                  rates[product.metal_type.toLowerCase()]
      }
    });

  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// Create new product (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, description, category, metalType, weight, makingCharges, imageUrl } = req.body;

    // Validation
    if (!name || !category || !metalType || !weight || !makingCharges) {
      return res.status(400).json({ error: 'Name, category, metal type, weight, and making charges are required' });
    }

    const validMetalTypes = ['24K', '22K', '18K', 'platinum', 'silver'];
    if (!validMetalTypes.includes(metalType)) {
      return res.status(400).json({ error: 'Invalid metal type' });
    }

    if (weight <= 0 || makingCharges < 0) {
      return res.status(400).json({ error: 'Weight must be positive and making charges must be non-negative' });
    }

    const pool = await getConnection();

    const result = await pool.request()
      .input('name', sql.NVarChar, name)
      .input('description', sql.NVarChar, description || '')
      .input('category', sql.NVarChar, category)
      .input('metal_type', sql.NVarChar, metalType)
      .input('weight', sql.Decimal(8,3), weight)
      .input('making_charges', sql.Decimal(10,2), makingCharges)
      .input('image_url', sql.NVarChar, imageUrl || '')
      .input('created_by', sql.Int, req.user!.id)
      .query(`
        INSERT INTO Products (name, description, category, metal_type, weight, making_charges, image_url, created_by)
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.description, INSERTED.category, INSERTED.metal_type, 
               INSERTED.weight, INSERTED.making_charges, INSERTED.image_url, INSERTED.created_at
        VALUES (@name, @description, @category, @metal_type, @weight, @making_charges, @image_url, @created_by)
      `);

    const newProduct = result.recordset[0];

    res.status(201).json({
      message: 'Product created successfully',
      product: newProduct
    });

  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update product (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, category, metalType, weight, makingCharges, imageUrl, isActive } = req.body;

    // Validation
    if (!name || !category || !metalType || !weight || !makingCharges) {
      return res.status(400).json({ error: 'Name, category, metal type, weight, and making charges are required' });
    }

    const validMetalTypes = ['24K', '22K', '18K', 'platinum', 'silver'];
    if (!validMetalTypes.includes(metalType)) {
      return res.status(400).json({ error: 'Invalid metal type' });
    }

    if (weight <= 0 || makingCharges < 0) {
      return res.status(400).json({ error: 'Weight must be positive and making charges must be non-negative' });
    }

    const pool = await getConnection();

    // Check if product exists
    const existingProduct = await pool.request()
      .input('id', sql.Int, id)
      .query('SELECT id FROM Products WHERE id = @id');

    if (existingProduct.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Update product
    await pool.request()
      .input('id', sql.Int, id)
      .input('name', sql.NVarChar, name)
      .input('description', sql.NVarChar, description || '')
      .input('category', sql.NVarChar, category)
      .input('metal_type', sql.NVarChar, metalType)
      .input('weight', sql.Decimal(8,3), weight)
      .input('making_charges', sql.Decimal(10,2), makingCharges)
      .input('image_url', sql.NVarChar, imageUrl || '')
      .input('is_active', sql.Bit, isActive !== undefined ? isActive : true)
      .query(`
        UPDATE Products 
        SET name = @name, description = @description, category = @category, 
            metal_type = @metal_type, weight = @weight, making_charges = @making_charges, 
            image_url = @image_url, is_active = @is_active, updated_at = GETDATE()
        WHERE id = @id
      `);

    res.json({ message: 'Product updated successfully' });

  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete product (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const pool = await getConnection();

    // Check if product exists
    const existingProduct = await pool.request()
      .input('id', sql.Int, id)
      .query('SELECT id FROM Products WHERE id = @id');

    if (existingProduct.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Soft delete (set is_active to false)
    await pool.request()
      .input('id', sql.Int, id)
      .query('UPDATE Products SET is_active = 0, updated_at = GETDATE() WHERE id = @id');

    res.json({ message: 'Product deleted successfully' });

  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;
