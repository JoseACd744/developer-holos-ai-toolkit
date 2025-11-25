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
    await kommoAuth.authenticate();
    const token = await kommoAuth.getToken();

    const date = new Date(fecha_hora);
    const fechaAjustada = date.toISOString().slice(0, 19).replace('T', 'T');
    const fechaKommo = toRFC3339(fechaAjustada);

    const options = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token.access_token
      },
      body: JSON.stringify([{
        id: Number(lead_id),
        status_id: 96182604,
        custom_fields_values: [
          { field_id: 1385381, values: [{ value: fechaKommo }] },
          { field_id: 1385379, values: [{ value: nombre_completo }] },
          { field_id: 1385363, values: [{ value: "AGENDADO" }] }
        ]
      }])
    };

    const response = await fetch(`https://${process.env.SUBDOMINIO}.kommo.com/api/v4/leads`, options);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`HTTP error! status: ${response.status}, response: ${errorText}`);
      await updateLeadInterest("ASESOR", lead_id);
      return { success: false, message: 'Hubo un problema al agendar la cita. Te transferimos a un asesor.' };
    }
    
    return { success: true, message: 'Se actualizó la cita' };
  } catch (error) {
    console.error("Error en postCita:", error);
    await updateLeadInterest("ASESOR", lead_id);
    return { success: false, message: 'Hubo un problema al agendar la cita. Te transferimos a un asesor.' };
  }
}

async function postAppScriptAndKommo(action_id, customer_message, lead_id) {
  try {
    await kommoAuth.authenticate();
    const token = await kommoAuth.getToken();

    // Actualizar campo en Kommo
    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      custom_fields_values: [
        { field_id: 1385363, values: [{ value: action_id }] }
      ]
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
    await kommoAuth.authenticate();
    
    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      custom_fields_values: [
        { field_id: 1385369, values: [{ value: send }] }
      ]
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
    await kommoAuth.authenticate();
    
    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      status_id: 96182348,
      custom_fields_values: [
        { field_id: 1385363, values: [{ value: action_id }] }
      ]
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
    await kommoAuth.authenticate();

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

    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      status_id: 96182348,
      responsible_user_id: responsable_user_id,
      custom_fields_values: [
        { field_id: 1385363, values: [{ value: action_id }] },
        { field_id: 1385385, values: [{ value: nombre_asesor }] }
      ]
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
    await kommoAuth.authenticate();
    
    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      custom_fields_values: [
        { field_id: 1385367, values: [{ value: message }] }
      ]
    });

    console.log('✅ Último mensaje guardado como respaldo');
  } catch (error) {
    console.error('Error guardando mensaje de respaldo:', error);
  }
}

async function updateLeadCustomField(lead_id, value, thread_id) {
  try {
    await kommoAuth.authenticate();
    const token = await kommoAuth.getToken();

    const customFieldsValues = [];
    
    if (value) {
      customFieldsValues.push({ field_id: 1385361, values: [{ value: value }] });
    }
    
    if (thread_id) {
      customFieldsValues.push({ field_id: 1385365, values: [{ value: thread_id }] });
    }
    
    if (customFieldsValues.length === 0) {
      console.log('No hay campos para actualizar.');
      return { success: false, message: 'No hay campos válidos' };
    }

    await kommoAuth.request('PATCH', `/leads/${lead_id}`, {
      custom_fields_values: customFieldsValues
    });

    console.log('Campo personalizado actualizado.');

    // Lanzar salesbot
    await launchSalesbot(lead_id, token);
    
    return { success: true, message: 'Lead actualizado y bot ejecutado' };
  } catch (error) {
    console.error("Error en updateLeadCustomField:", error);
    return { success: false, error: error.message };
  }
}

async function launchSalesbot(lead_id, token) {
  try {
    const botLaunch = JSON.stringify([{ 
      bot_id: 62799, 
      entity_type: 2, 
      entity_id: lead_id 
    }]);

    const response = await fetch(`https://${process.env.SUBDOMINIO}.kommo.com/api/v2/salesbot/run`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Authorization': 'Bearer ' + token.access_token,
        'Content-Type': 'application/json'
      },
      body: botLaunch
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    console.log('Respuesta del bot:', data);
  } catch (error) {
    console.error('Error al ejecutar el bot:', error);
  }
}

async function processRequestData(request) {
  try {
    console.log('request.body:', request.body);

    const formData = request.body;
    const idLead = formData.leads.add[0].id;
    
    if (!idLead) {
      throw new Error('idLead no encontrado');
    }

    await kommoAuth.authenticate();
    const leadData = await kommoAuth.request('GET', `/leads/${idLead}`);

    if (!leadData.custom_fields_values) {
      throw new Error('custom_fields_values no encontrado');
    }

    const msj_client_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385359);
    let msj_client_value = msj_client_field?.values?.[0]?.value ?? "";
    
    const thread_id_field = leadData.custom_fields_values.find(obj => obj.field_id === 1385365);
    let thread_id_value = thread_id_field?.values?.[0]?.value || null;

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
        // AQUÍ ES DONDE EL TOOLKIT HACE SU MAGIA
        // Ya no necesitas waitForActiveRunsToComplete, createdMessage, getMessageStream
        // Todo eso lo maneja el toolkit automáticamente
        const message = await aiService.process(
          msj_client_value,
          thread_id_value,
          null, // Usa el assistantId del constructor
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
