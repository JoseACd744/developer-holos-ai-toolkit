/**
 * @open-home/ai-toolkit
 * Framework reutilizable para proyectos con OpenAI y Kommo
 */

const OpenAIService = require('./core/OpenAIService');
const KommoAuthService = require('./core/KommoAuthService');
const ThreadManager = require('./core/ThreadManager');
const SchedulerService = require('./core/SchedulerService');

// Utilidades
const { createdThread, deletedThread, createdMessage } = require('./utils/openai-helpers');

module.exports = {
  // Servicios principales
  OpenAIService,
  KommoAuthService,
  ThreadManager,
  SchedulerService,
  
  // Utilidades
  Utils: {
    createdThread,
    deletedThread,
    createdMessage
  }
};
