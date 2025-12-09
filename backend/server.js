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
const tablesRoutes = require('./routes/tables');  // ← AGREGAR ESTA LÍNEA

// Usar rutas
app.use('/api/inventory', inventoryRoutes);
app.use('/api/tables', tablesRoutes);  // ← AGREGAR ESTA LÍNEA

// Ruta de prueba
app.get('/api/test', (req, res) => {
  res.json({ message: '✅ Backend funcionando correctamente' });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});