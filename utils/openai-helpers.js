/**
 * Utilidades para trabajar con OpenAI
 */

const OpenAI = require('openai');

let openaiClient = null;

/**
 * Inicializa el cliente de OpenAI
 */
function initializeClient(apiKey = null) {
  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error('OpenAI API Key es requerida');
  }
  openaiClient = new OpenAI({ apiKey: key });
  return openaiClient;
}

/**
 * Obtiene el cliente de OpenAI (lo inicializa si es necesario)
 */
function getClient() {
  if (!openaiClient) {
    initializeClient();
  }
  return openaiClient;
}

/**
 * Crea un nuevo thread
 */
async function createdThread() {
  const client = getClient();
  const thread = await client.beta.threads.create();
  return thread.id;
}

/**
 * Elimina un thread
 */
async function deletedThread(threadId) {
  const client = getClient();
  await client.beta.threads.del(threadId);
}

/**
 * Crea un mensaje en un thread
 */
async function createdMessage(threadId, content) {
  const client = getClient();
  const message = await client.beta.threads.messages.create(threadId, {
    role: 'user',
    content
  });
  return message;
}

/**
 * Lista mensajes de un thread
 */
async function listMessages(threadId, limit = 20) {
  const client = getClient();
  const messages = await client.beta.threads.messages.list(threadId, { limit });
  return messages.data;
}

/**
 * Obtiene el último mensaje del asistente en un thread
 */
async function getLastAssistantMessage(threadId) {
  const messages = await listMessages(threadId);
  const assistantMessage = messages.find(msg => msg.role === 'assistant');
  
  if (!assistantMessage) {
    return null;
  }

  const textContent = assistantMessage.content.find(c => c.type === 'text');
  return textContent?.text?.value || null;
}

module.exports = {
  initializeClient,
  getClient,
  createdThread,
  deletedThread,
  createdMessage,
  listMessages,
  getLastAssistantMessage
};
