const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todas las comandas con postres
router.get('/active-orders', async (req, res) => {
  try {
    // Obtener órdenes que tengan postres
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       JOIN order_items oi ON "to".id = oi.order_id
       WHERE "to".status IN ('active', 'ready_to_pay')
       AND oi.category = 'Postres'
       ORDER BY "to".created_at ASC`
    );
    
    // Para cada orden, obtener solo los postres
    const ordersWithDesserts = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1 AND category='Postres'
           ORDER BY created_at ASC`,
          [order.id]
        );
        
        return {
          ...order,
          items: itemsResult.rows
        };
      })
    );
    
    res.json(ordersWithDesserts);
  } catch (error) {
    console.error('Error al obtener postres activos:', error);
    res.status(500).json({ error: 'Error al obtener postres activos' });
  }
});

// PUT - Marcar postres de una orden como enviados
router.put('/orders/:orderId/mark-sent', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    // Marcar todos los postres de la orden como enviados (ready)
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status='ready' 
       WHERE order_id=$1 AND category='Postres'`,
      [orderId]
    );
    
    res.json({ message: 'Postres marcados como enviados' });
  } catch (error) {
    console.error('Error al marcar postres como enviados:', error);
    res.status(500).json({ error: 'Error al marcar postres como enviados' });
  }
});

// GET - Obtener postres enviados del día
router.get('/sent-orders', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       JOIN order_items oi ON "to".id = oi.order_id
       WHERE oi.category = 'Postres'
       AND oi.kitchen_status = 'ready'
       AND "to".updated_at >= $1
       ORDER BY "to".updated_at DESC`,
      [today]
    );
    
    const ordersWithDesserts = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1 AND category='Postres'
           ORDER BY created_at ASC`,
          [order.id]
        );
        
        return {
          ...order,
          items: itemsResult.rows,
          sentAt: order.updated_at
        };
      })
    );
    
    res.json(ordersWithDesserts);
  } catch (error) {
    console.error('Error al obtener postres enviados:', error);
    res.status(500).json({ error: 'Error al obtener postres enviados' });
  }
});

// PUT - Retomar postres (volver a estado preparing)
router.put('/orders/:orderId/resume', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status='preparing' 
       WHERE order_id=$1 AND category='Postres'`,
      [orderId]
    );
    
    res.json({ message: 'Postres retomados correctamente' });
  } catch (error) {
    console.error('Error al retomar postres:', error);
    res.status(500).json({ error: 'Error al retomar postres' });
  }
});

module.exports = router;