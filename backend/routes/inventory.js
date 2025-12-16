const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todos los items del inventario
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM inventory 
       WHERE COALESCE(archived, false) = false 
       ORDER BY name`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener inventario:', error);
    res.status(500).json({ error: 'Error al obtener inventario' });
  }
});

// POST - Crear nuevo item
router.post('/', async (req, res) => {
  const { name, quantity, unit, minStock, category, price } = req.body;
  
  try {
    const result = await pool.query(
      'INSERT INTO inventory (name, quantity, unit, min_stock, category, price) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [name, quantity, unit, minStock, category, price]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear item:', error);
    res.status(500).json({ error: 'Error al crear item' });
  }
});

// PUT - Actualizar item
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, quantity, unit, minStock, category, price } = req.body;
  
  try {
    const result = await pool.query(
      'UPDATE inventory SET name=$1, quantity=$2, unit=$3, min_stock=$4, category=$5, price=$6, updated_at=CURRENT_TIMESTAMP WHERE id=$7 RETURNING *',
      [name, quantity, unit, minStock, category, price, id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al actualizar item:', error);
    res.status(500).json({ error: 'Error al actualizar item' });
  }
});

// DELETE - Eliminar item
router.delete('/:id', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    
    // Primero, verificar si el item existe
    const itemCheck = await client.query(
      'SELECT * FROM inventory WHERE id=$1',
      [id]
    );
    
    if (itemCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    
    // Verificar si está en uso en órdenes o reservas
    const usageCheck = await client.query(
      `SELECT 
        (SELECT COUNT(*) FROM order_items WHERE inventory_item_id=$1) as order_count,
        (SELECT COUNT(*) FROM reservation_items WHERE inventory_id=$1) as reservation_count`,
      [id]
    );
    
    const orderCount = parseInt(usageCheck.rows[0].order_count);
    const reservationCount = parseInt(usageCheck.rows[0].reservation_count);
    
    if (orderCount > 0 || reservationCount > 0) {
      // Está en uso, solo marcar como archivado
      await client.query(
        `UPDATE inventory SET archived=true WHERE id=$1`,
        [id]
      );
      
      await client.query('COMMIT');
      
      return res.json({ 
        message: `Producto archivado (usado en ${orderCount} órdenes y ${reservationCount} reservas)`,
        archived: true 
      });
    }
    
    // No está en uso, eliminar físicamente
    await client.query('DELETE FROM inventory WHERE id=$1', [id]);
    
    await client.query('COMMIT');
    
    res.json({ message: 'Producto eliminado correctamente', deleted: true });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al eliminar item:', error);
    res.status(500).json({ 
      error: 'No se pudo eliminar el producto',
      details: error.message 
    });
  } finally {
    client.release();
  }

});

module.exports = router;