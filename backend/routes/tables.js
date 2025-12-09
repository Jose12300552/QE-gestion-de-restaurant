const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todas las mesas
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM tables ORDER BY table_number ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener mesas:', error);
    res.status(500).json({ error: 'Error al obtener mesas' });
  }
});

// POST - Crear nueva mesa
router.post('/', async (req, res) => {
  const { table_number, capacity } = req.body;
  
  try {
    const result = await pool.query(
      'INSERT INTO tables (table_number, capacity, status) VALUES ($1, $2, $3) RETURNING *',
      [table_number, capacity, 'available']
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear mesa:', error);
    res.status(500).json({ error: 'Error al crear mesa' });
  }
});

// PUT - Actualizar mesa
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { table_number, capacity, status } = req.body;
  
  try {
    const result = await pool.query(
      'UPDATE tables SET table_number=$1, capacity=$2, status=$3, updated_at=CURRENT_TIMESTAMP WHERE id=$4 RETURNING *',
      [table_number, capacity, status, id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al actualizar mesa:', error);
    res.status(500).json({ error: 'Error al actualizar mesa' });
  }
});

// DELETE - Eliminar mesa
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  
  try {
    const orderCheck = await pool.query(
      'SELECT id FROM table_orders WHERE table_id=$1 AND status IN ($2, $3)',
      [id, 'active', 'ready_to_pay']
    );
    
    if (orderCheck.rows.length > 0) {
      return res.status(400).json({ error: 'No se puede eliminar una mesa con órdenes activas' });
    }
    
    await pool.query('DELETE FROM tables WHERE id=$1', [id]);
    res.json({ message: 'Mesa eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar mesa:', error);
    res.status(500).json({ error: 'Error al eliminar mesa' });
  }
});

// GET - Obtener orden activa de una mesa
router.get('/:tableId/order', async (req, res) => {
  const { tableId } = req.params;
  
  try {
    const orderResult = await pool.query(
      'SELECT * FROM table_orders WHERE table_id=$1 AND status IN ($2, $3) ORDER BY created_at DESC LIMIT 1',
      [tableId, 'active', 'ready_to_pay']
    );
    
    if (orderResult.rows.length === 0) {
      return res.json(null);
    }
    
    const order = orderResult.rows[0];
    
    const itemsResult = await pool.query(
      'SELECT * FROM order_items WHERE order_id=$1 ORDER BY created_at ASC',
      [order.id]
    );
    
    res.json({
      ...order,
      items: itemsResult.rows
    });
  } catch (error) {
    console.error('Error al obtener orden:', error);
    res.status(500).json({ error: 'Error al obtener orden' });
  }
});

// POST - Agregar item a la orden de una mesa
router.post('/:tableId/order/items', async (req, res) => {
  const { tableId } = req.params;
  const { table_number, inventory_item_id, name, quantity, price, category } = req.body;
  
  try {
    const inventoryCheck = await pool.query(
      'SELECT quantity FROM inventory WHERE id=$1',
      [inventory_item_id]
    );
    
    if (inventoryCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    
    const availableStock = parseFloat(inventoryCheck.rows[0].quantity);
    if (availableStock < quantity) {
      return res.status(400).json({ error: 'Stock insuficiente' });
    }
    
    let orderResult = await pool.query(
      'SELECT * FROM table_orders WHERE table_id=$1 AND status=$2 LIMIT 1',
      [tableId, 'active']
    );
    
    let order;
    if (orderResult.rows.length === 0) {
      const newOrderResult = await pool.query(
        'INSERT INTO table_orders (table_id, table_number, status, total) VALUES ($1, $2, $3, $4) RETURNING *',
        [tableId, table_number, 'active', 0]
      );
      order = newOrderResult.rows[0];
    } else {
      order = orderResult.rows[0];
    }
    
    const total = price * quantity;
    const itemResult = await pool.query(
      'INSERT INTO order_items (order_id, inventory_item_id, name, quantity, price, total, category) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [order.id, inventory_item_id, name, quantity, price, total, category]
    );
    
    await pool.query(
      'UPDATE table_orders SET total = total + $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      [total, order.id]
    );
    
    await pool.query(
      'UPDATE inventory SET quantity = quantity - $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      [quantity, inventory_item_id]
    );
    
    await pool.query(
      'UPDATE tables SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      ['occupied', tableId]
    );
    
    res.status(201).json(itemResult.rows[0]);
  } catch (error) {
    console.error('Error al agregar item:', error);
    res.status(500).json({ error: 'Error al agregar item' });
  }
});

// DELETE - Eliminar item de la orden
router.delete('/:tableId/order/items/:itemId', async (req, res) => {
  const { tableId, itemId } = req.params;
  
  try {
    const itemResult = await pool.query(
      `SELECT oi.*, to.id as order_id 
       FROM order_items oi 
       JOIN table_orders to ON oi.order_id = to.id 
       WHERE oi.id=$1 AND to.table_id=$2 AND to.status IN ('active', 'ready_to_pay')`,
      [itemId, tableId]
    );
    
    if (itemResult.rows.length === 0) {
      return res.status(404).json({ error: 'Item no encontrado' });
    }
    
    const item = itemResult.rows[0];
    
    if (item.inventory_item_id) {
      await pool.query(
        'UPDATE inventory SET quantity = quantity + $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
        [item.quantity, item.inventory_item_id]
      );
    }
    
    await pool.query(
      'UPDATE table_orders SET total = total - $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      [item.total, item.order_id]
    );
    
    await pool.query('DELETE FROM order_items WHERE id=$1', [itemId]);
    
    const itemsLeft = await pool.query(
      'SELECT COUNT(*) FROM order_items WHERE order_id=$1',
      [item.order_id]
    );
    
    if (parseInt(itemsLeft.rows[0].count) === 0) {
      await pool.query('DELETE FROM table_orders WHERE id=$1', [item.order_id]);
      await pool.query(
        'UPDATE tables SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
        ['available', tableId]
      );
    }
    
    res.json({ message: 'Item eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar item:', error);
    res.status(500).json({ error: 'Error al eliminar item' });
  }
});

// PUT - Marcar orden como lista para pagar
router.put('/:tableId/order/ready-to-pay', async (req, res) => {
  const { tableId } = req.params;
  
  try {
    const result = await pool.query(
      'UPDATE table_orders SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE table_id=$2 AND status=$3 RETURNING *',
      ['ready_to_pay', tableId, 'active']
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No hay orden activa' });
    }
    
    await pool.query(
      'UPDATE tables SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      ['occupied', tableId]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al marcar orden:', error);
    res.status(500).json({ error: 'Error al marcar orden' });
  }
});

// POST - Pagar orden
router.post('/:tableId/order/pay', async (req, res) => {
  const { tableId } = req.params;
  
  try {
    const result = await pool.query(
      'UPDATE table_orders SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE table_id=$2 AND status IN ($3, $4) RETURNING *',
      ['paid', tableId, 'active', 'ready_to_pay']
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No hay orden para pagar' });
    }
    
    await pool.query(
      'UPDATE tables SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      ['available', tableId]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al pagar orden:', error);
    res.status(500).json({ error: 'Error al pagar orden' });
  }
});

// DELETE - Cancelar orden
router.delete('/:tableId/order', async (req, res) => {
  const { tableId } = req.params;
  
  try {
    const orderResult = await pool.query(
      'SELECT * FROM table_orders WHERE table_id=$1 AND status IN ($2, $3) ORDER BY created_at DESC LIMIT 1',
      [tableId, 'active', 'ready_to_pay']
    );
    
    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'No hay orden activa' });
    }
    
    const order = orderResult.rows[0];
    
    const itemsResult = await pool.query(
      'SELECT * FROM order_items WHERE order_id=$1',
      [order.id]
    );
    
    for (const item of itemsResult.rows) {
      if (item.inventory_item_id) {
        await pool.query(
          'UPDATE inventory SET quantity = quantity + $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
          [item.quantity, item.inventory_item_id]
        );
      }
    }
    
    await pool.query('DELETE FROM table_orders WHERE id=$1', [order.id]);
    
    await pool.query(
      'UPDATE tables SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      ['available', tableId]
    );
    
    res.json({ message: 'Orden cancelada correctamente' });
  } catch (error) {
    console.error('Error al cancelar orden:', error);
    res.status(500).json({ error: 'Error al cancelar orden' });
  }
});

module.exports = router;