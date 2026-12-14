require('dotenv').config();
const express = require('express');
const { connectDB } = require('./config/db');
const testRoutes = require('./routes/test.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    app: 'ChismiUX API',
    mensaje: 'Todos tenemos algo que contar.',
    rutas: [
      'GET /api/test/ping',
      'GET /api/test/colecciones',
      'GET /api/test/usuarios',
      'GET /api/test/publicaciones',
      'GET /api/test/publicaciones/vigentes',
      'GET /api/test/resumen'
    ]
  });
});

app.use('/api/test', testRoutes);

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`✔ Servidor escuchando en http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('✖ No se pudo conectar a MongoDB:', err.message);
    process.exit(1);
  });
