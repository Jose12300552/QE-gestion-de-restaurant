const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todas las comandas activas (todas las categorías)
router.get('/active-orders', async (req, res) => {
  try {
    // Obtener todas las órdenes activas
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       WHERE "to".status IN ('active', 'ready_to_pay')
       ORDER BY "to".created_at ASC`
    );
    
    // Para cada orden, obtener todos los items agrupados por categoría
    const ordersWithItems = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1
           ORDER BY category, created_at ASC`,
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
    console.error('Error al obtener pedidos activos:', error);
    res.status(500).json({ error: 'Error al obtener pedidos activos' });
  }
});

// PUT - Despachar pedido completo
router.put('/orders/:orderId/dispatch', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    // Marcar todos los items como listos
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status='ready' 
       WHERE order_id=$1`,
      [orderId]
    );
    
    res.json({ message: 'Pedido despachado correctamente' });
  } catch (error) {
    console.error('Error al despachar pedido:', error);
    res.status(500).json({ error: 'Error al despachar pedido' });
  }
});

// GET - Obtener pedidos despachados del día
router.get('/dispatched-orders', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const ordersResult = await pool.query(
      `SELECT DISTINCT "to".*, t.table_number, t.is_direct_sale
       FROM table_orders "to"
       JOIN tables t ON "to".table_id = t.id
       JOIN order_items oi ON "to".id = oi.order_id
       WHERE oi.kitchen_status = 'ready'
       AND "to".updated_at >= $1
       ORDER BY "to".updated_at DESC`,
      [today]
    );
    
    const ordersWithItems = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT * FROM order_items 
           WHERE order_id=$1
           ORDER BY category, created_at ASC`,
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
    console.error('Error al obtener pedidos despachados:', error);
    res.status(500).json({ error: 'Error al obtener pedidos despachados' });
  }
});

// PUT - Retomar un pedido despachado
router.put('/orders/:orderId/resume', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    await pool.query(
      `UPDATE order_items 
       SET kitchen_status='preparing' 
       WHERE order_id=$1`,
      [orderId]
    );
    
    res.json({ message: 'Pedido retomado correctamente' });
  } catch (error) {
    console.error('Error al retomar pedido:', error);
    res.status(500).json({ error: 'Error al retomar pedido' });
  }
});

module.exports = router;