/**
 * Ejemplo completo de uso del toolkit developer-holos-toolkit
 * Este archivo muestra cómo usar todos los componentes principales
 */

require('dotenv').config();
const { 
  OpenAIService, 
  KommoAuthService, 
  ThreadManager, 
  SchedulerService 
} = require('../index');

// Simulación de modelo de base de datos (reemplazar con tu modelo real)
const Token = null; // require('./models/Token');

// ============================================
// 1. CONFIGURAR SERVICIOS
// ============================================

const aiService = new OpenAIService({
  apiKey: process.env.OPENAI_API_KEY,
  assistantId: process.env.ASSISTANT_ID
});

const kommoService = new KommoAuthService({
  domain: process.env.SUBDOMINIO,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.CLIENT_REDIRECT_URI,
  tokenModel: Token
});

const threadManager = new ThreadManager();
const scheduler = new SchedulerService();

// ============================================
// 2. REGISTRAR TOOL HANDLERS
// ============================================

// Handler para obtener datos desde una API externa
aiService.registerToolHandler('obtener_datos_externos', async (args, context) => {
  console.log('🔍 Obteniendo datos con parámetros:', args);
  
  // Aquí va tu lógica de consulta a APIs externas
  const datos = [
    { id: 1, nombre: 'Ejemplo 1', valor: 100 },
    { id: 2, nombre: 'Ejemplo 2', valor: 200 }
  ];
  
  return { datos, total: datos.length };
});

// Handler para actualizar lead en Kommo
aiService.registerToolHandler('actualizar_lead', async (args, context) => {
  console.log('📝 Actualizando lead:', context.lead_id);
  
  try {
    await kommoService.authenticate();
    const result = await kommoService.request(
      'PATCH', 
      `/leads/${context.lead_id}`,
      args
    );
    return { success: true, data: result };
  } catch (error) {
    console.error('Error actualizando lead:', error);
    return { success: false, error: error.message };
  }
});

// ============================================
// 3. FUNCIÓN PRINCIPAL DE CHATBOT
// ============================================

async function processChatMessage(leadId, message) {
  try {
    console.log(`\n💬 Procesando mensaje de Lead ${leadId}`);
    console.log(`Mensaje: "${message}"\n`);
    
    // Obtener o crear thread para este lead
    const threadId = await threadManager.getOrCreate(`lead_${leadId}`);
    console.log(`Thread ID: ${threadId}`);
    
    // Procesar mensaje con el asistente
    const response = await aiService.process(
      message,
      threadId,
      null,
      { lead_id: leadId }
    );
    
    console.log(`\n🤖 Respuesta del asistente:`);
    console.log(response);
    
    return response;
  } catch (error) {
    console.error('Error procesando mensaje:', error);
    throw error;
  }
}

// ============================================
// 4. CONFIGURAR TAREAS PROGRAMADAS
// ============================================

// Tarea diaria a las 2:00 AM - Sincronizar datos
scheduler.scheduleDailyTask(
  'sincronizar-datos',
  async () => {
    console.log('📦 Sincronizando datos...');
    
    // Aquí va tu lógica de sincronización
    // Por ejemplo: descargar datos, procesar, actualizar base de datos
    
    return { status: 'success', items: 150 };
  },
  { hour: 2, minute: 0 }
);

// Tarea cada 30 minutos - Verificar tokens de Kommo
scheduler.scheduleIntervalTask(
  'verificar-tokens',
  async () => {
    console.log('🔐 Verificando tokens de Kommo...');
    
    try {
      await kommoService.authenticate();
      console.log('✓ Tokens válidos');
    } catch (error) {
      console.error('✗ Error verificando tokens:', error);
    }
  },
  30 * 60 * 1000 // 30 minutos
);

// ============================================
// 5. EJEMPLO DE ENDPOINT EXPRESS
// ============================================

function setupExpressRoutes(app) {
  // Endpoint para recibir mensajes de webhook
  app.post('/webhook/kommo/message', async (req, res) => {
    try {
      const { lead_id, message } = req.body;
      
      if (!lead_id || !message) {
        return res.status(400).json({ error: 'Faltan parámetros' });
      }
      
      const response = await processChatMessage(lead_id, message);
      
      res.json({ 
        success: true, 
        response,
        lead_id 
      });
    } catch (error) {
      console.error('Error en webhook:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });
  
  // Endpoint para ejecutar tarea manualmente
  app.post('/admin/run-task/:taskName', async (req, res) => {
    try {
      const { taskName } = req.params;
      const result = await scheduler.runTaskNow(taskName);
      
      res.json({ 
        success: true, 
        task: taskName,
        result 
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });
  
  // Endpoint para listar tareas programadas
  app.get('/admin/tasks', (req, res) => {
    const tasks = scheduler.listTasks();
    res.json({ tasks });
  });
  
  // Endpoint para verificar autenticación Kommo
  app.get('/admin/kommo/verify', async (req, res) => {
    try {
      const isValid = await kommoService.verifyToken();
      res.json({ valid: isValid });
    } catch (error) {
      res.status(500).json({ 
        valid: false, 
        error: error.message 
      });
    }
  });
}

// ============================================
// 6. EJEMPLO DE USO EN CONSOLA
// ============================================

async function ejemploConsola() {
  console.log('\n========================================')
  console.log('EJEMPLO DE USO - developer-holos-toolkit');
  console.log('========================================\n');
  
  // Autenticar con Kommo
  console.log('1. Autenticando con Kommo...');
  await kommoService.authenticate();
  console.log('✓ Autenticado\n');
  
  // Procesar mensaje de prueba
  console.log('2. Procesando mensaje de prueba...');
  const response = await processChatMessage(
    12345, 
    'Hola, necesito información'
  );
  
  console.log('\n3. Listando tareas programadas...');
  const tasks = scheduler.listTasks();
  console.log('Tareas:', tasks);
  
  console.log('\n========================================');
  console.log('EJEMPLO COMPLETADO');
  console.log('========================================\n');
}

// ============================================
// EXPORTACIONES
// ============================================

module.exports = {
  aiService,
  kommoService,
  threadManager,
  scheduler,
  processChatMessage,
  setupExpressRoutes,
  ejemploConsola
};

// Ejecutar ejemplo si se corre directamente
if (require.main === module) {
  ejemploConsola().catch(console.error);
}
