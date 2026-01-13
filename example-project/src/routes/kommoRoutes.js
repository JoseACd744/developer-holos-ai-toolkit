const express = require('express');
const KommoController = require('../controllers/kommoController');

const router = express.Router();
const kommoController = new KommoController();

/**
 * GET /api/kommo/lead/:lead_id
 * Obtiene información de un lead específico
 */
router.get('/lead/:lead_id', kommoController.getLead.bind(kommoController));

/**
 * POST /api/kommo/lead/:lead_id/note
 * Agrega una nota a un lead
 * 
 * Body esperado:
 * {
 *   "note": "Texto de la nota"
 * }
 */
router.post('/lead/:lead_id/note', kommoController.addNote.bind(kommoController));

/**
 * GET /api/kommo/token/verify
 * Verifica si el token de Kommo es válido
 */
router.get('/token/verify', kommoController.verifyToken.bind(kommoController));

/**
 * POST /api/kommo/token/refresh
 * Refresca el token de Kommo manualmente
 */
router.post('/token/refresh', kommoController.refreshToken.bind(kommoController));

/**
 * PUT /api/kommo/lead/:lead_id/fields
 * Actualiza campos personalizados de un lead
 * 
 * Body esperado:
 * {
 *   "fields": { "1385361": "valor", "1385365": "valor2" },
 *   "options": { "status_id": 96182604 } (opcional)
 * }
 */
router.put('/lead/:lead_id/fields', kommoController.updateLeadFields.bind(kommoController));

/**
 * GET /api/kommo/account
 * Obtiene información de la cuenta de Kommo
 */
router.get('/account', kommoController.getAccount.bind(kommoController));

/**
 * GET /api/kommo/test
 * Endpoint de prueba
 */
router.get('/test', kommoController.test.bind(kommoController));

module.exports = router;
