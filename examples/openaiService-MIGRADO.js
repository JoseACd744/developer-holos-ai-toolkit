require('dotenv').config();
const { OpenAIService, KommoAuthService } = require('developer-holos-toolkit');
const fetch = require('node-fetch');

// ============================================
// 1. INICIALIZAR SERVICIOS DEL TOOLKIT
// ============================================

const kommoAuth = new KommoAuthService({
  domain: process.env.SUBDOMINIO,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.CLIENT_REDIRECT_URI
});

const aiService = new OpenAIService({
  apiKey: process.env.OPENAI_API_KEY,
  assistantId: process.env.ASSISTANT_ID_IDENTIFICAR
});

// ============================================
// 2. FUNCIONES AUXILIARES ESPECÍFICAS DE OPENHOME
// ============================================

function toRFC3339(isoDateString) {
  const [datePart, timePart] = isoDateString.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart.split(':').map(Number);

  const now = new Date();
  const offset = -now.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const hoursOffset = pad(offset / 60);
  const minutesOffset = pad(offset % 60);

  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${sign}${hoursOffset}:${minutesOffset}`;
}

async function postCita(fecha_hora, lead_id, nombre_completo) {
  try {
    const date = new Date(fecha_hora);
    const fechaAjustada = date.toISOString().slice(0, 19).replace('T', 'T');
    const fechaKommo = toRFC3339(fechaAjustada);

    // ✅ NUEVA FORMA: Usar updateLeadFields del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385381: fechaKommo,
      1385379: nombre_completo,
      1385363: "AGENDADO"
    }, {
      status_id: 96182604
    });
    
    return { success: true, message: 'Se actualizó la cita' };
  } catch (error) {
    console.error("Error en postCita:", error);
    await updateLeadInterest("ASESOR", lead_id);
    return { success: false, message: 'Hubo un problema al agendar la cita. Te transferimos a un asesor.' };
  }
}

async function postAppScriptAndKommo(action_id, customer_message, lead_id) {
  try {
    // ✅ NUEVA FORMA: Usar updateLeadFields del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385363: action_id
    });

    console.log('Se actualizó el lead en Kommo');

    // Enviar a AppScript
    const appScriptUrl = process.env.APP_SCRIPT_URL;
    const appScriptResponse = await fetch(appScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: customer_message })
    });

    if (!appScriptResponse.ok) {
      throw new Error(`HTTP error! status: ${appScriptResponse.status}`);
    }

    const text = await appScriptResponse.text();
    const responseData = JSON.parse(text);
    console.log('Respuesta de AppScript:', responseData);
    return responseData;

  } catch (error) {
    console.error("Error en postAppScriptAndKommo:", error);
    return { success: false, error: error.message };
  }
}

async function sendCatalogo(send, lead_id) {
  try {
    // ✅ NUEVA FORMA: Usar updateLeadFields del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385369: send
    });

    console.log('Catálogo enviado');
    return { success: true, message: 'Catálogo enviado' };
  } catch (error) {
    console.error("Error en sendCatalogo:", error);
    return { success: false, error: error.message };
  }
}

async function updateLeadInterest(action_id, lead_id) {
  try {
    // ✅ NUEVA FORMA: Usar updateLeadFields del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385363: action_id
    }, {
      status_id: 96182348
    });

    console.log('Interés actualizado en Kommo');
    return { success: true, message: 'Interés actualizado' };
  } catch (error) {
    console.error("Error en updateLeadInterest:", error);
    return { success: false, error: error.message };
  }
}

async function sendAsesor(action_id, lead_id, asesor_responsable) {
  try {
    const asesorMapping = {
      'The Open House': 9522447,
      'Cindy Toscano': 14054944,
      'Juana Barrientos': 14089096,
      'Leah Martinez': 14118792,
      'Osman Gonzales': 14141720,
      'Angel Tahuite': 14250448
    };

    const responsable_user_id = asesorMapping[asesor_responsable] || 9522447;
    const nombre_asesor = asesorMapping[asesor_responsable] ? asesor_responsable : 'The Open House';

    if (!asesorMapping[asesor_responsable]) {
      console.warn(`Asesor "${asesor_responsable}" no encontrado. Usando The Open House.`);
    }

    // ✅ NUEVA FORMA: Usar updateLeadFields del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385363: action_id,
      1385385: nombre_asesor
    }, {
      status_id: 96182348,
      responsible_user_id: responsable_user_id
    });

    console.log(`Asignado a: ${nombre_asesor}`);
    return { success: true, message: 'Interés actualizado', asesor: asesor_responsable };
  } catch (error) {
    console.error("Error en sendAsesor:", error);
    return { success: false, error: error.message };
  }
}

// ============================================
// 3. REGISTRAR TOOL HANDLERS DE OPENHOME
// ============================================

aiService.registerToolHandler('unknow_message', async (args, context) => {
  const { customer_message, action_id } = args;
  console.log(`Mensaje desconocido: ${customer_message}, Acción: ${action_id}`);
  return await postAppScriptAndKommo(action_id, customer_message, context.lead_id);
});

aiService.registerToolHandler('send_asesor', async (args, context) => {
  const { action_id, asesor_responsable } = args;
  console.log(`Enviando a asesor: ${asesor_responsable}`);
  return await sendAsesor(action_id, context.lead_id, asesor_responsable);
});

aiService.registerToolHandler('calcular_monto', async (args, context) => {
  const { total_mensual, enganche } = args;
  const interes = 8.5;
  const plazo = 25;
  
  try {
    const { calcularPrecioCasa } = require('../utils/calculadora');
    const precioCalculado = calcularPrecioCasa({
      ingresosMensuales: total_mensual,
      valorEnganche: enganche,
      interesEntidadFinanciera: interes,
      plazoAnios: plazo
    });
    
    const precioFormateado = precioCalculado.toLocaleString('es-GT', {
      style: 'currency',
      currency: 'GTQ'
    });
    
    return `El monto máximo que el usuario puede financiar es ${precioFormateado}`;
    
  } catch (error) {
    console.error('Error en cálculo:', error);
    return {
      error: 'Error al calcular el precio',
      message: error.message
    };
  }
});

aiService.registerToolHandler('send_catalogo', async (args, context) => {
  const { send } = args;
  console.log(`Enviar catálogo: ${send}`);
  return await sendCatalogo(send, context.lead_id);
});

aiService.registerToolHandler('post_cita', async (args, context) => {
  const { fecha_hora, nombre_completo } = args;
  console.log(`Agendar cita: ${fecha_hora} para ${nombre_completo}`);
  return await postCita(fecha_hora, context.lead_id, nombre_completo);
});

aiService.registerToolHandler('transferir_asesor', async (args, context) => {
  const { action_id } = args;
  console.log(`Transferir a asesor con acción: ${action_id}`);
  return await updateLeadInterest(action_id, context.lead_id);
});

// ============================================
// 4. FUNCIONES DE WEBHOOK DE KOMMO
// ============================================

async function saveLastClientMessage(lead_id, message) {
  try {
    // ✅ NUEVA FORMA: Usar la función genérica del toolkit
    await kommoAuth.updateLeadFields(lead_id, {
      1385367: message // Campo de respaldo
    });

    console.log('✅ Último mensaje guardado como respaldo');
  } catch (error) {
    console.error('Error guardando mensaje de respaldo:', error);
  }
}

async function updateLeadCustomField(lead_id, value, thread_id) {
  try {
    // ✅ NUEVA FORMA: Usar la función genérica del toolkit
    const fieldsConfig = {};
    
    if (value) {
      fieldsConfig[1385361] = value; // Campo de respuesta IA
    }
    
    if (thread_id) {
      fieldsConfig[1385365] = thread_id; // Campo de thread_id
    }
    
    if (Object.keys(fieldsConfig).length === 0) {
      console.log('No hay campos para actualizar.');
      return { success: false, message: 'No hay campos válidos' };
    }

    // Actualizar campos del lead
    await kommoAuth.updateLeadFields(lead_id, fieldsConfig);

    console.log('Campo personalizado actualizado.');

    // Lanzar salesbot
    await kommoAuth.launchSalesbot(lead_id, 62799);
    
    return { success: true, message: 'Lead actualizado y bot ejecutado' };
  } catch (error) {
    console.error("Error en updateLeadCustomField:", error);
    return { success: false, error: error.message };
  }
}

async function launchSalesbot(lead_id, token) {
  // Esta función ya no es necesaria, se usa kommoAuth.launchSalesbot directamente
  // Mantenida solo por compatibilidad
  await kommoAuth.launchSalesbot(lead_id, 62799);
}

async function processRequestData(request) {
  try {
    console.log('request.body:', request.body);

    // ✅ NUEVA FORMA: Usar processWebhook del toolkit
    const webhookData = await kommoAuth.processWebhook(request.body, {
      message: 1385359,
      threadId: 1385365
    });

    const { leadId: idLead, message: msj_client_value_raw, threadId: threadIdFromWebhook } = webhookData;

    let msj_client_value = msj_client_value_raw;
    let thread_id_value = threadIdFromWebhook;

    // Verificar mensaje simple
    const mensajeSimple = msj_client_value?.trim().toLowerCase();
    const esMensajeSimple = mensajeSimple === "no" || mensajeSimple === "si" || mensajeSimple === "sí";
    
    if (!esMensajeSimple && msj_client_value && msj_client_value.trim() !== "") {
      const now = new Date();
      const gmt6 = new Date(now.getTime() - (6 * 60 * 60 * 1000));
      const fechaGuatemala = `${gmt6.getFullYear()}-${String(gmt6.getMonth() + 1).padStart(2, '0')}-${String(gmt6.getDate()).padStart(2, '0')} ${String(gmt6.getHours()).padStart(2, '0')}:${String(gmt6.getMinutes()).padStart(2, '0')}:${String(gmt6.getSeconds()).padStart(2, '0')}`;
      msj_client_value = `${msj_client_value}\nY la hora actual es: ${fechaGuatemala}`;
    }

    if (!msj_client_value || msj_client_value.trim() === "") {
      console.log('Mensaje vacío, derivando a ASESOR');
      await updateLeadInterest("ASESOR", idLead);
      const message = "No te preocupes, enseguida le envio la información";
      await updateLeadCustomField(idLead, message, thread_id_value || null);
      return null;
    }

    await saveLastClientMessage(idLead, msj_client_value);

    if (!thread_id_value) {
      console.log('Creando nuevo thread');
      thread_id_value = await aiService.createThread();
    }

    if (thread_id_value) {
      try {
        // ✅ EL TOOLKIT MANEJA TODO AUTOMÁTICAMENTE
        const message = await aiService.process(
          msj_client_value,
          thread_id_value,
          null,
          { lead_id: idLead }
        );
        
        await updateLeadCustomField(idLead, message, thread_id_value);
      } catch (error) {
        console.error("Error procesando thread:", error);
        await updateLeadInterest("ASESOR", idLead);
        const message = "No te preocupes, enseguida le envio la información";
        await updateLeadCustomField(idLead, message, thread_id_value);
      }
    }

    return {
      msj_client: msj_client_value,
      lead_id: idLead,
      thread_id: thread_id_value
    };

  } catch (error) {
    console.error("Error procesando solicitud:", error);
    return null;
  }
}

// ============================================
// 5. EXPORTAR PARA USO EN TU APLICACIÓN
// ============================================

module.exports = {
  // Servicios del toolkit
  aiService,
  kommoAuth,
  
  // Función principal de webhook
  processRequestData,
  
  // Funciones auxiliares
  updateLeadCustomField,
  updateLeadInterest,
  saveLastClientMessage,
  
  // Por compatibilidad con código anterior
  OpenAIService,
  KommoAuthService
};

// ============================================
// RESUMEN DE VENTAJAS
// ============================================

/**
 * ✅ REDUCCIÓN DE CÓDIGO:
 *    - ANTES: 1072 líneas
 *    - DESPUÉS: ~340 líneas (68% menos código)
 * 
 * ✅ LO QUE EL TOOLKIT MANEJA AUTOMÁTICAMENTE:
 *    - waitForActiveRunsToComplete
 *    - createdMessage con reintentos
 *    - getMessageStream con timeout y streaming
 *    - submitToolOutputs con manejo de errores
 *    - transformMarkdownToWhatsApp
 *    - Reintentos exponenciales
 *    - Manejo de runs fallidos
 *    - Manejo de errores de servidor
 * 
 * ✅ TÚ SOLO DEFINES:
 *    - Tool handlers específicos de OpenHome
 *    - Funciones auxiliares de tu negocio
 *    - Lógica de webhook de Kommo
 * 
 * ✅ ACTUALIZACIONES CENTRALIZADAS:
 *    - Mejoras en el toolkit benefician todos tus proyectos
 *    - npm update developer-holos-toolkit
 */
