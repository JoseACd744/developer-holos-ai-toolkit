/**
 * Servicio genérico para OpenAI Assistants
 * Maneja threads, mensajes, streaming y tool calls
 */

const OpenAI = require('openai');

class OpenAIService {
  constructor(config = {}) {
    const apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    
    if (!apiKey) {
      throw new Error('OpenAI API Key es requerida');
    }
    
    this.openai = new OpenAI({ apiKey });
    this.defaultAssistantId = config.assistantId || process.env.ASSISTANT_ID;
    this.toolHandlers = new Map();
  }

  /**
   * Registra un manejador para un tool call específico
   * @param {string} toolName - Nombre del tool
   * @param {Function} handler - Función manejadora async
   */
  registerToolHandler(toolName, handler) {
    this.toolHandlers.set(toolName, handler);
  }

  /**
   * Espera a que terminen ejecuciones activas en un thread
   * @param {string} threadId - ID del thread
   */
  async waitForActiveRunsToComplete(threadId) {
    const checkInterval = 2000;
    
    try {
      console.log('Verificando ejecuciones activas...');
      const runs = await this.openai.beta.threads.runs.list(threadId);
      
      let activeRuns = runs.data.filter(run => 
        ['in_progress', 'queued', 'requires_action'].includes(run.status)
      );
      
      if (activeRuns.length === 0) {
        console.log('No hay ejecuciones activas. Continuando...');
        return;
      }
      
      console.log(`Encontradas ${activeRuns.length} ejecuciones activas. Esperando...`);
      
      while (activeRuns.length > 0) {
        await new Promise(resolve => setTimeout(resolve, checkInterval));
        
        const stillActiveRuns = [];
        
        for (const activeRun of activeRuns) {
          try {
            const runInfo = await this.openai.beta.threads.runs.retrieve(threadId, activeRun.id);
            
            if (['in_progress', 'queued', 'requires_action'].includes(runInfo.status)) {
              stillActiveRuns.push(activeRun);
            } else {
              console.log(`Ejecución ${activeRun.id} terminada: ${runInfo.status}`);
            }
          } catch (error) {
            console.warn(`Error verificando ejecución ${activeRun.id}:`, error.message);
          }
        }
        
        activeRuns = stillActiveRuns;
      }
      
      console.log('Todas las ejecuciones terminadas.');
    } catch (error) {
      console.error('Error verificando ejecuciones activas:', error);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  /**
   * Crea un nuevo thread
   */
  async createThread() {
    const thread = await this.openai.beta.threads.create();
    return thread.id;
  }

  /**
   * Elimina un thread
   * @param {string} threadId
   */
  async deleteThread(threadId) {
    await this.openai.beta.threads.del(threadId);
  }

  /**
   * Crea un mensaje en el thread
   * @param {string} threadId
   * @param {string} content
   */
  async createMessage(threadId, content) {
    const message = await this.openai.beta.threads.messages.create(threadId, {
      role: 'user',
      content
    });
    return message;
  }

  /**
   * Ejecuta el asistente con streaming
   * @param {string} threadId
   * @param {string} assistantId - Opcional, usa el default si no se proporciona
   * @param {Object} additionalContext - Contexto adicional para tool handlers
   */
  async runWithStreaming(threadId, assistantId = null, additionalContext = {}) {
    const asstId = assistantId || this.defaultAssistantId;
    
    if (!asstId) {
      throw new Error('Assistant ID es requerido');
    }

    let fullResponse = '';
    
    const stream = await this.openai.beta.threads.runs.create(threadId, {
      assistant_id: asstId,
      stream: true
    });

    for await (const event of stream) {
      if (event.event === 'thread.message.delta') {
        const delta = event.data.delta.content?.[0];
        if (delta?.type === 'text' && delta.text?.value) {
          fullResponse += delta.text.value;
        }
      }
      
      if (event.event === 'thread.run.requires_action') {
        const runId = event.data.id;
        const toolCalls = event.data.required_action.submit_tool_outputs.tool_calls;
        
        await this.handleToolCalls(toolCalls, runId, threadId, additionalContext);
      }
    }

    return fullResponse;
  }

  /**
   * Maneja tool calls
   * @param {Array} toolCalls
   * @param {string} runId
   * @param {string} threadId
   * @param {Object} context
   */
  async handleToolCalls(toolCalls, runId, threadId, context = {}) {
    const toolOutputs = [];

    for (const toolCall of toolCalls) {
      const functionName = toolCall.function.name;
      const args = JSON.parse(toolCall.function.arguments);
      
      const handler = this.toolHandlers.get(functionName);
      
      if (handler) {
        try {
          const output = await handler(args, context);
          toolOutputs.push({
            tool_call_id: toolCall.id,
            output: JSON.stringify(output)
          });
        } catch (error) {
          console.error(`Error ejecutando tool ${functionName}:`, error);
          toolOutputs.push({
            tool_call_id: toolCall.id,
            output: JSON.stringify({ error: error.message })
          });
        }
      } else {
        console.warn(`No hay handler registrado para tool: ${functionName}`);
        toolOutputs.push({
          tool_call_id: toolCall.id,
          output: JSON.stringify({ error: 'Handler no encontrado' })
        });
      }
    }

    if (toolOutputs.length > 0) {
      await this.submitToolOutputs(toolOutputs, runId, threadId);
    }
  }

  /**
   * Envía tool outputs con retry
   * @param {Array} toolOutputs
   * @param {string} runId
   * @param {string} threadId
   */
  async submitToolOutputs(toolOutputs, runId, threadId) {
    const maxRetries = 5;
    const baseDelay = 2000;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        await this.openai.beta.threads.runs.submitToolOutputs(threadId, runId, {
          tool_outputs: toolOutputs
        });
        console.log('Tool outputs enviados exitosamente');
        return;
      } catch (error) {
        if (attempt < maxRetries - 1) {
          const delay = baseDelay * Math.pow(2, attempt);
          console.log(`Reintento ${attempt + 1}/${maxRetries} en ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        } else {
          throw error;
        }
      }
    }
  }

  /**
   * Método principal simplificado
   * @param {string} message - Mensaje del usuario
   * @param {string} threadId - ID del thread
   * @param {string} assistantId - ID del asistente (opcional)
   * @param {Object} context - Contexto adicional
   */
  async process(message, threadId, assistantId = null, context = {}) {
    await this.waitForActiveRunsToComplete(threadId);
    await this.createMessage(threadId, message);
    const response = await this.runWithStreaming(threadId, assistantId, context);
    return response;
  }
}

module.exports = OpenAIService;
