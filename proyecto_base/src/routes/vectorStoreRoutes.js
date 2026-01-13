const express = require('express');
const router = express.Router();
const vectorStoreController = require('../controllers/vectorStoreController');

// Ejecutar actualización inmediata
router.post('/update-now', vectorStoreController.runUpdateNow.bind(vectorStoreController));

// Obtener estado del servicio
router.get('/status', vectorStoreController.getStatus.bind(vectorStoreController));

// Solo procesar XML (sin actualizar vector store)
router.post('/process-xml', vectorStoreController.processXMLOnly.bind(vectorStoreController));

// Obtener estadísticas del vector store
router.get('/stats', vectorStoreController.getVectorStoreStats.bind(vectorStoreController));

// Iniciar tarea programada
router.post('/schedule/start', vectorStoreController.startScheduledTask.bind(vectorStoreController));

// Detener tarea programada
router.post('/schedule/stop', vectorStoreController.stopScheduledTask.bind(vectorStoreController));

module.exports = router;
