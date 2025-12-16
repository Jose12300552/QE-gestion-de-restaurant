const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Ventas por rango de fechas
router.get('/sales', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = `
      SELECT 
        DATE("to".updated_at) as date,
        COUNT(DISTINCT "to".id) as total_orders,
        SUM("to".total) as total_sales,
        COUNT(DISTINCT "to".table_id) as tables_served
      FROM table_orders "to"
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
      GROUP BY DATE("to".updated_at)
      ORDER BY date DESC
    `;
    
    const result = await pool.query(query, [startDate, endDate]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener reporte de ventas:', error);
    res.status(500).json({ error: 'Error al obtener reporte de ventas' });
  }
});

// GET - Productos más vendidos
router.get('/top-products', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = `
      SELECT 
        oi.name,
        oi.category,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.total) as total_sales,
        COUNT(DISTINCT oi.order_id) as times_ordered
      FROM order_items oi
      JOIN table_orders "to" ON oi.order_id = "to".id
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
      GROUP BY oi.name, oi.category
      ORDER BY total_sales DESC
      LIMIT 20
    `;
    
    const result = await pool.query(query, [startDate, endDate]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener productos más vendidos:', error);
    res.status(500).json({ error: 'Error al obtener productos más vendidos' });
  }
});

// GET - Ventas por categoría
router.get('/sales-by-category', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = `
      SELECT 
        oi.category,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.total) as total_sales,
        COUNT(DISTINCT oi.order_id) as total_orders
      FROM order_items oi
      JOIN table_orders "to" ON oi.order_id = "to".id
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
      GROUP BY oi.category
      ORDER BY total_sales DESC
    `;
    
    const result = await pool.query(query, [startDate, endDate]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener ventas por categoría:', error);
    res.status(500).json({ error: 'Error al obtener ventas por categoría' });
  }
});

// GET - Ventas por mesa con detalle de productos
router.get('/sales-by-table', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    // Obtener mesas con sus ventas
    const tablesQuery = `
      SELECT 
        t.table_number,
        t.is_direct_sale,
        COUNT(DISTINCT "to".id) as total_orders,
        SUM("to".total) as total_sales,
        AVG("to".total) as average_sale
      FROM table_orders "to"
      JOIN tables t ON "to".table_id = t.id
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
      GROUP BY t.table_number, t.is_direct_sale
      ORDER BY total_sales DESC
    `;
    
    const tablesResult = await pool.query(tablesQuery, [startDate, endDate]);
    
    // Para cada mesa, obtener el detalle de productos vendidos
    const tablesWithProducts = await Promise.all(
      tablesResult.rows.map(async (table) => {
        const productsQuery = `
          SELECT 
            oi.name,
            oi.category,
            SUM(oi.quantity) as total_quantity,
            SUM(oi.total) as total_sales
          FROM order_items oi
          JOIN table_orders "to" ON oi.order_id = "to".id
          JOIN tables t ON "to".table_id = t.id
          WHERE "to".status = 'paid'
          AND "to".updated_at >= $1
          AND "to".updated_at <= $2
          AND t.table_number = $3
          AND t.is_direct_sale = $4
          GROUP BY oi.name, oi.category
          ORDER BY total_sales DESC
        `;
        
        const productsResult = await pool.query(productsQuery, [
          startDate, 
          endDate, 
          table.table_number, 
          table.is_direct_sale
        ]);
        
        return {
          ...table,
          products: productsResult.rows
        };
      })
    );
    
    res.json(tablesWithProducts);
  } catch (error) {
    console.error('Error al obtener ventas por mesa:', error);
    res.status(500).json({ error: 'Error al obtener ventas por mesa' });
  }
});

// GET - Resumen general
router.get('/summary', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    // Total de ventas
    const salesQuery = `
      SELECT 
        COUNT(*) as total_orders,
        SUM(total) as total_sales,
        AVG(total) as average_sale
      FROM table_orders
      WHERE status = 'paid'
      AND updated_at >= $1
      AND updated_at <= $2
    `;
    
    // Total de items vendidos
    const itemsQuery = `
      SELECT 
        SUM(oi.quantity) as total_items
      FROM order_items oi
      JOIN table_orders "to" ON oi.order_id = "to".id
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
    `;
    
    const [salesResult, itemsResult] = await Promise.all([
      pool.query(salesQuery, [startDate, endDate]),
      pool.query(itemsQuery, [startDate, endDate])
    ]);
    
    res.json({
      ...salesResult.rows[0],
      total_items: itemsResult.rows[0].total_items || 0
    });
  } catch (error) {
    console.error('Error al obtener resumen:', error);
    res.status(500).json({ error: 'Error al obtener resumen' });
  }
});

// GET - Historial completo de órdenes
router.get('/orders-history', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = `
      SELECT 
        "to".id,
        "to".table_number,
        t.is_direct_sale,
        "to".total,
        "to".created_at,
        "to".updated_at,
        json_agg(
          json_build_object(
            'name', oi.name,
            'category', oi.category,
            'quantity', oi.quantity,
            'price', oi.price,
            'total', oi.total
          )
        ) as items
      FROM table_orders "to"
      JOIN tables t ON "to".table_id = t.id
      JOIN order_items oi ON "to".id = oi.order_id
      WHERE "to".status = 'paid'
      AND "to".updated_at >= $1
      AND "to".updated_at <= $2
      GROUP BY "to".id, "to".table_number, t.is_direct_sale, "to".total, "to".created_at, "to".updated_at
      ORDER BY "to".updated_at DESC
    `;
    
    const result = await pool.query(query, [startDate, endDate]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener historial de órdenes:', error);
    res.status(500).json({ error: 'Error al obtener historial de órdenes' });
  }
});

module.exports = router;