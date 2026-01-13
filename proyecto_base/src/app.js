const express = require('express');
const bodyParser = require('body-parser');
const openaiRoutes = require('./routes/openaiRoutes');
const vectorStoreRoutes = require('./routes/vectorStoreRoutes');

// Inicializa la aplicación Express
const app = express();

// Configura middleware para parsear JSON y datos de formularios
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Configura las rutas para la aplicación
app.use('/api/openai', openaiRoutes);
app.use('/api/vector-store', vectorStoreRoutes);

// Exporta la aplicación para ser utilizada en el servidor
module.exports = app;