# 🚀 Proyecto de Ejemplo - Developer Holos Toolkit

Este es un proyecto de ejemplo que demuestra cómo usar **developer-holos-toolkit** en una aplicación Express con arquitectura MVC (Model-View-Controller).

## 📋 Características

- ✅ **OpenAI Assistants** - Integración completa con OpenAI usando el toolkit
- ✅ **Kommo CRM** - Integración con kommo.com (no amocrm)
- ✅ **Autenticación automática** - Refresh automático de tokens de Kommo
- ✅ **API requests simplificadas** - Usa `kommoAuth.request()` del toolkit
- ✅ **Tareas Programadas** - Sistema de tareas automatizadas
- ✅ **Arquitectura MVC** - Controladores, servicios y rutas organizados
- ✅ **API RESTful** - Endpoints listos para usar

## 🛠️ Estructura del Proyecto

```
example-project/
├── src/
│   ├── controllers/          # Controladores (manejan requests HTTP)
│   │   ├── openaiController.js
│   │   └── kommoController.js
│   ├── services/             # Servicios (lógica de negocio)
│   │   ├── openaiService.js
│   │   ├── kommoService.js
│   │   └── scheduledTaskService.js
│   ├── routes/               # Rutas de la API
│   │   ├── openaiRoutes.js
│   │   └── kommoRoutes.js
│   ├── app.js                # Configuración de Express
│   └── server.js             # Punto de entrada del servidor
├── .env.example              # Ejemplo de variables de entorno
├── .gitignore
├── package.json
└── README.md
```

## 📦 Instalación

1. **Clonar o copiar el proyecto**

2. **Instalar dependencias**
   ```bash
   cd example-project
   npm install
   ```

3. **Configurar variables de entorno**
   ```bash
   cp .env.example .env
   ```
   
   Edita el archivo `.env` con tus credenciales:
   ```env
   PORT=3000
   OPENAI_API_KEY=tu_api_key_aqui
   ASSISTANT_ID=tu_assistant_id_aqui
   KOMMO_CLIENT_ID=tu_client_id
   KOMMO_CLIENT_SECRET=tu_client_secret
   # ... otras variables
   ```

4. **Iniciar el servidor**
   ```bash
   npm start
   ```
   
   O en modo desarrollo con auto-reload:
   ```bash
   npm run dev
   ```

## 🌐 API Endpoints

### OpenAI Endpoints

#### POST `/api/openai/message`
Procesa un mensaje usando OpenAI Assistant

**Body:**
```json
{
  "msj_client": "Hola, necesito ayuda",
  "thread_id": "thread_xxxxx",  // opcional
  "lead_id": "12345"             // opcional
}
```

**Response:**
```json
{
  "message": "Respuesta del asistente",
  "threadId": "thread_xxxxx"
}
```

#### POST `/api/openai/thread`
Crea un nuevo thread de conversación

**Response:**
```json
{
  "success": true,
  "threadId": "thread_xxxxx"
}
```

#### GET `/api/openai/thread/:thread_id/messages`
Obtiene todos los mensajes de un thread

**Response:**
```json
{
  "success": true,
  "messages": [...]
}
```

### Kommo Endpoints

#### GET `/api/kommo/lead/:lead_id`
Obtiene información de un lead

**Response:**
```json
{
  "success": true,
  "lead": { ... }
}
```

#### POST `/api/kommo/lead/:lead_id/note`
Agrega una nota a un lead

**Body:**
```json
{
  "note": "Texto de la nota"
}
```

#### PUT `/api/kommo/lead/:lead_id/fields`
Actualiza campos personalizados de un lead

**Body:**
```json
{
  "fields": {
    "1385361": "Valor del campo 1",
    "1385365": "Valor del campo 2"
  },
  "options": {
    "status_id": 96182604
  }
}
```

#### GET `/api/kommo/account`
Obtiene información de la cuenta de Kommo

**Response:**
```json
{
  "success": true,
  "account": { ... }
}
```

#### GET `/api/kommo/token/verify`
Verifica si el token de Kommo es válido

#### POST `/api/kommo/token/refresh`
Refresca el token de Kommo manualmente

## 🔧 Personalización

### Agregar Tool Handlers Personalizados

Edita `src/services/openaiService.js` y agrega tus handlers en el método `registerToolHandlers()`:

```javascript
registerToolHandlers() {
  // Tu handler personalizado
  this.openAIService.registerToolHandler('mi_funcion', async (args, context) => {
    // Tu lógica aquí
    return { resultado: 'datos' };
  });
}
```

### Agregar Nuevas Rutas

1. Crea un nuevo controlador en `src/controllers/`
2. Crea un archivo de rutas en `src/routes/`
3. Registra las rutas en `src/app.js`

Ejemplo:

```javascript
// src/controllers/miController.js
class MiController {
  async miMetodo(req, res) {
    res.json({ mensaje: 'Hola' });
  }
}

// src/routes/miRoutes.js
const express = require('express');
const MiController = require('../controllers/miController');
const router = express.Router();
const controller = new MiController();

router.get('/test', controller.miMetodo.bind(controller));
module.exports = router;

// src/app.js
const miRoutes = require('./routes/miRoutes');
app.use('/api/mi-ruta', miRoutes);
```

### Configurar Tareas Programadas

Edita `src/services/scheduledTaskService.js` para agregar tus tareas:

```javascript
// Tarea diaria
const dailyTask = new SchedulerService({
  scheduleType: 'daily',
  time: '02:00'  // 2 AM
});

dailyTask.schedule(async () => {
  // Tu lógica aquí
});

// Tarea por intervalo
const intervalTask = new SchedulerService({
  scheduleType: 'interval',
  hours: 6  // Cada 6 horas
});

intervalTask.schedule(async () => {
  // Tu lógica aquí
});
```

## 🧪 Pruebas

### Probar con cURL

```bash
# Crear un thread
curl -X POST http://localhost:3000/api/openai/thread

# Enviar un mensaje
curl -X POST http://localhost:3000/api/openai/message \
  -H "Content-Type: application/json" \
  -d '{"msj_client": "Hola, ¿cómo estás?"}'

# Verificar token de Kommo
curl http://localhost:3000/api/kommo/token/verify
```

### Probar con Postman

Importa los endpoints a Postman:
- Base URL: `http://localhost:3000`
- Agrega los endpoints descritos arriba

## 📚 Documentación del Toolkit

Para más información sobre las funcionalidades del toolkit, consulta:
- [developer-holos-toolkit en npm](https://www.npmjs.com/package/developer-holos-toolkit)
- Código fuente del toolkit en el directorio raíz

## 🔑 Servicios Principales

### OpenAIService
Wrapper del toolkit que facilita:
- Procesamiento de mensajes con streaming
- Gestión de threads
- Tool handlers personalizados
- Contexto para cada conversación

### KommoService
Gestiona la integración con Kommo CRM usando **kommo.com**:
- Usa `KommoAuthService` del toolkit
- Método `request()` para peticiones autenticadas a la API
- Método `updateLeadFields()` para actualizar campos personalizados
- Autenticación automática con refresh token
- Todas las URLs apuntan a `kommo.com` (no amocrm)
- Manejo automático de tokens expirados
- Operaciones sobre leads, notas y campos personalizados

### ScheduledTaskService
Sistema de tareas programadas:
- Tareas diarias a hora específica
- Tareas por intervalos (horas/minutos)
- Manejo automático de errores

## 🐛 Troubleshooting

### Error: "Cannot find module 'developer-holos-toolkit'"
Asegúrate de ejecutar `npm install` en el directorio del proyecto.

### Error de autenticación con OpenAI
Verifica que `OPENAI_API_KEY` y `ASSISTANT_ID` estén correctamente configurados en `.env`.

### Error de autenticación con Kommo
1. Verifica las credenciales en `.env`
2. Ejecuta `POST /api/kommo/token/refresh` para actualizar el token manualmente

### El servidor no inicia
1. Verifica que el puerto 3000 esté disponible
2. Revisa los logs de consola para ver el error específico
3. Asegúrate de que todas las dependencias estén instaladas

## 📝 Notas

- Este proyecto usa la versión local del toolkit (`file:..`) para desarrollo
- En producción, usa la versión publicada en npm: `"developer-holos-toolkit": "^1.1.0"`
- El servidor maneja automáticamente el refresh del token de Kommo cada 22 horas
- Las tareas programadas se inician automáticamente con el servidor

## 🤝 Contribuir

Este es un proyecto de ejemplo. Siéntete libre de:
- Modificarlo según tus necesidades
- Agregar nuevas funcionalidades
- Mejorar la estructura
- Compartir tus mejoras

## 📄 Licencia

MIT

## ✨ Créditos

Desarrollado con [developer-holos-toolkit](https://github.com/Developer-Holos/developer-holos-toolkit)
