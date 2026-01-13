const CustomOpenAIService = require('../services/openaiService');

/**
 * Controlador para manejar las solicitudes relacionadas con OpenAI
 */
class OpenAIController {
  constructor() {
    this.openAIService = new CustomOpenAIService();
  }

  /**
   * Maneja la solicitud para procesar un mensaje de cliente
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async handleClientMessage(req, res) {
    try {
      const { thread_id, lead_id, msj_client } = req.body;

      // Validar que el mensaje existe
      if (!msj_client) {
        return res.status(400).json({ 
          error: 'El mensaje del cliente es requerido' 
        });
      }

      console.log(`Procesando mensaje para lead_id: ${lead_id || 'N/A'}`);

      // Procesar el mensaje usando el servicio
      const result = await this.openAIService.processMessage(
        msj_client,
        thread_id,
        lead_id
      );

      // Enviar la respuesta al cliente
      res.status(200).json({
        message: result.message,
        threadId: result.threadId
      });

    } catch (error) {
      console.error('Error en handleClientMessage:', error);
      res.status(500).json({ 
        error: 'Error al procesar la solicitud',
        details: error.message 
      });
    }
  }

  /**
   * Maneja la solicitud para crear un nuevo thread
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async createThread(req, res) {
    try {
      const threadId = await this.openAIService.createThread();
      
      res.status(200).json({
        success: true,
        threadId: threadId
      });

    } catch (error) {
      console.error('Error en createThread:', error);
      res.status(500).json({ 
        error: 'Error al crear thread',
        details: error.message 
      });
    }
  }

  /**
   * Obtiene los mensajes de un thread específico
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async getThreadMessages(req, res) {
    try {
      const { thread_id } = req.params;

      if (!thread_id) {
        return res.status(400).json({ 
          error: 'El thread_id es requerido' 
        });
      }

      const messages = await this.openAIService.getThreadMessages(thread_id);
      
      res.status(200).json({
        success: true,
        messages: messages
      });

    } catch (error) {
      console.error('Error en getThreadMessages:', error);
      res.status(500).json({ 
        error: 'Error al obtener mensajes del thread',
        details: error.message 
      });
    }
  }

  /**
   * Endpoint de prueba
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async test(req, res) {
    res.status(200).json({
      success: true,
      message: 'OpenAI Controller funcionando correctamente',
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = OpenAIController;
