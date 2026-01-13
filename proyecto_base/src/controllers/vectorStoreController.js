const scheduledTaskService = require('../services/scheduledTaskService');
const XMLFeedService = require('../services/xmlFeedService');
const VectorStoreService = require('../services/vectorStoreService');

class VectorStoreController {
  
  /**
   * Ejecuta inmediatamente una actualización del vector store
   */
  async runUpdateNow(req, res) {
    try {
      const result = await scheduledTaskService.runNow();
      
      if (result.status === 'success') {
        res.status(200).json({
          success: true,
          message: 'Vector store actualizado exitosamente',
          data: result
        });
      } else if (result.status === 'skipped') {
        res.status(409).json({
          success: false,
          message: 'Ya hay una actualización en proceso',
          data: result
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Error durante la actualización',
          error: result.message
        });
      }
    } catch (error) {
      console.error('Error en runUpdateNow:', error);
      res.status(500).json({
        success: false,
        message: 'Error ejecutando actualización',
        error: error.message
      });
    }
  }

  /**
   * Obtiene el estado del servicio programado
   */
  getStatus(req, res) {
    try {
      const status = scheduledTaskService.getStatus();
      res.status(200).json({
        success: true,
        data: status
      });
    } catch (error) {
      console.error('Error en getStatus:', error);
      res.status(500).json({
        success: false,
        message: 'Error obteniendo estado',
        error: error.message
      });
    }
  }

  /**
   * Solo procesa el XML sin actualizar el vector store
   */
  async processXMLOnly(req, res) {
    try {
      const xmlService = new XMLFeedService();
      const result = await xmlService.processAndSave();
      
      res.status(200).json({
        success: true,
        message: 'XML procesado exitosamente',
        data: result
      });
    } catch (error) {
      console.error('Error en processXMLOnly:', error);
      res.status(500).json({
        success: false,
        message: 'Error procesando XML',
        error: error.message
      });
    }
  }

  /**
   * Obtiene estadísticas del vector store
   */
  async getVectorStoreStats(req, res) {
    try {
      const vectorService = new VectorStoreService();
      let vectorStoreId = process.env.VECTOR_STORE_ID || await vectorService.getAssistantVectorStore();
      
      if (!vectorStoreId) {
        return res.status(404).json({
          success: false,
          message: 'No se encontró ningún vector store configurado'
        });
      }

      const stats = await vectorService.getVectorStoreStats(vectorStoreId);
      
      res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error en getVectorStoreStats:', error);
      res.status(500).json({
        success: false,
        message: 'Error obteniendo estadísticas',
        error: error.message
      });
    }
  }

  /**
   * Inicia la tarea programada
   */
  startScheduledTask(req, res) {
    try {
      scheduledTaskService.start();
      const status = scheduledTaskService.getStatus();
      
      res.status(200).json({
        success: true,
        message: 'Tarea programada iniciada',
        data: status
      });
    } catch (error) {
      console.error('Error en startScheduledTask:', error);
      res.status(500).json({
        success: false,
        message: 'Error iniciando tarea programada',
        error: error.message
      });
    }
  }

  /**
   * Detiene la tarea programada
   */
  stopScheduledTask(req, res) {
    try {
      scheduledTaskService.stop();
      const status = scheduledTaskService.getStatus();
      
      res.status(200).json({
        success: true,
        message: 'Tarea programada detenida',
        data: status
      });
    } catch (error) {
      console.error('Error en stopScheduledTask:', error);
      res.status(500).json({
        success: false,
        message: 'Error deteniendo tarea programada',
        error: error.message
      });
    }
  }
}

module.exports = new VectorStoreController();
