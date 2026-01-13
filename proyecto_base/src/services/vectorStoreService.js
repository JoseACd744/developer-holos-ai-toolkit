require('dotenv').config();
const OpenAI = require('openai');
const fs = require('fs').promises;
const path = require('path');

class VectorStoreService {
  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.openai = new OpenAI({ apiKey });
    this.assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
    this.vectorStoreId = process.env.VECTOR_STORE_ID; // Lo configuraremos en .env
  }

  /**
   * Obtiene el vector store actual del asistente
   */
  async getAssistantVectorStore() {
    try {
      const assistant = await this.openai.beta.assistants.retrieve(this.assistantId);
      
      // Verificar si tiene vector stores
      if (assistant.tool_resources?.file_search?.vector_store_ids?.length > 0) {
        return assistant.tool_resources.file_search.vector_store_ids[0];
      }
      
      return null;
    } catch (error) {
      console.error('Error obteniendo vector store del asistente:', error);
      throw error;
    }
  }

  /**
   * Crea un nuevo vector store
   */
  async createVectorStore(name = 'Propiedades Inmobiliarias') {
    try {
      console.log('Creando nuevo vector store...');
      const vectorStore = await this.openai.beta.vectorStores.create({
        name,
        expires_after: {
          anchor: 'last_active_at',
          days: 365
        }
      });

      console.log(`Vector store creado: ${vectorStore.id}`);
      return vectorStore.id;
    } catch (error) {
      console.error('Error creando vector store:', error);
      throw error;
    }
  }

  /**
   * Sube un archivo al vector store
   */
  async uploadFileToVectorStore(filePath, vectorStoreId) {
    try {
      console.log(`Subiendo archivo: ${filePath}`);
      
      // Leer el archivo
      const fileContent = await fs.readFile(filePath);
      const fileName = path.basename(filePath);

      // Crear el archivo en OpenAI
      const file = await this.openai.files.create({
        file: new File([fileContent], fileName, { type: 'text/plain' }),
        purpose: 'assistants'
      });

      console.log(`Archivo creado en OpenAI: ${file.id}`);

      // Agregar el archivo al vector store
      await this.openai.beta.vectorStores.files.create(vectorStoreId, {
        file_id: file.id
      });

      console.log(`Archivo agregado al vector store: ${vectorStoreId}`);

      return file.id;
    } catch (error) {
      console.error('Error subiendo archivo al vector store:', error);
      throw error;
    }
  }

  /**
   * Lista todos los archivos en el vector store
   */
  async listVectorStoreFiles(vectorStoreId) {
    try {
      const files = await this.openai.beta.vectorStores.files.list(vectorStoreId);
      return files.data;
    } catch (error) {
      console.error('Error listando archivos del vector store:', error);
      throw error;
    }
  }

  /**
   * Elimina un archivo del vector store
   */
  async deleteFileFromVectorStore(vectorStoreId, fileId) {
    try {
      console.log(`Eliminando archivo ${fileId} del vector store...`);
      
      // Eliminar del vector store
      await this.openai.beta.vectorStores.files.del(vectorStoreId, fileId);
      
      // Eliminar el archivo de OpenAI
      await this.openai.files.del(fileId);
      
      console.log(`Archivo ${fileId} eliminado exitosamente`);
    } catch (error) {
      console.error(`Error eliminando archivo ${fileId}:`, error);
      // No lanzamos error para continuar con otros archivos
    }
  }

  /**
   * Elimina todos los archivos del vector store
   */
  async clearVectorStore(vectorStoreId) {
    try {
      console.log('Limpiando vector store...');
      const files = await this.listVectorStoreFiles(vectorStoreId);
      
      console.log(`Encontrados ${files.length} archivos para eliminar`);
      
      for (const file of files) {
        await this.deleteFileFromVectorStore(vectorStoreId, file.id);
      }
      
      console.log('Vector store limpiado exitosamente');
    } catch (error) {
      console.error('Error limpiando vector store:', error);
      throw error;
    }
  }

  /**
   * Actualiza el asistente con el vector store
   */
  async updateAssistantVectorStore(vectorStoreId) {
    try {
      console.log(`Actualizando asistente con vector store ${vectorStoreId}...`);
      
      await this.openai.beta.assistants.update(this.assistantId, {
        tool_resources: {
          file_search: {
            vector_store_ids: [vectorStoreId]
          }
        }
      });

      console.log('Asistente actualizado exitosamente');
    } catch (error) {
      console.error('Error actualizando asistente:', error);
      throw error;
    }
  }

  /**
   * Proceso completo: limpia el vector store y sube nuevo archivo
   */
  async updateVectorStoreWithFile(filePath) {
    try {
      console.log('=== Iniciando actualización del vector store ===');
      
      // Obtener o crear vector store
      let vectorStoreId = this.vectorStoreId || await this.getAssistantVectorStore();
      
      if (!vectorStoreId) {
        console.log('No se encontró vector store, creando uno nuevo...');
        vectorStoreId = await this.createVectorStore();
        this.vectorStoreId = vectorStoreId;
      }

      console.log(`Usando vector store: ${vectorStoreId}`);

      // Limpiar archivos antiguos
      await this.clearVectorStore(vectorStoreId);

      // Subir nuevo archivo
      const fileId = await this.uploadFileToVectorStore(filePath, vectorStoreId);

      // Actualizar asistente
      await this.updateAssistantVectorStore(vectorStoreId);

      console.log('=== Actualización completada exitosamente ===');

      return {
        success: true,
        vectorStoreId,
        fileId,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error en actualización del vector store:', error);
      throw error;
    }
  }

  /**
   * Obtiene estadísticas del vector store
   */
  async getVectorStoreStats(vectorStoreId) {
    try {
      const vectorStore = await this.openai.beta.vectorStores.retrieve(vectorStoreId);
      const files = await this.listVectorStoreFiles(vectorStoreId);

      return {
        id: vectorStore.id,
        name: vectorStore.name,
        status: vectorStore.status,
        file_counts: vectorStore.file_counts,
        created_at: new Date(vectorStore.created_at * 1000).toISOString(),
        files: files.map(f => ({
          id: f.id,
          status: f.status,
          created_at: new Date(f.created_at * 1000).toISOString()
        }))
      };
    } catch (error) {
      console.error('Error obteniendo estadísticas:', error);
      throw error;
    }
  }
}

module.exports = VectorStoreService;
