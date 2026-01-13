const express = require('express');
const OpenAIController = require('../controllers/openaiController');

const router = express.Router();
const openAIController = new OpenAIController();

// Definir las rutas para las funcionalidades de OpenAI
router.post('/openhouse_ia', openAIController.handleBaseIA.bind(openAIController));

module.exports = router;