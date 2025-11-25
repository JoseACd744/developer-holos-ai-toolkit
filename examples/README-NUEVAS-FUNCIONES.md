# Nuevas Funciones Genéricas de Kommo v1.1.0

## 🎉 ¿Qué hay de nuevo?

La versión 1.1.0 agrega funciones genéricas para trabajar con webhooks y campos personalizados de Kommo, eliminando código repetitivo en todos tus proyectos.

## 📦 Actualizar el toolkit

```bash
npm update developer-holos-toolkit
```

## 🔧 Nuevas Funciones

### 1. `updateLeadFields(leadId, fieldsConfig, options)`

Actualiza campos personalizados de un lead de forma genérica.

**ANTES:**
```javascript
await kommoAuth.authenticate();
await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
  custom_fields_values: [
    { field_id: 1385361, values: [{ value: 'Respuesta IA' }] },
    { field_id: 1385365, values: [{ value: 'thread_123' }] }
  ]
});
```

**DESPUÉS:**
```javascript
await kommoAuth.updateLeadFields(lead_id, {
  1385361: 'Respuesta IA',
  1385365: 'thread_123'
});
```

**Con opciones adicionales:**
```javascript
await kommoAuth.updateLeadFields(lead_id, {
  1385361: 'Respuesta IA',
  1385365: 'thread_123'
}, {
  status_id: 96182604,
  responsible_user_id: 9522447
});
```

---

### 2. `getLeadFields(leadId, fieldIds)`

Obtiene campos personalizados de un lead.

**ANTES:**
```javascript
await kommoAuth.authenticate();
const leadData = await kommoAuth.request('GET', `/leads/${lead_id}`);

const msj_client_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385359);
const msj_client_value = msj_client_field?.values?.[0]?.value ?? "";

const thread_id_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385365);
const thread_id_value = thread_id_field?.values?.[0]?.value || null;
```

**DESPUÉS:**
```javascript
const fields = await kommoAuth.getLeadFields(lead_id, [1385359, 1385365]);
// { 1385359: 'Mensaje del cliente', 1385365: 'thread_abc123' }

const msj_client_value = fields[1385359] || "";
const thread_id_value = fields[1385365] || null;
```

---

### 3. `launchSalesbot(leadId, botId)`

Ejecuta un salesbot en un lead.

**ANTES:**
```javascript
const token = await kommoAuth.getToken();

const response = await fetch(`https://${process.env.SUBDOMINIO}.kommo.com/api/v2/salesbot/run`, {
  method: 'POST',
  headers: {
    'Accept': 'application/json',
    'Authorization': 'Bearer ' + token.access_token,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify([{ 
    bot_id: 62799, 
    entity_type: 2, 
    entity_id: lead_id 
  }])
});
```

**DESPUÉS:**
```javascript
await kommoAuth.launchSalesbot(lead_id, 62799);
```

---

### 4. `processWebhook(webhookBody, fieldMapping)`

Procesa webhooks de Kommo extrayendo campos configurables.

**ANTES:**
```javascript
const formData = request.body;
const idLead = formData.leads.add[0].id;

await kommoAuth.authenticate();
const leadData = await kommoAuth.request('GET', `/leads/${idLead}`);

const msj_client_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385359);
const msj_client_value = msj_client_field?.values?.[0]?.value ?? "";

const thread_id_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385365);
const thread_id_value = thread_id_field?.values?.[0]?.value || null;
```

**DESPUÉS:**
```javascript
const webhookData = await kommoAuth.processWebhook(request.body, {
  message: 1385359,
  threadId: 1385365,
  status: 1385363
});

// { leadId: 12345, message: '...', threadId: '...', status: '...' }
const { leadId, message, threadId } = webhookData;
```

---

## 💡 Ejemplo Completo: Webhook de Kommo

**ANTES (código repetitivo):**
```javascript
app.post('/webhook/kommo', async (req, res) => {
  try {
    const formData = req.body;
    const idLead = formData.leads.add[0].id;
    
    await kommoAuth.authenticate();
    const leadData = await kommoAuth.request('GET', `/leads/${idLead}`);
    
    const msj_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385359);
    const message = msj_field?.values?.[0]?.value ?? "";
    
    const thread_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385365);
    let threadId = thread_field?.values?.[0]?.value || null;
    
    if (!threadId) {
      threadId = await aiService.createThread();
    }
    
    const response = await aiService.process(message, threadId, null, { lead_id: idLead });
    
    await kommoAuth.authenticate();
    await kommoAuth.request('PATCH', `/leads/${idLead}`, {
      custom_fields_values: [
        { field_id: 1385361, values: [{ value: response }] },
        { field_id: 1385365, values: [{ value: threadId }] }
      ]
    });
    
    await kommoAuth.launchSalesbot(idLead, 62799);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

**DESPUÉS (código limpio y reutilizable):**
```javascript
app.post('/webhook/kommo', async (req, res) => {
  try {
    // 1. Procesar webhook
    const { leadId, message, threadId: existingThread } = await kommoAuth.processWebhook(req.body, {
      message: 1385359,
      threadId: 1385365
    });
    
    // 2. Crear thread si no existe
    const threadId = existingThread || await aiService.createThread();
    
    // 3. Procesar mensaje con IA
    const response = await aiService.process(message, threadId, null, { lead_id: leadId });
    
    // 4. Actualizar lead con respuesta
    await kommoAuth.updateLeadFields(leadId, {
      1385361: response,      // Respuesta de IA
      1385365: threadId       // Thread ID
    });
    
    // 5. Ejecutar bot
    await kommoAuth.launchSalesbot(leadId, 62799);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

---

## 📊 Comparación de Código

| Aspecto | ANTES | DESPUÉS | Reducción |
|---------|-------|---------|-----------|
| Líneas de código | ~40 líneas | ~15 líneas | **62% menos** |
| Autenticación manual | 2 veces | 0 veces | Automática |
| Búsqueda de campos | Manual con `find()` | Mapeo directo | Más legible |
| Construcción de payloads | Manual | Automática | Sin errores |

---

## 🎯 Configuración por Proyecto

Solo necesitas definir tus IDs de campos personalizados una vez:

```javascript
// config/kommo-fields.js
module.exports = {
  FIELDS: {
    MESSAGE: 1385359,
    THREAD_ID: 1385365,
    AI_RESPONSE: 1385361,
    STATUS: 1385363,
    BACKUP_MESSAGE: 1385367
  },
  BOTS: {
    SEND_MESSAGE: 62799
  }
};
```

Luego úsalos en tu código:

```javascript
const { FIELDS, BOTS } = require('./config/kommo-fields');

// Procesar webhook
const data = await kommoAuth.processWebhook(req.body, {
  message: FIELDS.MESSAGE,
  threadId: FIELDS.THREAD_ID
});

// Actualizar campos
await kommoAuth.updateLeadFields(leadId, {
  [FIELDS.AI_RESPONSE]: response,
  [FIELDS.THREAD_ID]: threadId
});

// Ejecutar bot
await kommoAuth.launchSalesbot(leadId, BOTS.SEND_MESSAGE);
```

---

## 🚀 Migrar tu Proyecto

1. **Actualizar el toolkit:**
   ```bash
   npm update developer-holos-toolkit
   ```

2. **Crear archivo de configuración:**
   ```javascript
   // config/kommo-fields.js
   module.exports = {
     FIELDS: {
       // Tus IDs de campos aquí
     }
   };
   ```

3. **Reemplazar código antiguo:**
   - Busca: `authenticate()` + `request('PATCH'` 
   - Reemplaza con: `updateLeadFields()`
   
   - Busca: `find(obj => obj.field_id === ...)`
   - Reemplaza con: `processWebhook()` o `getLeadFields()`

---

## ✅ Beneficios

- ✅ **Menos código repetitivo** - 60% menos líneas
- ✅ **Más legible** - Código autodocumentado
- ✅ **Menos errores** - Sin búsquedas manuales de campos
- ✅ **Reutilizable** - Mismo código en todos los proyectos
- ✅ **Configurable** - Solo cambias los IDs de campos
- ✅ **Actualizable** - Mejoras centralizadas en el toolkit

---

## 📚 Documentación Completa

Ver: [KommoAuthService API](../core/KommoAuthService.js)
