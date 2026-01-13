require('dotenv').config();
const { OpenAIService, KommoAuthService, ThreadManager, SchedulerService } = require('developer-holos-toolkit');
const fetch = require('node-fetch');

/**
 * OpenAI Service personalizado que extiende el OpenAIService del toolkit
 * Aquí puedes agregar tu lógica específica de negocio
 */
class CustomOpenAIService {
  constructor() {
    // Inicializar el servicio de OpenAI del toolkit
    this.openAIService = new OpenAIService({
      apiKey: process.env.OPENAI_API_KEY,
      assistantId: process.env.ASSISTANT_ID
    });

    // Registrar handlers personalizados para tool calls
    this.registerToolHandlers();
  }

  /**
   * Registra los handlers para las funciones que el asistente puede llamar
   */
  registerToolHandlers() {
    // Ejemplo: Handler para obtener datos de cliente
    this.openAIService.registerToolHandler('obtener_datos_cliente', async (args, context) => {
      try {
        console.log('Tool call: obtener_datos_cliente', args);
        // Aquí puedes implementar tu lógica, por ejemplo consultar una base de datos
        return {
          cliente: {
            id: args.cliente_id,
            nombre: 'Ejemplo Cliente',
            email: 'ejemplo@email.com'
          }
        };
      } catch (error) {
        console.error('Error en obtener_datos_cliente:', error);
        return { error: 'No se pudo obtener los datos del cliente' };
      }
    });

    // Ejemplo: Handler para buscar propiedades
    this.openAIService.registerToolHandler('buscar_propiedades', async (args, context) => {
      try {
        console.log('Tool call: buscar_propiedades', args);
        // Aquí implementarías tu lógica de búsqueda
        return {
          propiedades: [
            { id: 1, direccion: 'Ejemplo 123', precio: 100000 },
            { id: 2, direccion: 'Ejemplo 456', precio: 150000 }
          ]
        };
      } catch (error) {
        console.error('Error en buscar_propiedades:', error);
        return { error: 'No se pudieron buscar propiedades' };
      }
    });

    // Ejemplo: Handler para enviar información a Kommo
    this.openAIService.registerToolHandler('enviar_a_kommo', async (args, context) => {
      try {
        console.log('Tool call: enviar_a_kommo', args);
        
        // Obtener token de Kommo
        const token = await this.getKommoToken();
        
        // Usar KommoAuthService del toolkit para enviar a Kommo
        const KommoService = require('./kommoService');
        const kommoService = new KommoService();
        
        const result = await kommoService.addNoteToLead(args.lead_id, args.mensaje);
        return { success: true, data: result };
      } catch (error) {
        console.error('Error en enviar_a_kommo:', error);
        return { error: 'No se pudo enviar a Kommo' };
      }
    });
  }

  /**
   * Procesa un mensaje del cliente
   */
  async processMessage(message, threadId = null, leadId = null, customContext = {}) {
    try {
      // Crear thread si no existe
      if (!threadId) {
        threadId = await this.openAIService.createThread();
        console.log('Thread creado:', threadId);
      }

      // Contexto adicional para pasar a los tool handlers
      const context = {
        lead_id: leadId,
        ...customContext
      };

      // Procesar el mensaje con streaming
      console.log('Procesando mensaje:', message);
      const response = await this.openAIService.process(
        message,
        threadId,
        null, // instructions adicionales (opcional)
        context
      );

      return {
        message: response,
        threadId: threadId
      };
    } catch (error) {
      console.error('Error en processMessage:', error);
      throw error;
    }
  }

  /**
   * Crea un nuevo thread
   */
  async createThread() {
    return await this.openAIService.createThread();
  }

  /**
   * Obtiene los mensajes de un thread
   */
  async getThreadMessages(threadId) {
    return await this.openAIService.listMessages(threadId);
  }
}

module.exports = CustomOpenAIService;
