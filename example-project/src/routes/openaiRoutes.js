const express = require('express');
const OpenAIController = require('../controllers/openaiController');

const router = express.Router();
const openAIController = new OpenAIController();

/**
 * POST /api/openai/message
 * Procesa un mensaje del cliente usando OpenAI Assistant
 * 
 * Body esperado:
 * {
 *   "msj_client": "Hola, necesito ayuda",
 *   "thread_id": "thread_xxxxx" (opcional),
 *   "lead_id": "12345" (opcional)
 * }
 */
router.post('/message', openAIController.handleClientMessage.bind(openAIController));

/**
 * POST /api/openai/thread
 * Crea un nuevo thread de conversación
 */
router.post('/thread', openAIController.createThread.bind(openAIController));

/**
 * GET /api/openai/thread/:thread_id/messages
 * Obtiene todos los mensajes de un thread específico
 */
router.get('/thread/:thread_id/messages', openAIController.getThreadMessages.bind(openAIController));

/**
 * GET /api/openai/test
 * Endpoint de prueba
 */
router.get('/test', openAIController.test.bind(openAIController));

module.exports = router;
