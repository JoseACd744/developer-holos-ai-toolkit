# Guía de Migración - @open-home/ai-toolkit

Esta guía te ayudará a migrar un proyecto antiguo al framework `@open-home/ai-toolkit`.

## 📋 Checklist de Migración

- [ ] Instalar el framework
- [ ] Migrar configuración de entorno
- [ ] Reemplazar OpenAIService
- [ ] Reemplazar autenticación de Kommo
- [ ] Migrar rutas y controladores
- [ ] Actualizar tareas programadas
- [ ] Probar funcionalidad
- [ ] Eliminar código antiguo

## 1️⃣ Instalación

```bash
cd tu-proyecto-antiguo
npm install @open-home/ai-toolkit
```

## 2️⃣ Migración de Variables de Entorno

Tu archivo `.env` debe tener estas variables:

```env
# OpenAI
OPENAI_API_KEY=sk-...
ASSISTANT_ID=asst_...

# Kommo
SUBDOMINIO=tu-subdominio
CLIENT_ID=...
CLIENT_SECRET=...
CLIENT_REDIRECT_URI=...
```

## 3️⃣ Migración de OpenAIService

### Antes:

```javascript
// src/services/openaiService.js
const OpenAI = require('openai');

class OpenAIService {
  constructor() {
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  
  async main(msg, threadId, leadId) {
    await this.waitForActiveRunsToComplete(threadId);
    await this.createdMessage(threadId, msg);
    const response = await this.getMessageStream(assistantId, threadId, leadId);
    return response;
  }
  
  // ... más métodos
}

module.exports = OpenAIService;
```

### Después:

```javascript
// src/services/openaiService.js (o eliminar y usar directo)
const { OpenAIService } = require('@open-home/ai-toolkit');

// Configurar una vez
const aiService = new OpenAIService({
  apiKey: process.env.OPENAI_API_KEY,
  assistantId: process.env.ASSISTANT_ID
});

// Registrar tool handlers
aiService.registerToolHandler('tu_tool', async (args, context) => {
  // Tu lógica
  return { resultado: '...' };
});

module.exports = aiService;
```

## 4️⃣ Migración de Autenticación Kommo

### Antes:

```javascript
// src/services/refreshTokenKommo.js
const { authenticate, readTokenFromDB } = require('./refreshTokenKommo');

// En tu código
await authenticate();
const tokenData = await readTokenFromDB(domain);
```

### Después:

```javascript
const { KommoAuthService } = require('@open-home/ai-toolkit');
const Token = require('./models/Token'); // Tu modelo Sequelize

const kommoAuth = new KommoAuthService({
  domain: process.env.SUBDOMINIO,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.CLIENT_REDIRECT_URI,
  tokenModel: Token // Opcional
});

// Usar
await kommoAuth.authenticate();
const token = await kommoAuth.getToken();

// Hacer peticiones
const account = await kommoAuth.request('GET', '/account');
```

## 5️⃣ Migración de Controladores

### Antes:

```javascript
// src/controllers/openaiController.js
const OpenAIService = require('../services/openaiService');
const { authenticate } = require('../services/refreshTokenKommo');

async function handleMessage(req, res) {
  const { mensaje, lead_id } = req.body;
  
  await authenticate();
  
  const service = new OpenAIService();
  let threadId = getThreadId(lead_id); // Tu lógica
  
  const response = await service.main(mensaje, threadId, lead_id);
  
  res.json({ response });
}
```

### Después:

```javascript
// src/controllers/openaiController.js
const { 
  OpenAIService, 
  KommoAuthService, 
  ThreadManager 
} = require('@open-home/ai-toolkit');
const Token = require('../models/Token');

// Inicializar servicios una vez
const aiService = new OpenAIService();
const kommoAuth = new KommoAuthService({ tokenModel: Token });
const threads = new ThreadManager();

async function handleMessage(req, res) {
  const { mensaje, lead_id } = req.body;
  
  await kommoAuth.authenticate();
  
  const threadId = await threads.getOrCreate(`lead_${lead_id}`);
  const response = await aiService.process(mensaje, threadId, null, { lead_id });
  
  res.json({ response });
}
```

## 6️⃣ Migración de Tareas Programadas

### Antes:

```javascript
// src/services/scheduledTaskService.js
class ScheduledTaskService {
  constructor() {
    this.intervalId = null;
  }
  
  start() {
    const delay = this.calculateTimeUntilNextRun();
    setTimeout(() => {
      this.runUpdate();
      this.start(); // Re-programar
    }, delay);
  }
  
  async runUpdate() {
    // Tu lógica
  }
}
```

### Después:

```javascript
const { SchedulerService } = require('@open-home/ai-toolkit');

const scheduler = new SchedulerService();

// Tarea diaria
scheduler.scheduleDailyTask(
  'actualizar-datos',
  async () => {
    // Tu lógica de actualización
    console.log('Actualizando...');
  },
  { hour: 2, minute: 0 }
);

// Tarea por intervalo
scheduler.scheduleIntervalTask(
  'verificar-tokens',
  async () => {
    await kommoAuth.authenticate();
  },
  30 * 60 * 1000 // Cada 30 minutos
);
```

## 7️⃣ Migración de Utilidades OpenAI

### Antes:

```javascript
// src/utils/index.js
const { createdThread, deletedThread, createdMessage } = require('../utils');

const threadId = await createdThread();
await createdMessage(threadId, 'Hola');
```

### Después:

```javascript
const { Utils } = require('@open-home/ai-toolkit');

const threadId = await Utils.createdThread();
await Utils.createdMessage(threadId, 'Hola');

// O usar ThreadManager para funcionalidad completa
const { ThreadManager } = require('@open-home/ai-toolkit');
const manager = new ThreadManager();
const threadId = await manager.create();
```

## 8️⃣ Estructura de Archivos Después de Migración

```
tu-proyecto/
├── src/
│   ├── controllers/
│   │   └── openaiController.js    # Usa el framework
│   ├── routes/
│   │   └── openaiRoutes.js
│   ├── models/
│   │   └── Token.js               # Modelo de BD (mantener)
│   ├── services/                  # ELIMINAR después de migrar
│   │   ├── openaiService.js       # ❌ Reemplazado por framework
│   │   └── refreshTokenKommo.js   # ❌ Reemplazado por framework
│   ├── utils/                     # ELIMINAR o mantener solo custom
│   │   └── index.js               # ❌ Reemplazado por framework
│   ├── app.js
│   └── server.js
├── .env
├── package.json
└── README.md
```

## 9️⃣ Testing

Después de migrar, prueba:

1. **Autenticación Kommo**
```bash
curl http://localhost:3000/admin/kommo/verify
```

2. **Procesamiento de mensajes**
```bash
curl -X POST http://localhost:3000/webhook/message \
  -H "Content-Type: application/json" \
  -d '{"lead_id": 12345, "message": "Hola"}'
```

3. **Tareas programadas**
```bash
curl http://localhost:3000/admin/tasks
```

## 🔟 Limpieza Final

Una vez que todo funcione correctamente:

```bash
# Eliminar archivos antiguos
rm -rf src/services/openaiService.js
rm -rf src/services/refreshTokenKommo.js
rm -rf src/services/scheduledTaskService.js
rm -rf src/utils/index.js  # Si no tiene código custom

# Actualizar package.json
npm uninstall <dependencias-no-necesarias>
```

## ⚠️ Troubleshooting

### Error: "OpenAI API Key es requerida"
Verifica que `OPENAI_API_KEY` esté en tu `.env`

### Error: "No hay handler registrado para tool"
Registra los handlers después de crear el servicio:
```javascript
aiService.registerToolHandler('nombre_tool', handler);
```

### Error con tokens de Kommo
Verifica que todas las variables de Kommo estén en `.env`:
- SUBDOMINIO
- CLIENT_ID
- CLIENT_SECRET
- CLIENT_REDIRECT_URI

## 📞 Soporte

Si encuentras problemas durante la migración, revisa:
1. La documentación completa en `README.md`
2. El ejemplo de uso en `examples/usage-example.js`
3. Los archivos fuente en `core/` para entender el funcionamiento

## ✅ Ventajas de la Migración

- ✅ Código más limpio y mantenible
- ✅ Reutilización entre proyectos
- ✅ Actualizaciones centralizadas
- ✅ Mejor manejo de errores
- ✅ Documentación completa
- ✅ CLI tools incluidas
