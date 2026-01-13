/**
 * Ejemplo de uso completo del developer-holos-toolkit
 * Demuestra cómo usar correctamente todos los servicios
 */

require('dotenv').config();
const { 
  OpenAIService, 
  KommoAuthService, 
  ThreadManager, 
  SchedulerService 
} = require('developer-holos-toolkit');

// ===========================================
// 1. KOMMO AUTH SERVICE (kommo.com)
// ===========================================

async function ejemploKommo() {
  console.log('\n=== EJEMPLO KOMMO ===\n');

  // Inicializar servicio
  const kommo = new KommoAuthService({
    domain: process.env.KOMMO_SUBDOMAIN,
    clientId: process.env.KOMMO_CLIENT_ID,
    clientSecret: process.env.KOMMO_CLIENT_SECRET,
    redirectUri: process.env.KOMMO_REDIRECT_URI
  });

  // Verificar y autenticar automáticamente
  await kommo.authenticate();

  // Obtener token (refresca automáticamente si es necesario)
  const token = await kommo.getToken();
  console.log('✓ Token obtenido:', token.substring(0, 20) + '...');

  // Hacer peticiones a la API de kommo.com usando request()
  try {
    // GET: Obtener información de la cuenta
    const account = await kommo.request('GET', '/account');
    console.log('✓ Cuenta:', account.name);

    // GET: Obtener un lead
    const lead = await kommo.request('GET', '/leads/123456');
    console.log('✓ Lead:', lead.name);

    // POST: Agregar nota a un lead
    const noteData = [{
      note_type: 'common',
      params: { text: 'Nota de prueba' }
    }];
    await kommo.request('POST', '/leads/123456/notes', noteData);
    console.log('✓ Nota agregada');

    // Actualizar campos personalizados de un lead
    await kommo.updateLeadFields(
      123456,  // lead_id
      {
        1385361: 'Respuesta de IA',
        1385365: 'thread_abc123'
      },
      { status_id: 96182604 }  // opciones adicionales
    );
    console.log('✓ Campos actualizados');

  } catch (error) {
    console.error('Error:', error.message);
  }
}

// ===========================================
// 2. OPENAI SERVICE
// ===========================================

async function ejemploOpenAI() {
  console.log('\n=== EJEMPLO OPENAI ===\n');

  // Inicializar servicio
  const ai = new OpenAIService({
    apiKey: process.env.OPENAI_API_KEY,
    assistantId: process.env.ASSISTANT_ID
  });

  // Registrar tool handlers
  ai.registerToolHandler('buscar_propiedad', async (args, context) => {
    console.log('Tool call: buscar_propiedad', args);
    console.log('Context:', context);
    
    return {
      propiedades: [
        { id: 1, direccion: 'Calle 123', precio: 100000 },
        { id: 2, direccion: 'Avenida 456', precio: 150000 }
      ]
    };
  });

  ai.registerToolHandler('actualizar_kommo', async (args, context) => {
    console.log('Tool call: actualizar_kommo', args);
    
    // Usar KommoAuthService dentro del handler
    const kommo = new KommoAuthService({
      domain: process.env.KOMMO_SUBDOMAIN,
      clientId: process.env.KOMMO_CLIENT_ID,
      clientSecret: process.env.KOMMO_CLIENT_SECRET,
      redirectUri: process.env.KOMMO_REDIRECT_URI
    });

    await kommo.updateLeadFields(
      context.lead_id,
      { 1385361: args.respuesta }
    );

    return { success: true };
  });

  // Crear thread
  const threadId = await ai.createThread();
  console.log('✓ Thread creado:', threadId);

  // Procesar mensaje con contexto
  const response = await ai.process(
    '¿Qué propiedades disponibles hay?',
    threadId,
    null,  // instructions adicionales
    { lead_id: 123456, user_name: 'Juan' }  // contexto para tool handlers
  );

  console.log('✓ Respuesta:', response);
}

// ===========================================
// 3. THREAD MANAGER (con Sequelize)
// ===========================================

async function ejemploThreadManager() {
  console.log('\n=== EJEMPLO THREAD MANAGER ===\n');

  // Configurar Sequelize
  const { Sequelize } = require('sequelize');
  const sequelize = new Sequelize({
    host: process.env.DB_HOST,
    dialect: 'mysql',
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false
  });

  // Inicializar ThreadManager
  const threadManager = new ThreadManager(sequelize);

  // Obtener o crear thread para un usuario
  let threadId = await threadManager.getThread('user123');
  
  if (!threadId) {
    // Si no existe, crear uno nuevo
    const ai = new OpenAIService({
      apiKey: process.env.OPENAI_API_KEY,
      assistantId: process.env.ASSISTANT_ID
    });
    
    threadId = await ai.createThread();
    await threadManager.saveThread('user123', threadId);
    console.log('✓ Nuevo thread creado y guardado');
  } else {
    console.log('✓ Thread recuperado:', threadId);
  }

  // Limpiar cache si es necesario
  await threadManager.clearCache('user123');
}

// ===========================================
// 4. SCHEDULER SERVICE
// ===========================================

function ejemploScheduler() {
  console.log('\n=== EJEMPLO SCHEDULER ===\n');

  // Tarea diaria a las 2 AM
  const dailyScheduler = new SchedulerService({
    scheduleType: 'daily',
    time: '02:00'
  });

  dailyScheduler.schedule(async () => {
    console.log('Ejecutando tarea diaria...');
    
    // Tu lógica aquí, por ejemplo:
    // - Actualizar vector store
    // - Limpiar logs antiguos
    // - Generar reportes
  });

  console.log('✓ Tarea diaria programada para las 2 AM');

  // Tarea cada 6 horas
  const intervalScheduler = new SchedulerService({
    scheduleType: 'interval',
    hours: 6
  });

  intervalScheduler.schedule(async () => {
    console.log('Ejecutando tarea cada 6 horas...');
    
    // Tu lógica aquí, por ejemplo:
    // - Sincronizar con APIs externas
    // - Actualizar cache
    // - Verificar estado de servicios
  });

  console.log('✓ Tarea programada cada 6 horas');

  // Detener tareas
  // dailyScheduler.stop();
  // intervalScheduler.stop();
}

// ===========================================
// EJECUTAR EJEMPLOS
// ===========================================

async function main() {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║  EJEMPLOS DE USO - developer-holos-toolkit║');
  console.log('╚═══════════════════════════════════════════╝');

  try {
    // Descomentar el ejemplo que quieras probar:
    
    // await ejemploKommo();
    // await ejemploOpenAI();
    // await ejemploThreadManager();
    // ejemploScheduler();

    console.log('\n✓ Ejemplos completados\n');
    
  } catch (error) {
    console.error('\n✗ Error:', error.message);
    console.error(error);
  }
}

// Ejecutar si se llama directamente
if (require.main === module) {
  main().then(() => {
    console.log('Proceso terminado');
    process.exit(0);
  }).catch(error => {
    console.error('Error fatal:', error);
    process.exit(1);
  });
}

module.exports = {
  ejemploKommo,
  ejemploOpenAI,
  ejemploThreadManager,
  ejemploScheduler
};
