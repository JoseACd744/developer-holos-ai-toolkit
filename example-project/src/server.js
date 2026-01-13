// src/server.js
// Este archivo es responsable de iniciar el servidor y escuchar en un puerto especificado.

require('dotenv').config();
const app = require('./app');
const KommoService = require('./services/kommoService');
const scheduledTaskService = require('./services/scheduledTaskService');

const port = process.env.PORT || 3000;

/**
 * Inicializa los servicios necesarios
 */
async function initializeServices() {
  console.log('Inicializando servicios...');

  // Inicializar y verificar token de Kommo
  try {
    const kommoService = new KommoService();
    const isValid = await kommoService.verifyToken();
    
    if (!isValid) {
      console.log('Token de Kommo no válido, intentando refrescar...');
      await kommoService.refreshToken();
    } else {
      console.log('Token de Kommo válido');
    }

    // Configurar actualización automática del token cada 22 horas
    const refreshInterval = 22 * 60 * 60 * 1000; // 22 horas en milisegundos
    setInterval(async () => {
      try {
        console.log('Refrescando token de Kommo automáticamente...');
        await kommoService.refreshToken();
      } catch (error) {
        console.error('Error al actualizar el token automáticamente:', error);
      }
    }, refreshInterval);

  } catch (error) {
    console.error('Error al inicializar KommoService:', error);
    console.log('Continuando sin Kommo...');
  }

  // Iniciar tareas programadas
  try {
    scheduledTaskService.start();
  } catch (error) {
    console.error('Error al iniciar tareas programadas:', error);
  }

  console.log('Servicios inicializados');
}

/**
 * Inicia el servidor
 */
async function startServer() {
  try {
    // Inicializar servicios
    await initializeServices();

    // Iniciar el servidor
    app.listen(port, () => {
      console.log('='.repeat(50));
      console.log(`🚀 Servidor escuchando en el puerto ${port}`);
      console.log(`📝 Ambiente: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 URL: http://localhost:${port}`);
      console.log('='.repeat(50));
      console.log('\nEndpoints disponibles:');
      console.log('  GET  / - Información de la API');
      console.log('  POST /api/openai/message - Procesar mensaje');
      console.log('  POST /api/openai/thread - Crear thread');
      console.log('  GET  /api/openai/thread/:thread_id/messages - Obtener mensajes');
      console.log('  GET  /api/kommo/lead/:lead_id - Obtener lead');
      console.log('  POST /api/kommo/lead/:lead_id/note - Agregar nota');
      console.log('  GET  /api/kommo/token/verify - Verificar token');
      console.log('  POST /api/kommo/token/refresh - Refrescar token');
      console.log('='.repeat(50));
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error);
    process.exit(1);
  }
}

/**
 * Manejo de señales de cierre
 */
process.on('SIGINT', () => {
  console.log('\n\nCerrando servidor...');
  scheduledTaskService.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\nCerrando servidor...');
  scheduledTaskService.stop();
  process.exit(0);
});

// Iniciar el servidor
startServer();
