/**
 * Servicio de autenticación para Kommo CRM
 * Maneja tokens de acceso y refresh automático
 */

const axios = require('axios');
const https = require('https');

class KommoAuthService {
  constructor(config = {}) {
    this.domain = config.domain || process.env.SUBDOMINIO;
    this.clientId = config.clientId || process.env.CLIENT_ID;
    this.clientSecret = config.clientSecret || process.env.CLIENT_SECRET;
    this.redirectUri = config.redirectUri || process.env.CLIENT_REDIRECT_URI;
    
    // Modelo de base de datos para tokens (opcional)
    this.TokenModel = config.tokenModel || null;
    
    // Cache en memoria
    this.tokenCache = {
      access_token: null,
      refresh_token: null,
      domain: this.domain
    };
    
    this.httpsAgent = new https.Agent({ rejectUnauthorized: false });
  }

  /**
   * Lee token desde BD o cache
   */
  async readToken() {
    if (this.TokenModel) {
      let token = await this.TokenModel.findOne({ where: { domain: this.domain } });
      if (!token) {
        token = await this.TokenModel.create({ 
          domain: this.domain, 
          access_token: '', 
          refresh_token: '' 
        });
      }
      this.tokenCache = {
        access_token: token.access_token,
        refresh_token: token.refresh_token,
        domain: this.domain
      };
      return this.tokenCache;
    }
    
    return this.tokenCache;
  }

  /**
   * Guarda token en BD o cache
   */
  async writeToken(tokenData) {
    if (this.TokenModel) {
      let token = await this.TokenModel.findOne({ where: { domain: this.domain } });
      if (token) {
        await token.update(tokenData);
      } else {
        await this.TokenModel.create({ domain: this.domain, ...tokenData });
      }
    }
    
    this.tokenCache = { ...this.tokenCache, ...tokenData };
    
    // Actualizar variable de entorno si existe
    if (tokenData.access_token) {
      process.env.TOKEN_API_KOMMO = tokenData.access_token;
    }
  }

  /**
   * Refresca el token de acceso
   */
  async refreshToken() {
    console.log('Refrescando token de Kommo...');

    const tokenData = await this.readToken();

    const data = {
      client_id: this.clientId,
      client_secret: this.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: tokenData.refresh_token,
      redirect_uri: this.redirectUri,
    };

    const link = `https://${this.domain}.kommo.com/oauth2/access_token`;

    try {
      const response = await axios.post(link, data, {
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        httpsAgent: this.httpsAgent
      });

      const code = response.status;
      const responseData = response.data;

      if (code < 200 || code > 204) {
        const error = responseData.error || 'Error indefinido';
        throw new Error(`Error: ${error}\nCódigo: ${code}`);
      }

      const { access_token, refresh_token } = responseData;

      await this.writeToken({ access_token, refresh_token });

      console.log('✓ Tokens actualizados correctamente');
      
      return { access_token, refresh_token };
    } catch (error) {
      if (error.response) {
        console.error('Error en respuesta:', error.response.data);
        console.error('Código de estado:', error.response.status);
      } else if (error.request) {
        console.error('Sin respuesta:', error.request);
      } else {
        console.error('Error en configuración:', error.message);
      }
      throw error;
    }
  }

  /**
   * Verifica si el token actual es válido
   */
  async verifyToken() {
    try {
      const tokenData = await this.readToken();
      
      if (!tokenData.access_token) {
        console.log('No hay token disponible');
        return false;
      }

      console.log(`Verificando token en dominio: ${this.domain}`);
      
      const response = await axios.get(`https://${this.domain}.kommo.com/api/v4/account`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        httpsAgent: this.httpsAgent
      });

      console.log('✓ Token válido');
      return response.status === 200;
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('Token inválido o expirado');
        return false;
      }
      console.error('Error verificando token:', error.message);
      throw error;
    }
  }

  /**
   * Autentica automáticamente (verifica y refresca si es necesario)
   */
  async authenticate() {
    try {
      const isValid = await this.verifyToken();
      if (!isValid) {
        await this.refreshToken();
      }
      return true;
    } catch (error) {
      console.error('Error durante autenticación:', error);
      throw error;
    }
  }

  /**
   * Obtiene el token actual (autentica automáticamente si es necesario)
   */
  async getToken() {
    await this.authenticate();
    const tokenData = await this.readToken();
    return tokenData.access_token;
  }

  /**
   * Realiza una petición autenticada a la API de Kommo
   */
  async request(method, endpoint, data = null) {
    const token = await this.getToken();
    const url = `https://${this.domain}.kommo.com/api/v4${endpoint}`;

    const config = {
      method,
      url,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      httpsAgent: this.httpsAgent
    };

    if (data) {
      config.data = data;
    }

    try {
      const response = await axios(config);
      return response.data;
    } catch (error) {
      // Si falla por token, intentar refrescar y reintentar
      if (error.response?.status === 401) {
        console.log('Token expirado, refrescando...');
        await this.refreshToken();
        
        // Reintentar con nuevo token
        const newToken = await this.getToken();
        config.headers.Authorization = `Bearer ${newToken}`;
        const retryResponse = await axios(config);
        return retryResponse.data;
      }
      throw error;
    }
  }
}

module.exports = KommoAuthService;
