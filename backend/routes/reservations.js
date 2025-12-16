const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todas las reservas
router.get('/', async (req, res) => {
  try {
    const { status, start_date, end_date } = req.query;
    
    let query = `
      SELECT r.*, t.table_number 
      FROM reservations r
      LEFT JOIN tables t ON r.table_id = t.id
      WHERE 1=1
    `;
    const params = [];
    
    if (status) {
      params.push(status);
      query += ` AND r.status = $${params.length}`;
    }
    
    if (start_date) {
      params.push(start_date);
      query += ` AND r.reservation_date >= $${params.length}`;
    }
    
    if (end_date) {
      params.push(end_date);
      query += ` AND r.reservation_date <= $${params.length}`;
    }
    
    query += ' ORDER BY r.reservation_date DESC, r.created_at DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener reservas:', error);
    res.status(500).json({ error: 'Error al obtener reservas' });
  }
});

// GET - Obtener una reserva por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT r.*, t.table_number 
       FROM reservations r
       LEFT JOIN tables t ON r.table_id = t.id
       WHERE r.id = $1`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener reserva:', error);
    res.status(500).json({ error: 'Error al obtener reserva' });
  }
});

// POST - Crear nueva reserva
router.post('/', async (req, res) => {
  try {
    const {
      customer_name,
      phone,
      party_size,
      reservation_date,
      table_id,
      notes
    } = req.body;
    
    if (!customer_name || !reservation_date) {
      return res.status(400).json({ error: 'Nombre y fecha son obligatorios' });
    }
    
    const result = await pool.query(
      `INSERT INTO reservations 
       (customer_name, phone, party_size, reservation_date, reservation_time, table_id, notes, status)
       VALUES ($1, $2, $3, $4, '00:00:00', $5, $6, 'pending')
       RETURNING *`,
      [customer_name, phone, party_size, reservation_date, table_id, notes]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear reserva:', error);
    res.status(500).json({ error: 'Error al crear reserva' });
  }
});

// PUT - Actualizar reserva
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      customer_name,
      phone,
      party_size,
      reservation_date,
      table_id,
      notes,
      status
    } = req.body;
    
    if (!customer_name || !reservation_date) {
      return res.status(400).json({ error: 'Nombre y fecha son obligatorios' });
    }
    
    const result = await pool.query(
      `UPDATE reservations 
       SET customer_name=$1, phone=$2, party_size=$3, reservation_date=$4, 
           table_id=$5, notes=$6, status=$7, updated_at=CURRENT_TIMESTAMP
       WHERE id=$8
       RETURNING *`,
      [customer_name, phone, party_size, reservation_date, table_id, notes, status, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al actualizar reserva:', error);
    res.status(500).json({ error: 'Error al actualizar reserva' });
  }
});

// DELETE - Eliminar reserva
router.delete('/:id', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    
    // Obtener información de la reserva
    const reservationResult = await client.query(
      'SELECT status FROM reservations WHERE id=$1',
      [id]
    );
    
    if (reservationResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    const reservation = reservationResult.rows[0];
    
    // Lógica según el estado
    if (reservation.status === 'pending') {
      // PENDIENTE: Devolver items al inventario
      const itemsResult = await client.query(
        'SELECT * FROM reservation_items WHERE reservation_id=$1',
        [id]
      );
      
      for (const item of itemsResult.rows) {
        await client.query(
          'UPDATE inventory SET quantity = quantity + $1 WHERE id=$2',
          [item.quantity, item.inventory_id]
        );
      }
      
      // Eliminar items
      await client.query(
        'DELETE FROM reservation_items WHERE reservation_id=$1',
        [id]
      );
    } else if (reservation.status === 'completed') {
      // COMPLETADA: NO devolver items (ya fueron usados en la mesa)
      // Solo eliminar los items sin devolver al inventario
      await client.query(
        'DELETE FROM reservation_items WHERE reservation_id=$1',
        [id]
      );
    } else if (reservation.status === 'cancelled') {
      // CANCELADA: Los items ya fueron devueltos al cancelar
      // Solo eliminar los items
      await client.query(
        'DELETE FROM reservation_items WHERE reservation_id=$1',
        [id]
      );
    }
    
    // Eliminar la reserva (el SET NULL en table_orders lo maneja automáticamente)
    await client.query(
      'DELETE FROM reservations WHERE id=$1',
      [id]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      message: 'Reserva eliminada',
      status: reservation.status 
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al eliminar reserva:', error);
    res.status(500).json({ error: 'Error al eliminar reserva' });
  } finally {
    client.release();
  }
});

// PUT - Completar reserva
router.put('/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(
      `UPDATE reservations 
       SET status='completed', updated_at=CURRENT_TIMESTAMP
       WHERE id=$1
       RETURNING *`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al completar reserva:', error);
    res.status(500).json({ error: 'Error al completar reserva' });
  }
});

// PUT - Cancelar reserva (DEVOLVER TODOS LOS ITEMS AL INVENTARIO)
router.put('/:id/cancel', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    
    // Obtener todos los items de la reserva
    const itemsResult = await client.query(
      'SELECT inventory_id, quantity FROM reservation_items WHERE reservation_id=$1',
      [id]
    );
    
    // Devolver cada item al inventario
    for (const item of itemsResult.rows) {
      await client.query(
        'UPDATE inventory SET quantity = quantity + $1 WHERE id=$2',
        [item.quantity, item.inventory_id]
      );
    }
    
    // Marcar reserva como cancelada
    const result = await client.query(
      `UPDATE reservations 
       SET status='cancelled', updated_at=CURRENT_TIMESTAMP
       WHERE id=$1
       RETURNING *`,
      [id]
    );
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    await client.query('COMMIT');
    res.json(result.rows[0]);
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al cancelar reserva:', error);
    res.status(500).json({ error: 'Error al cancelar reserva' });
  } finally {
    client.release();
  }
});

// GET - Estadísticas de reservas
router.get('/stats/summary', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled,
        COUNT(*) FILTER (WHERE reservation_date = CURRENT_DATE) as today
      FROM reservations
    `);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    res.status(500).json({ error: 'Error al obtener estadísticas' });
  }
});

// GET - Obtener items de una reserva
router.get('/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM reservation_items WHERE reservation_id=$1 ORDER BY created_at ASC',
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener items de reserva:', error);
    res.status(500).json({ error: 'Error al obtener items de reserva' });
  }
});

// POST - Agregar item a una reserva (CON DESCUENTO DE INVENTARIO)
router.post('/:id/items', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { inventory_id, product_name, quantity, price } = req.body;
    
    // Verificar stock disponible
    const stockCheck = await client.query(
      'SELECT quantity FROM inventory WHERE id=$1',
      [inventory_id]
    );
    
    if (stockCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Producto no encontrado en inventario' });
    }
    
    const currentStock = stockCheck.rows[0].quantity;
    
    if (currentStock < quantity) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        error: `Stock insuficiente. Disponible: ${currentStock}` 
      });
    }
    
    // Descontar del inventario
    await client.query(
      'UPDATE inventory SET quantity = quantity - $1 WHERE id=$2',
      [quantity, inventory_id]
    );
    
    // Agregar item a la reserva
    const total = quantity * price;
    const result = await client.query(
      `INSERT INTO reservation_items 
       (reservation_id, inventory_id, product_name, quantity, price, total)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, inventory_id, product_name, quantity, price, total]
    );
    
    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al agregar item a reserva:', error);
    res.status(500).json({ error: error.message || 'Error al agregar item a reserva' });
  } finally {
    client.release();
  }
});

// DELETE - Eliminar item de una reserva (CON DEVOLUCIÓN AL INVENTARIO)
router.delete('/:reservationId/items/:itemId', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { itemId } = req.params;
    
    // Obtener información del item antes de eliminarlo
    const itemResult = await client.query(
      'SELECT inventory_id, quantity FROM reservation_items WHERE id=$1',
      [itemId]
    );
    
    if (itemResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Item no encontrado' });
    }
    
    const { inventory_id, quantity } = itemResult.rows[0];
    
    // Devolver al inventario
    await client.query(
      'UPDATE inventory SET quantity = quantity + $1 WHERE id=$2',
      [quantity, inventory_id]
    );
    
    // Eliminar el item
    await client.query('DELETE FROM reservation_items WHERE id=$1', [itemId]);
    
    await client.query('COMMIT');
    res.json({ message: 'Item eliminado y stock devuelto' });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al eliminar item de reserva:', error);
    res.status(500).json({ error: 'Error al eliminar item de reserva' });
  } finally {
    client.release();
  }
});

module.exports = router;