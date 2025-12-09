const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET - Obtener todos los items del inventario
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM inventory ORDER BY id ASC'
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
  const { id } = req.params;
  
  try {
    await pool.query('DELETE FROM inventory WHERE id=$1', [id]);
    res.json({ message: 'Item eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar item:', error);
    res.status(500).json({ error: 'Error al eliminar item' });
  }
});

module.exports = router;