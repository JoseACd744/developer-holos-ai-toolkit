const XMLFeedService = require('./xmlFeedService');
const VectorStoreService = require('./vectorStoreService');
const path = require('path');

class ScheduledTaskService {
  constructor() {
    this.xmlService = new XMLFeedService();
    this.vectorService = new VectorStoreService();
    this.isRunning = false;
    this.lastRun = null;
    this.nextRun = null;
    this.intervalId = null;
    this.timeoutId = null;
  }

  /**
   * Ejecuta el proceso completo de actualización
   */
  async runUpdate() {
    if (this.isRunning) {
      console.log('Ya hay una actualización en proceso, saltando...');
      return { status: 'skipped', message: 'Update already running' };
    }

    try {
      this.isRunning = true;
      const startTime = new Date();
      
      console.log('\n========================================');
      console.log(`INICIANDO ACTUALIZACIÓN PROGRAMADA`);
      console.log(`Fecha/Hora: ${startTime.toLocaleString('es-GT', { timeZone: 'America/Guatemala' })}`);
      console.log('========================================\n');

      // Paso 1: Descargar y procesar el XML
      console.log('Paso 1/3: Procesando feed XML...');
      const xmlResult = await this.xmlService.processAndSave();
      console.log(`✓ XML procesado: ${xmlResult.total} propiedades encontradas\n`);

      // Paso 2: Actualizar el vector store
      console.log('Paso 2/3: Actualizando vector store...');
      const txtPath = path.join(__dirname, '../../data/propiedades.txt');
      const vectorResult = await this.vectorService.updateVectorStoreWithFile(txtPath);
      console.log(`✓ Vector store actualizado: ${vectorResult.vectorStoreId}\n`);

      // Paso 3: Registro de estadísticas
      console.log('Paso 3/3: Verificando estadísticas...');
      const stats = await this.vectorService.getVectorStoreStats(vectorResult.vectorStoreId);
      console.log(`✓ Archivos en vector store: ${stats.file_counts.completed || 0}\n`);

      const endTime = new Date();
      const duration = ((endTime - startTime) / 1000).toFixed(2);

      this.lastRun = endTime;

      console.log('========================================');
      console.log('ACTUALIZACIÓN COMPLETADA EXITOSAMENTE');
      console.log(`Duración: ${duration} segundos`);
      console.log(`Próxima actualización: ${this.nextRun?.toLocaleString('es-GT', { timeZone: 'America/Guatemala' }) || 'No programada'}`);
      console.log('========================================\n');

      return {
        status: 'success',
        duration: duration,
        properties: xmlResult.total,
        vectorStoreId: vectorResult.vectorStoreId,
        fileId: vectorResult.fileId,
        timestamp: endTime.toISOString()
      };

    } catch (error) {
      console.error('\n❌ ERROR EN LA ACTUALIZACIÓN:', error.message);
      console.error('Stack:', error.stack);
      
      return {
        status: 'error',
        message: error.message,
        timestamp: new Date().toISOString()
      };
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Calcula milisegundos hasta la próxima ejecución a las 2:00 AM
   */
  calculateTimeUntilNextRun() {
    const now = new Date();
    const nextRun = new Date(now);
    
    // Configurar para las 2:00 AM (ajustado a hora de Guatemala UTC-6)
    nextRun.setHours(2, 0, 0, 0);
    
    // Si ya pasaron las 2:00 AM hoy, programar para mañana
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }
    
    this.nextRun = nextRun;
    return nextRun.getTime() - now.getTime();
  }

  /**
   * Programa la próxima ejecución
   */
  scheduleNextRun() {
    const delay = this.calculateTimeUntilNextRun();
    
    console.log('\n✓ Programando próxima actualización');
    console.log(`  - Próxima ejecución: ${this.nextRun.toLocaleString('es-GT', { timeZone: 'America/Guatemala' })}`);
    console.log(`  - Tiempo de espera: ${(delay / 1000 / 60 / 60).toFixed(2)} horas\n`);
    
    // Limpiar timeout anterior si existe
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
    }
    
    // Programar la próxima ejecución
    this.timeoutId = setTimeout(async () => {
      await this.runUpdate();
      // Después de ejecutar, programar la siguiente
      this.scheduleNextRun();
    }, delay);
  }

  /**
   * Inicia la tarea programada (cada 24 horas a las 2:00 AM)
   */
  start() {
    if (this.timeoutId) {
      console.log('La tarea programada ya está activa');
      return;
    }

    console.log('\n✓ Tarea programada iniciada exitosamente');
    console.log(`  - Frecuencia: Cada 24 horas a las 2:00 AM (hora de Guatemala)`);
    console.log(`  - Estado: ${this.isRunning ? 'Ejecutando' : 'En espera'}`);
    
    // Programar la primera ejecución
    this.scheduleNextRun();
  }

  /**
   * Detiene la tarea programada
   */
  stop() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
      console.log('✓ Tarea programada detenida');
    }
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * Ejecuta inmediatamente una actualización (útil para pruebas)
   */
  async runNow() {
    console.log('Ejecutando actualización inmediata...');
    return await this.runUpdate();
  }

  /**
   * Obtiene el estado actual del servicio
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      isScheduled: this.timeoutId !== null,
      lastRun: this.lastRun?.toISOString() || null,
      nextRun: this.nextRun?.toISOString() || null,
      scheduledTime: '2:00 AM',
      timezone: 'America/Guatemala'
    };
  }
}

// Singleton
const instance = new ScheduledTaskService();
module.exports = instance;
