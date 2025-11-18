/**
 * Servicio de tareas programadas
 * Ejecuta funciones en intervalos específicos o a horas determinadas
 */

class SchedulerService {
  constructor() {
    this.tasks = new Map();
    this.isRunning = false;
  }

  /**
   * Programa una tarea para ejecutarse diariamente a una hora específica
   * @param {string} taskName - Nombre de la tarea
   * @param {Function} taskFunction - Función a ejecutar
   * @param {Object} options - { hour: 2, minute: 0, timezone: 'America/Guatemala' }
   */
  scheduleDailyTask(taskName, taskFunction, options = {}) {
    const { hour = 2, minute = 0 } = options;

    const calculateNextRun = () => {
      const now = new Date();
      const nextRun = new Date(now);
      
      nextRun.setHours(hour, minute, 0, 0);
      
      if (nextRun <= now) {
        nextRun.setDate(nextRun.getDate() + 1);
      }
      
      return nextRun.getTime() - now.getTime();
    };

    const scheduleNext = () => {
      const delay = calculateNextRun();
      const nextRun = new Date(Date.now() + delay);
      
      console.log(`[${taskName}] Próxima ejecución: ${nextRun.toLocaleString()}`);
      
      const timeoutId = setTimeout(async () => {
        await this.executeTask(taskName, taskFunction);
        scheduleNext(); // Re-programar para el siguiente día
      }, delay);

      this.tasks.set(taskName, {
        type: 'daily',
        timeoutId,
        nextRun,
        taskFunction,
        options
      });
    };

    scheduleNext();
    console.log(`✓ Tarea diaria "${taskName}" programada para las ${hour}:${minute.toString().padStart(2, '0')}`);
  }

  /**
   * Programa una tarea para ejecutarse en intervalos regulares
   * @param {string} taskName - Nombre de la tarea
   * @param {Function} taskFunction - Función a ejecutar
   * @param {number} intervalMs - Intervalo en milisegundos
   */
  scheduleIntervalTask(taskName, taskFunction, intervalMs) {
    const intervalId = setInterval(async () => {
      await this.executeTask(taskName, taskFunction);
    }, intervalMs);

    this.tasks.set(taskName, {
      type: 'interval',
      intervalId,
      taskFunction,
      intervalMs
    });

    console.log(`✓ Tarea de intervalo "${taskName}" programada cada ${intervalMs}ms`);
  }

  /**
   * Ejecuta una tarea inmediatamente (sin afectar su programación)
   * @param {string} taskName - Nombre de la tarea
   */
  async runTaskNow(taskName) {
    const task = this.tasks.get(taskName);
    if (!task) {
      throw new Error(`Tarea "${taskName}" no encontrada`);
    }

    console.log(`[${taskName}] Ejecución manual iniciada`);
    await this.executeTask(taskName, task.taskFunction);
  }

  /**
   * Ejecuta una tarea con manejo de errores
   * @private
   */
  async executeTask(taskName, taskFunction) {
    if (this.isRunning) {
      console.log(`[${taskName}] Ya hay una ejecución en proceso, omitiendo...`);
      return;
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log(`\n========================================`);
      console.log(`[${taskName}] INICIANDO`);
      console.log(`Hora: ${new Date().toLocaleString()}`);
      console.log(`========================================\n`);

      const result = await taskFunction();

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      console.log(`\n========================================`);
      console.log(`[${taskName}] COMPLETADA`);
      console.log(`Duración: ${duration}s`);
      console.log(`========================================\n`);

      return result;
    } catch (error) {
      console.error(`\n❌ [${taskName}] ERROR:`, error.message);
      console.error('Stack:', error.stack);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Detiene una tarea programada
   * @param {string} taskName
   */
  stopTask(taskName) {
    const task = this.tasks.get(taskName);
    if (!task) {
      console.warn(`Tarea "${taskName}" no encontrada`);
      return;
    }

    if (task.type === 'daily') {
      clearTimeout(task.timeoutId);
    } else if (task.type === 'interval') {
      clearInterval(task.intervalId);
    }

    this.tasks.delete(taskName);
    console.log(`✓ Tarea "${taskName}" detenida`);
  }

  /**
   * Detiene todas las tareas
   */
  stopAll() {
    for (const [taskName] of this.tasks) {
      this.stopTask(taskName);
    }
    console.log('✓ Todas las tareas detenidas');
  }

  /**
   * Lista todas las tareas programadas
   */
  listTasks() {
    const taskList = [];
    for (const [name, task] of this.tasks) {
      taskList.push({
        name,
        type: task.type,
        nextRun: task.nextRun || 'N/A',
        interval: task.intervalMs || 'N/A'
      });
    }
    return taskList;
  }

  /**
   * Obtiene el estado de una tarea
   */
  getTaskStatus(taskName) {
    const task = this.tasks.get(taskName);
    if (!task) {
      return null;
    }

    return {
      name: taskName,
      type: task.type,
      nextRun: task.nextRun || null,
      interval: task.intervalMs || null,
      isRunning: this.isRunning
    };
  }
}

module.exports = SchedulerService;
