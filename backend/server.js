const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Importar rutas
const inventoryRoutes = require('./routes/inventory');
const tablesRoutes = require('./routes/tables');
const kitchenRoutes = require('./routes/kitchen');
const ordersRoutes = require('./routes/orders');
const dessertsRoutes = require('./routes/desserts');  // ← AGREGAR
const reportsRoutes = require('./routes/reports'); 
const reservationsRoutes = require('./routes/reservations');  // ← AGREGAR 
const authRoutes = require('./routes/auth');

// Usar rutas
app.use('/api/inventory', inventoryRoutes);
app.use('/api/tables', tablesRoutes);
app.use('/api/kitchen', kitchenRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/desserts', dessertsRoutes);  // ← AGREGAR
app.use('/api/reports', reportsRoutes);  
app.use('/api/reservations', reservationsRoutes);  // ← AGREGAR
app.use('/api/auth', authRoutes);

// Ruta de prueba
app.get('/api/test', (req, res) => {
  res.json({ message: '✅ Backend funcionando correctamente' });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});