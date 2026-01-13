const OpenAIService = require('../services/openaiService');

/**
 * Clase OpenAIController que maneja las solicitudes relacionadas con OpenAI.
 */
class OpenAIController {
  constructor() {
    this.openAIService = new OpenAIService();
  }

  /**
   * Maneja la solicitud para procesar un mensaje de cliente.
   * @param {Object} req - El objeto de solicitud.
   * @param {Object} res - El objeto de respuesta.
   */
  async handleClientMessage(req, res) {
    try {
      const { thread_id, lead_id, msj_client } = req.body.data;

      // Crear un nuevo hilo si no se proporciona uno
      let threadId = thread_id || await this.openAIService.createdThread();

      // Procesar el mensaje y obtener la respuesta de OpenAI
      const responseAI = await this.openAIService.main(msj_client, threadId, lead_id);

      // Enviar la respuesta al cliente
      res.status(200).json({ msj: responseAI, threadId: threadId });
    } catch (error) {
      console.error("Error en handleClientMessage:", error);
      res.status(500).json({ message: 'Error al procesar la solicitud' });
    }
  }

  /**
   * Maneja la solicitud para la ruta base_ia.
   * @param {Object} req - El objeto de solicitud.
   * @param {Object} res - El objeto de respuesta.
   */
  async handleBaseIA(req, res, assistantId) {
    try {
      const requestData = await this.openAIService.processRequestData(req);
      if (!requestData) {
        return res.status(400).json({ message: 'Datos de solicitud inválidos' });
      }

      const { msj_client, lead_id, thread_id } = requestData;

      // Crear un nuevo hilo si no se proporciona uno
      let threadId = thread_id || await this.openAIService.createdThread();

      // Procesar el mensaje y obtener la respuesta de OpenAI
      const responseAI = await this.openAIService.main(msj_client, threadId, lead_id, assistantId);

      // Enviar la respuesta al cliente
      res.status(200).json({ msj: responseAI, threadId: threadId });
    } catch (error) {
      console.error("Error en handleBaseIA:", error);
      res.status(500).json({ message: 'Error al procesar la solicitud' });
    }
  }
}

module.exports = OpenAIController;