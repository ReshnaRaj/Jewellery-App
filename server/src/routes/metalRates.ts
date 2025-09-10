import express from 'express';
import { getConnection } from '../database/config';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import sql from 'mssql';

const router = express.Router();

// Get latest metal rates (public endpoint)
router.get('/latest', async (req, res) => {
  try {
    const pool = await getConnection();

    const result = await pool.request()
      .query(`
        SELECT TOP 1 
          gold_24k, gold_22k, gold_18k, platinum, silver, date, created_at
        FROM MetalRates 
        ORDER BY date DESC, created_at DESC
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'No metal rates found' });
    }

    const rates = result.recordset[0];
    res.json({
      rates: {
        gold24k: rates.gold_24k,
        gold22k: rates.gold_22k,
        gold18k: rates.gold_18k,
        platinum: rates.platinum,
        silver: rates.silver,
        date: rates.date,
        lastUpdated: rates.created_at
      }
    });

  } catch (error) {
    console.error('Get latest rates error:', error);
    res.status(500).json({ error: 'Failed to fetch metal rates' });
  }
});

// Get metal rates history (admin only)
router.get('/history', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const pool = await getConnection();

    // Get total count
    const countResult = await pool.request()
      .query('SELECT COUNT(*) as total FROM MetalRates');

    const total = countResult.recordset[0].total;

    // Get rates with pagination
    const result = await pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, Number(limit))
      .query(`
        SELECT 
          mr.id, mr.gold_24k, mr.gold_22k, mr.gold_18k, mr.platinum, mr.silver, 
          mr.date, mr.created_at,
          u.first_name + ' ' + u.last_name as created_by_name
        FROM MetalRates mr
        INNER JOIN Users u ON mr.created_by = u.id
        ORDER BY mr.date DESC, mr.created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

    res.json({
      rates: result.recordset,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Get rates history error:', error);
    res.status(500).json({ error: 'Failed to fetch rates history' });
  }
});

// Create new metal rates (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { gold24k, gold22k, gold18k, platinum, silver, date } = req.body;

    // Validation
    if (!gold24k || !gold22k || !gold18k || !platinum || !silver) {
      return res.status(400).json({ error: 'All metal rates are required' });
    }

    if (gold24k <= 0 || gold22k <= 0 || gold18k <= 0 || platinum <= 0 || silver <= 0) {
      return res.status(400).json({ error: 'All rates must be positive numbers' });
    }

    const rateDate = date ? new Date(date) : new Date();
    const today = new Date().toISOString().split('T')[0];
    const inputDate = rateDate.toISOString().split('T')[0];

    const pool = await getConnection();

    // Check if rates already exist for this date
    const existingRates = await pool.request()
      .input('date', sql.Date, inputDate)
      .query('SELECT id FROM MetalRates WHERE date = @date');

    if (existingRates.recordset.length > 0) {
      return res.status(409).json({ error: 'Rates already exist for this date' });
    }

    // Create new rates
    const result = await pool.request()
      .input('gold_24k', sql.Decimal(10,2), gold24k)
      .input('gold_22k', sql.Decimal(10,2), gold22k)
      .input('gold_18k', sql.Decimal(10,2), gold18k)
      .input('platinum', sql.Decimal(10,2), platinum)
      .input('silver', sql.Decimal(10,2), silver)
      .input('date', sql.Date, inputDate)
      .input('created_by', sql.Int, req.user!.id)
      .query(`
        INSERT INTO MetalRates (gold_24k, gold_22k, gold_18k, platinum, silver, date, created_by)
        OUTPUT INSERTED.id, INSERTED.gold_24k, INSERTED.gold_22k, INSERTED.gold_18k, 
               INSERTED.platinum, INSERTED.silver, INSERTED.date, INSERTED.created_at
        VALUES (@gold_24k, @gold_22k, @gold_18k, @platinum, @silver, @date, @created_by)
      `);

    const newRates = result.recordset[0];

    res.status(201).json({
      message: 'Metal rates created successfully',
      rates: {
        id: newRates.id,
        gold24k: newRates.gold_24k,
        gold22k: newRates.gold_22k,
        gold18k: newRates.gold_18k,
        platinum: newRates.platinum,
        silver: newRates.silver,
        date: newRates.date,
        createdAt: newRates.created_at
      }
    });

  } catch (error) {
    console.error('Create rates error:', error);
    res.status(500).json({ error: 'Failed to create metal rates' });
  }
});

// Update metal rates (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { gold24k, gold22k, gold18k, platinum, silver } = req.body;

    // Validation
    if (!gold24k || !gold22k || !gold18k || !platinum || !silver) {
      return res.status(400).json({ error: 'All metal rates are required' });
    }

    if (gold24k <= 0 || gold22k <= 0 || gold18k <= 0 || platinum <= 0 || silver <= 0) {
      return res.status(400).json({ error: 'All rates must be positive numbers' });
    }

    const pool = await getConnection();

    // Check if rates exist
    const existingRates = await pool.request()
      .input('id', sql.Int, id)
      .query('SELECT id FROM MetalRates WHERE id = @id');

    if (existingRates.recordset.length === 0) {
      return res.status(404).json({ error: 'Metal rates not found' });
    }

    // Update rates
    const result = await pool.request()
      .input('id', sql.Int, id)
      .input('gold_24k', sql.Decimal(10,2), gold24k)
      .input('gold_22k', sql.Decimal(10,2), gold22k)
      .input('gold_18k', sql.Decimal(10,2), gold18k)
      .input('platinum', sql.Decimal(10,2), platinum)
      .input('silver', sql.Decimal(10,2), silver)
      .query(`
        UPDATE MetalRates 
        SET gold_24k = @gold_24k, gold_22k = @gold_22k, gold_18k = @gold_18k, 
            platinum = @platinum, silver = @silver
        WHERE id = @id
      `);

    res.json({ message: 'Metal rates updated successfully' });

  } catch (error) {
    console.error('Update rates error:', error);
    res.status(500).json({ error: 'Failed to update metal rates' });
  }
});

// Delete metal rates (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const pool = await getConnection();

    // Check if rates exist
    const existingRates = await pool.request()
      .input('id', sql.Int, id)
      .query('SELECT id FROM MetalRates WHERE id = @id');

    if (existingRates.recordset.length === 0) {
      return res.status(404).json({ error: 'Metal rates not found' });
    }

    // Delete rates
    await pool.request()
      .input('id', sql.Int, id)
      .query('DELETE FROM MetalRates WHERE id = @id');

    res.json({ message: 'Metal rates deleted successfully' });

  } catch (error) {
    console.error('Delete rates error:', error);
    res.status(500).json({ error: 'Failed to delete metal rates' });
  }
});

export default router;
