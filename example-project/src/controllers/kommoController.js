const KommoService = require('../services/kommoService');

/**
 * Controlador para manejar las solicitudes relacionadas con Kommo CRM
 */
class KommoController {
  constructor() {
    this.kommoService = new KommoService();
  }

  /**
   * Obtiene información de un lead
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async getLead(req, res) {
    try {
      const { lead_id } = req.params;

      if (!lead_id) {
        return res.status(400).json({ 
          error: 'El lead_id es requerido' 
        });
      }

      const leadData = await this.kommoService.getLead(lead_id);
      
      res.status(200).json({
        success: true,
        lead: leadData
      });

    } catch (error) {
      console.error('Error en getLead:', error);
      res.status(500).json({ 
        error: 'Error al obtener lead',
        details: error.message 
      });
    }
  }

  /**
   * Agrega una nota a un lead
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async addNote(req, res) {
    try {
      const { lead_id } = req.params;
      const { note } = req.body;

      if (!lead_id) {
        return res.status(400).json({ 
          error: 'El lead_id es requerido' 
        });
      }

      if (!note) {
        return res.status(400).json({ 
          error: 'La nota es requerida' 
        });
      }

      const result = await this.kommoService.addNoteToLead(lead_id, note);
      
      res.status(200).json({
        success: true,
        data: result
      });

    } catch (error) {
      console.error('Error en addNote:', error);
      res.status(500).json({ 
        error: 'Error al agregar nota',
        details: error.message 
      });
    }
  }

  /**
   * Verifica el estado del token de Kommo
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async verifyToken(req, res) {
    try {
      const isValid = await this.kommoService.verifyToken();
      
      res.status(200).json({
        success: true,
        tokenValid: isValid
      });

    } catch (error) {
      console.error('Error en verifyToken:', error);
      res.status(500).json({ 
        error: 'Error al verificar token',
        details: error.message 
      });
    }
  }

  /**
   * Refresca el token de Kommo manualmente
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async refreshToken(req, res) {
    try {
      await this.kommoService.refreshToken();
      
      res.status(200).json({
        success: true,
        message: 'Token refrescado exitosamente'
      });

    } catch (error) {
      console.error('Error en refreshToken:', error);
      res.status(500).json({ 
        error: 'Error al refrescar token',
        details: error.message 
      });
    }
  }

  /**
   * Actualiza campos personalizados de un lead
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async updateLeadFields(req, res) {
    try {
      const { lead_id } = req.params;
      const { fields, options } = req.body;

      if (!lead_id) {
        return res.status(400).json({ 
          error: 'El lead_id es requerido' 
        });
      }

      if (!fields) {
        return res.status(400).json({ 
          error: 'Los campos son requeridos' 
        });
      }

      const result = await this.kommoService.updateLeadFields(lead_id, fields, options || {});
      
      res.status(200).json({
        success: true,
        data: result
      });

    } catch (error) {
      console.error('Error en updateLeadFields:', error);
      res.status(500).json({ 
        error: 'Error al actualizar campos',
        details: error.message 
      });
    }
  }

  /**
   * Obtiene información de la cuenta
   * @param {Object} req - El objeto de solicitud
   * @param {Object} res - El objeto de respuesta
   */
  async getAccount(req, res) {
    try {
      const accountData = await this.kommoService.getAccount();
      
      res.status(200).json({
        success: true,
        account: accountData
      });

    } catch (error) {
      console.error('Error en getAccount:', error);
      res.status(500).json({ 
        error: 'Error al obtener cuenta',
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
      message: 'Kommo Controller funcionando correctamente',
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = KommoController;
