require('dotenv').config();
const { KommoAuthService } = require('developer-holos-toolkit');

/**
 * Servicio para manejar la integración con Kommo CRM
 * Utiliza el KommoAuthService del toolkit que maneja kommo.com
 */
class KommoService {
  constructor() {
    this.kommoAuth = null;
    this.initializeAuth();
  }

  /**
   * Inicializa el servicio de autenticación de Kommo
   */
  initializeAuth() {
    try {
      this.kommoAuth = new KommoAuthService({
        domain: process.env.KOMMO_SUBDOMAIN,
        clientId: process.env.KOMMO_CLIENT_ID,
        clientSecret: process.env.KOMMO_CLIENT_SECRET,
        redirectUri: process.env.KOMMO_REDIRECT_URI,
        // tokenModel: Token (opcional, si usas Sequelize)
      });

      console.log('KommoAuthService inicializado correctamente');
    } catch (error) {
      console.error('Error al inicializar KommoAuthService:', error);
    }
  }

  /**
   * Obtiene un token válido de Kommo (maneja refresh automáticamente)
   */
  async getValidToken() {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      // getToken() verifica y refresca automáticamente si es necesario
      const token = await this.kommoAuth.getToken();
      return token;
    } catch (error) {
      console.error('Error al obtener token de Kommo:', error);
      throw error;
    }
  }

  /**
   * Verifica si el token actual es válido
   */
  async verifyToken() {
    try {
      if (!this.kommoAuth) {
        return false;
      }

      const isValid = await this.kommoAuth.verifyToken();
      return isValid;
    } catch (error) {
      console.error('Error al verificar token:', error);
      return false;
    }
  }

  /**
   * Refresca el token manualmente
   */
  async refreshToken() {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      const result = await this.kommoAuth.refreshToken();
      console.log('Token refrescado exitosamente');
      return result;
    } catch (error) {
      console.error('Error al refrescar token:', error);
      throw error;
    }
  }

  /**
   * Obtiene información de un lead de Kommo
   * Usa el método request() del toolkit que maneja kommo.com
   */
  async getLead(leadId) {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      // Usar el método request del toolkit (maneja kommo.com automáticamente)
      const leadData = await this.kommoAuth.request('GET', `/leads/${leadId}`);
      return leadData;
    } catch (error) {
      console.error('Error en getLead:', error);
      throw error;
    }
  }

  /**
   * Agrega una nota a un lead en Kommo
   * Usa el método request() del toolkit
   */
  async addNoteToLead(leadId, noteText) {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      const noteData = [{
        note_type: 'common',
        params: {
          text: noteText
        }
      }];

      // Usar el método request del toolkit
      const result = await this.kommoAuth.request('POST', `/leads/${leadId}/notes`, noteData);
      return result;
    } catch (error) {
      console.error('Error en addNoteToLead:', error);
      throw error;
    }
  }

  /**
   * Actualiza campos personalizados de un lead
   * Usa el método updateLeadFields del toolkit
   */
  async updateLeadFields(leadId, fields, options = {}) {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      const result = await this.kommoAuth.updateLeadFields(leadId, fields, options);
      return result;
    } catch (error) {
      console.error('Error en updateLeadFields:', error);
      throw error;
    }
  }

  /**
   * Obtiene información de la cuenta
   */
  async getAccount() {
    try {
      if (!this.kommoAuth) {
        throw new Error('KommoAuthService no inicializado');
      }

      const accountData = await this.kommoAuth.request('GET', '/account');
      return accountData;
    } catch (error) {
      console.error('Error en getAccount:', error);
      throw error;
    }
  }
}

module.exports = KommoService;
