const express = require('express');
const bodyParser = require('body-parser');
const openaiRoutes = require('./routes/openaiRoutes');
const kommoRoutes = require('./routes/kommoRoutes');

/**
 * Inicializa la aplicación Express
 */
const app = express();

/**
 * Middleware para parsear JSON y datos de formularios
 */
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

/**
 * Middleware para logging básico
 */
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

/**
 * Ruta principal
 */
app.get('/', (req, res) => {
  res.json({
    message: 'API funcionando correctamente',
    version: '1.0.0',
    endpoints: {
      openai: '/api/openai',
      kommo: '/api/kommo'
    }
  });
});

/**
 * Rutas de la API
 */
app.use('/api/openai', openaiRoutes);
app.use('/api/kommo', kommoRoutes);

/**
 * Middleware para manejar rutas no encontradas
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    path: req.url
  });
});

/**
 * Middleware para manejar errores
 */
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Error interno del servidor',
    message: err.message
  });
});

module.exports = app;
