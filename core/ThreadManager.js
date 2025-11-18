/**
 * Manager para threads de OpenAI
 * Maneja creación, eliminación y cache de threads
 */

const OpenAI = require('openai');

class ThreadManager {
  constructor(config = {}) {
    const apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    this.openai = new OpenAI({ apiKey });
    
    // Cache de threads activos (opcional)
    this.threadCache = new Map();
    this.maxCacheSize = config.maxCacheSize || 100;
  }

  /**
   * Crea un nuevo thread
   */
  async create() {
    const thread = await this.openai.beta.threads.create();
    return thread.id;
  }

  /**
   * Elimina un thread
   */
  async delete(threadId) {
    await this.openai.beta.threads.del(threadId);
    this.threadCache.delete(threadId);
  }

  /**
   * Obtiene o crea un thread para una entidad específica
   * @param {string} entityId - ID de la entidad (ej: lead_id, user_id)
   * @param {boolean} createIfNotExists - Crear si no existe
   */
  async getOrCreate(entityId, createIfNotExists = true) {
    if (this.threadCache.has(entityId)) {
      return this.threadCache.get(entityId);
    }

    if (createIfNotExists) {
      const threadId = await this.create();
      this.threadCache.set(entityId, threadId);
      
      // Limpiar cache si excede el tamaño máximo
      if (this.threadCache.size > this.maxCacheSize) {
        const firstKey = this.threadCache.keys().next().value;
        this.threadCache.delete(firstKey);
      }
      
      return threadId;
    }

    return null;
  }

  /**
   * Asocia un thread existente a una entidad
   */
  associate(entityId, threadId) {
    this.threadCache.set(entityId, threadId);
  }

  /**
   * Obtiene el thread de una entidad
   */
  get(entityId) {
    return this.threadCache.get(entityId) || null;
  }

  /**
   * Limpia el cache de threads
   */
  clearCache() {
    this.threadCache.clear();
  }

  /**
   * Lista mensajes de un thread
   */
  async listMessages(threadId, limit = 20) {
    const messages = await this.openai.beta.threads.messages.list(threadId, {
      limit
    });
    return messages.data;
  }

  /**
   * Obtiene un mensaje específico
   */
  async getMessage(threadId, messageId) {
    const message = await this.openai.beta.threads.messages.retrieve(threadId, messageId);
    return message;
  }
}

module.exports = ThreadManager;
