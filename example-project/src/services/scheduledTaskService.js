require('dotenv').config();
const { SchedulerService } = require('developer-holos-toolkit');

/**
 * Servicio para manejar tareas programadas
 * Utiliza el SchedulerService del toolkit
 */
class ScheduledTaskService {
  constructor() {
    this.schedulers = [];
  }

  /**
   * Inicia todas las tareas programadas
   */
  start() {
    console.log('Iniciando tareas programadas...');

    // Ejemplo 1: Tarea diaria a las 2 AM
    const dailyTaskScheduler = new SchedulerService({
      scheduleType: 'daily',
      time: '02:00'
    });

    dailyTaskScheduler.schedule(async () => {
      console.log('Ejecutando tarea diaria de mantenimiento...');
      await this.runDailyMaintenance();
    });

    this.schedulers.push(dailyTaskScheduler);

    // Ejemplo 2: Tarea cada 6 horas
    const intervalTaskScheduler = new SchedulerService({
      scheduleType: 'interval',
      hours: 6
    });

    intervalTaskScheduler.schedule(async () => {
      console.log('Ejecutando tarea de sincronización...');
      await this.runSyncTask();
    });

    this.schedulers.push(intervalTaskScheduler);

    console.log(`${this.schedulers.length} tareas programadas iniciadas`);
  }

  /**
   * Detiene todas las tareas programadas
   */
  stop() {
    console.log('Deteniendo tareas programadas...');
    this.schedulers.forEach(scheduler => {
      if (scheduler.stop) {
        scheduler.stop();
      }
    });
    this.schedulers = [];
  }

  /**
   * Tarea de mantenimiento diaria
   */
  async runDailyMaintenance() {
    try {
      console.log('Iniciando mantenimiento diario...');
      
      // Aquí puedes agregar tu lógica de mantenimiento
      // Por ejemplo: limpiar logs antiguos, actualizar datos, etc.
      
      console.log('Mantenimiento diario completado');
    } catch (error) {
      console.error('Error en mantenimiento diario:', error);
    }
  }

  /**
   * Tarea de sincronización periódica
   */
  async runSyncTask() {
    try {
      console.log('Iniciando sincronización...');
      
      // Aquí puedes agregar tu lógica de sincronización
      // Por ejemplo: sincronizar con APIs externas, actualizar cache, etc.
      
      console.log('Sincronización completada');
    } catch (error) {
      console.error('Error en sincronización:', error);
    }
  }
}

module.exports = new ScheduledTaskService();
