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
    
    // Buscar orden activa O lista para pagar
    let orderResult = await pool.query(
      'SELECT * FROM table_orders WHERE table_id=$1 AND status IN ($2, $3) ORDER BY created_at DESC LIMIT 1',
      [tableId, 'active', 'ready_to_pay']
    );
    
    let order;
    if (orderResult.rows.length === 0) {
      // Crear nueva orden
      const newOrderResult = await pool.query(
        'INSERT INTO table_orders (table_id, table_number, status, total) VALUES ($1, $2, $3, $4) RETURNING *',
        [tableId, table_number, 'active', 0]
      );
      order = newOrderResult.rows[0];
    } else {
      order = orderResult.rows[0];
      
      // Si estaba "ready_to_pay", cambiar de vuelta a "active"
      if (order.status === 'ready_to_pay') {
        await pool.query(
          'UPDATE table_orders SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
          ['active', order.id]
        );
        order.status = 'active';
      }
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
  `SELECT oi.*, tord.id as order_id 
   FROM order_items oi 
   JOIN table_orders tord ON oi.order_id = tord.id 
   WHERE oi.id=$1 AND tord.table_id=$2 AND tord.status IN ('active', 'ready_to_pay')`,
  [itemId, tableId]
);
    
    if (itemResult.rows.length === 0) {
      return res.status(404).json({ error: 'Item no encontrado' });
    }
    
    const item = itemResult.rows[0];
    
    // Devolver al inventario solo si tiene inventory_item_id
    if (item.inventory_item_id) {
      await pool.query(
        'UPDATE inventory SET quantity = quantity + $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
        [item.quantity, item.inventory_item_id]
      );
    }
    
    // Actualizar total de la orden
    await pool.query(
      'UPDATE table_orders SET total = total - $1, updated_at=CURRENT_TIMESTAMP WHERE id=$2',
      [item.total, item.order_id]
    );
    
    // Eliminar el item
    await pool.query('DELETE FROM order_items WHERE id=$1', [itemId]);
    
    // Verificar si quedan items
    const itemsLeft = await pool.query(
      'SELECT COUNT(*) FROM order_items WHERE order_id=$1',
      [item.order_id]
    );
    
    // Si no quedan items, eliminar la orden y liberar mesa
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

// POST - Asignar reserva a mesa
router.post('/:tableId/assign-reservation', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { tableId } = req.params;
    const { reservationId } = req.body;
    
    console.log('Asignando reserva:', reservationId, 'a mesa:', tableId);
    
    // Obtener info de la mesa
    const tableInfo = await client.query(
      'SELECT table_number, status FROM tables WHERE id=$1',
      [tableId]
    );
    
    if (tableInfo.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Mesa no encontrada' });
    }
    
    if (tableInfo.rows[0].status !== 'available') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'La mesa no está disponible' });
    }
    
    const tableNumber = tableInfo.rows[0].table_number;
    
    // Obtener información de la reserva
    const reservationResult = await client.query(
      'SELECT * FROM reservations WHERE id=$1',
      [reservationId]
    );
    
    if (reservationResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    const reservation = reservationResult.rows[0];
    
    // Crear la orden para la mesa
    const orderResult = await client.query(
      `INSERT INTO table_orders (table_id, table_number, status, reservation_id, customer_name, total)
       VALUES ($1, $2, 'active', $3, $4, 0)
       RETURNING *`,
      [tableId, tableNumber, reservationId, reservation.customer_name]
    );
    
    const orderId = orderResult.rows[0].id;
    
    // Obtener items de la reserva
    const reservationItemsResult = await client.query(
      'SELECT * FROM reservation_items WHERE reservation_id=$1',
      [reservationId]
    );
    
    console.log('Items de reserva:', reservationItemsResult.rows.length);
    
    // Copiar items de la reserva a la orden
    // NOTA: NO descontamos inventario porque ya se descontó al agregar a la reserva
    for (const item of reservationItemsResult.rows) {
      // Obtener categoría del inventario
      const categoryResult = await client.query(
        'SELECT category FROM inventory WHERE id=$1',
        [item.inventory_id]
      );
      
      const category = categoryResult.rows[0]?.category || 'Comida';
      
      await client.query(
        `INSERT INTO order_items 
         (order_id, inventory_item_id, name, category, quantity, price, total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, item.inventory_id, item.product_name, category, item.quantity, item.price, item.total]
      );
    }
    
    // Actualizar total de la orden
    await client.query(
      `UPDATE table_orders 
       SET total = (SELECT COALESCE(SUM(total), 0) FROM order_items WHERE order_id=$1)
       WHERE id=$1`,
      [orderId]
    );
    
    // Marcar reserva como completada
    await client.query(
      `UPDATE reservations SET status='completed', updated_at=CURRENT_TIMESTAMP WHERE id=$1`,
      [reservationId]
    );
    
    // Marcar mesa como ocupada
    await client.query(
      `UPDATE tables SET status='occupied', updated_at=CURRENT_TIMESTAMP WHERE id=$1`,
      [tableId]
    );
    
    await client.query('COMMIT');
    
    console.log('Reserva asignada exitosamente');
    
    res.json({
      message: 'Reserva asignada exitosamente',
      order: orderResult.rows[0],
      itemsCount: reservationItemsResult.rows.length
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al asignar reserva a mesa:', error);
    res.status(500).json({ error: 'Error al asignar reserva a mesa: ' + error.message });
  } finally {
    client.release();
  }
});

module.exports = router;