/**
 * Manager para threads de OpenAI
 * Maneja creación, eliminación y listado de mensajes de threads
 * Los threads son desechables y se almacenan en Kommo
 */

const OpenAI = require('openai');

class ThreadManager {
  constructor(config = {}) {
    const apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    this.openai = new OpenAI({ apiKey });
  }

  /**
   * Crea un nuevo thread
   * El thread ID debe almacenarse en Kommo para su uso posterior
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
