const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todas las comandas activas con items de comida
router.get('/active-orders', async (req, res) => {
  try {
    // Obtener todas las órdenes activas que tengan items de comida
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       JOIN order_items oi ON "to".id = oi.order_id
       WHERE "to".status IN ('active', 'ready_to_pay') 
       AND oi.category = 'Comida'
       AND oi.kitchen_status != 'ready'
       ORDER BY "to".created_at ASC`
    );
    
    // Para cada orden, obtener solo los items de comida
    const ordersWithItems = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1 AND category='Comida'
           ORDER BY created_at ASC`,
          [order.id]
        );
        
        return {
          ...order,
          items: itemsResult.rows
        };
      })
    );
    
    res.json(ordersWithItems);
  } catch (error) {
    console.error('Error al obtener comandas activas:', error);
    res.status(500).json({ error: 'Error al obtener comandas activas' });
  }
});

// PUT - Actualizar estado de cocina de una orden completa
router.put('/orders/:orderId/kitchen-status', async (req, res) => {
  const { orderId } = req.params;
  const { kitchen_status } = req.body;
  
  try {
    // Actualizar todos los items de comida de la orden
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status=$1 
       WHERE order_id=$2 AND category='Comida'`,
      [kitchen_status, orderId]
    );
    
    res.json({ message: 'Estado actualizado correctamente' });
  } catch (error) {
    console.error('Error al actualizar estado:', error);
    res.status(500).json({ error: 'Error al actualizar estado' });
  }
});

// GET - Obtener comandas despachadas (listas) del día
router.get('/dispatched-orders', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       JOIN order_items oi ON "to".id = oi.order_id
       WHERE oi.category = 'Comida'
       AND oi.kitchen_status = 'ready'
       AND "to".updated_at >= $1
       ORDER BY "to".updated_at DESC`,
      [today]
    );
    
    const ordersWithItems = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1 AND category='Comida'
           ORDER BY created_at ASC`,
          [order.id]
        );
        
        return {
          ...order,
          items: itemsResult.rows,
          dispatchedAt: order.updated_at
        };
      })
    );
    
    res.json(ordersWithItems);
  } catch (error) {
    console.error('Error al obtener comandas despachadas:', error);
    res.status(500).json({ error: 'Error al obtener comandas despachadas' });
  }
});

// PUT - Retomar una comanda despachada (volver a "preparing")
router.put('/orders/:orderId/resume', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status='preparing' 
       WHERE order_id=$1 AND category='Comida'`,
      [orderId]
    );
    
    res.json({ message: 'Comanda retomada correctamente' });
  } catch (error) {
    console.error('Error al retomar comanda:', error);
    res.status(500).json({ error: 'Error al retomar comanda' });
  }
});

module.exports = router;