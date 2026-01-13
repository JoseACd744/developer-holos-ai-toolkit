require('dotenv').config();
const OpenAI = require('openai');
const fetch = require('node-fetch');
const { authenticate, readTokenFromDB } = require('./refreshTokenKommo'); // Importar readTokenFromDB

class OpenAIService {
  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.openai = new OpenAI({ apiKey: apiKey });
  }

async main(msg_client, threadsId, lead_id) {
  try {
    const assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
    
    // Función para esperar a que termine cualquier ejecución activa
    await this.waitForActiveRunsToComplete(threadsId);
    
    // Ahora es seguro crear un nuevo mensaje
    console.log("Creando nuevo mensaje en el thread...");
    const message = await this.createdMessage(threadsId, msg_client);
    console.log("Ejecutando asistente con el nuevo mensaje...");
    const lastMessage = await this.getMessageStream(assistantId, threadsId, lead_id);
    return lastMessage;
  } catch (error) {
    console.error("Error en main:", error);
    throw error;
  }
}

async waitForActiveRunsToComplete(threadsId) {
  const checkInterval = 2000; // Verificar cada 2 segundos
  
  try {
    console.log("Verificando ejecuciones activas...");
    
    // Obtener todas las ejecuciones del thread
    const runs = await this.openai.beta.threads.runs.list(threadsId);
    
    // Buscar ejecuciones activas
    let activeRuns = runs.data.filter(run => 
      ['in_progress', 'queued', 'requires_action'].includes(run.status)
    );
    
    if (activeRuns.length === 0) {
      console.log("No hay ejecuciones activas. Continuando...");
      return; // No hay ejecuciones activas, podemos continuar
    }
    
    console.log(`Encontradas ${activeRuns.length} ejecuciones activas. Esperando indefinidamente hasta que terminen...`);
    
    // Esperar indefinidamente hasta que todas las ejecuciones activas terminen
    while (activeRuns.length > 0) {
      // Esperar antes de la siguiente verificación
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      
      // Verificar el estado de todas las ejecuciones activas
      const stillActiveRuns = [];
      
      for (const activeRun of activeRuns) {
        try {
          const runInfo = await this.openai.beta.threads.runs.retrieve(
            threadsId, 
            activeRun.id
          );
          
          console.log(`Ejecución ${activeRun.id}: ${runInfo.status}`);
          
          // Si la ejecución sigue activa, mantenerla en la lista
          if (['in_progress', 'queued', 'requires_action'].includes(runInfo.status)) {
            stillActiveRuns.push(activeRun);
          } else {
            console.log(`Ejecución ${activeRun.id} terminada con estado: ${runInfo.status}`);
          }
        } catch (error) {
          console.warn(`Error al verificar ejecución ${activeRun.id}:`, error.message);
          // En caso de error, asumir que la ejecución ya no está activa
        }
      }
      
      activeRuns = stillActiveRuns;
      
      if (activeRuns.length > 0) {
        console.log(`Quedan ${activeRuns.length} ejecuciones activas. Continuando esperando...`);
      }
    }
    
    console.log("Todas las ejecuciones han terminado. Continuando...");
    
  } catch (error) {
    console.error("Error verificando ejecuciones activas:", error);
    // En caso de error al verificar, esperar un poco y continuar
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
}

async submitToolOutputs(toolOutputs, runId, threadId, lead_id) {
  const maxRetries = 5;
  const baseDelay = 2000;
  
  // Verificar que toolOutputs no esté vacío
  if (!toolOutputs || toolOutputs.length === 0) {
    console.error("Error: No se proporcionaron herramientas para enviar");
    throw new Error("No hay tool outputs para enviar");
  }

  console.log("Enviando tool outputs:", JSON.stringify(toolOutputs));

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Intento ${attempt} de ${maxRetries} para submitToolOutputs`);

      // ✅ NUEVO: Verificar el estado del run ANTES de intentar enviar tool outputs
      const runStatus = await this.openai.beta.threads.runs.retrieve(threadId, runId);
      console.log(`Estado actual del run antes de submitToolOutputs: ${runStatus.status}`);
      
      // Si el run está en failed, crear un nuevo run con getMessageStream
      if (runStatus.status === 'failed') {
        console.log("⚠️ Run en estado 'failed'. Creando mensaje de continuación...");
        
        // Guardar contexto de las tool calls que se iban a ejecutar
        const toolCallsContext = toolOutputs.map(output => {
          return `Se ejecutó una función que retornó: ${output.output}`;
        }).join('\n');
        
        const continuationMessage = `Contexto de la operación anterior:\n${toolCallsContext}\n\nPor favor, continúa con la respuesta basándote en estos resultados.`;
        
        await this.createdMessage(threadId, continuationMessage);
        
        const assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
        const response = await this.getMessageStream(assistantId, threadId, lead_id);
        
        console.log("✅ Recuperación exitosa después de run 'failed'");
        return response;
      }
      
      // Si el run ya completó, obtener el mensaje
      if (runStatus.status === 'completed') {
        console.log("Run ya completado. Obteniendo mensaje...");
        const messages = await this.openai.beta.threads.messages.list(threadId);
        
        if (messages.data && messages.data.length > 0) {
          let completedMessage = messages.data[0].content[0].text.value;
          completedMessage = completedMessage.replace(/【\d+:\d+†[^】]+】/g, '');
          completedMessage = completedMessage.replace(/\[\d+:\d+\+[^\]]+\]/g, '');
          
          const markdownPattern = /(\*\*|_|~~|`|# |\* |- )/;
          if (markdownPattern.test(completedMessage)) {
            completedMessage = this.transformMarkdownToWhatsApp(completedMessage);
          }
          
          return completedMessage;
        }
      }
      
      // Si el run requiere acción, enviar los outputs
      if (runStatus.status === 'requires_action') {
        const stream = this.openai.beta.threads.runs.submitToolOutputsStream(
          threadId,
          runId,
          { tool_outputs: toolOutputs }
        );

        for await (const event of stream) {
          if (event.event === "thread.run.completed") {
            const message = await this.openai.beta.threads.messages.list(threadId);
            let filteredMessage = message.data[0].content[0].text.value;
            
            filteredMessage = filteredMessage.replace(/【\d+:\d+†[^】]+】/g, '');
            filteredMessage = filteredMessage.replace(/\[\d+:\d+\+[^\]]+\]/g, '');
            
            const markdownPattern = /(\*\*|_|~~|`|# |\* |- )/;
            if (markdownPattern.test(filteredMessage)) {
              filteredMessage = this.transformMarkdownToWhatsApp(filteredMessage);
            }
            
            console.log(`✅ submitToolOutputs completado exitosamente en intento ${attempt}`);
            return filteredMessage;
          }
        }
      }
      
    } catch (error) {
      console.error(`Error en intento ${attempt} de submitToolOutputs:`, error);
      
      // ✅ Manejo específico de run "failed"
      if (error.message && error.message.includes('Runs in status "failed"')) {
        console.log("⚠️ El run falló. Creando nuevo intento con getMessageStream...");
        
        try {
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Crear contexto de las herramientas ejecutadas
          const toolCallsContext = toolOutputs.map(output => {
            return `Se ejecutó una función que retornó: ${output.output}`;
          }).join('\n');
          
          const continuationMessage = `Contexto de la operación anterior:\n${toolCallsContext}\n\nPor favor, continúa con la respuesta.`;
          
          await this.createdMessage(threadId, continuationMessage);
          
          const assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
          const response = await this.getMessageStream(assistantId, threadId, lead_id);
          
          console.log("✅ Recuperación exitosa después de error 'failed'");
          return response;
        } catch (recoveryError) {
          console.error("Error en recuperación después de 'failed':", recoveryError);
          throw new Error("No se pudo recuperar después de run fallido");
        }
      }
      
      // Manejo de errores de servidor
      const isServerError = error.type === 'server_error' || 
                           error.message?.includes('server had an error') ||
                           error.message?.includes('The server had an error');
      
      if (attempt === maxRetries || !isServerError) {
        console.error(`Error final en submitToolOutputs después de ${attempt} intentos:`, error);
        
        if (isServerError) {
          console.log("Error del servidor persistente, usando getMessageStream...");
          
          try {
            await new Promise(resolve => setTimeout(resolve, 3000));
            
            const toolCallsContext = toolOutputs.map(output => {
              return `Función ejecutada con resultado: ${output.output}`;
            }).join('\n');
            
            const continuationMessage = `${toolCallsContext}\n\nContinúa con tu respuesta.`;
            
            await this.createdMessage(threadId, continuationMessage);
            
            const assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
            const response = await this.getMessageStream(assistantId, threadId, lead_id);
            
            console.log("✅ Recuperación exitosa con getMessageStream");
            return response;
            
          } catch (recoveryError) {
            console.error("Error en recuperación final:", recoveryError);
          }
        }
        
        throw error;
      }

      // Backoff exponencial para reintentos
      const delay = baseDelay * Math.pow(2, attempt - 1);
      const jitter = Math.random() * 1000;
      const totalDelay = delay + jitter;
      
      console.log(`Esperando ${Math.round(totalDelay)}ms antes del siguiente intento...`);
      await new Promise(resolve => setTimeout(resolve, totalDelay));
    }
  }
}
  
  async createdThread() {
    const emptyThread = await this.openai.beta.threads.create();
    return emptyThread.id;
  }

  async deletedThread(thread_id) {
    await this.openai.beta.threads.del(thread_id);
  }
  
// Método mejorado para manejar la creación de mensajes con reintentos
async createdMessage(threadsId, msg_client) {
  const maxRetries = 5; // Aumentar reintentos ya que esperamos indefinidamente
  
  for (let retry = 0; retry < maxRetries; retry++) {
    try {
      const messagesResponse = await this.openai.beta.threads.messages.create(
        threadsId,
        {
          role: "user",
          content: msg_client
        }
      );
      return messagesResponse;
      
    } catch (error) {
      console.error(`Error en intento ${retry + 1} de createdMessage:`, error);
      
      if (error.message && error.message.includes("while a run") && error.message.includes("is active")) {
        console.log("Detectado run activo, esperando hasta que termine y reintentando...");
        
        // Esperar a que termine cualquier ejecución activa (sin límite de tiempo)
        await this.waitForActiveRunsToComplete(threadsId);
        
        // Si es el último intento, lanzar el error
        if (retry === maxRetries - 1) {
          throw error;
        }
        
        // Esperar un poco antes de reintentar
        await new Promise(resolve => setTimeout(resolve, 2000));
        continue;
      }
      
      // Si no es un error de run activo, lanzar inmediatamente
      throw error;
    }
  }
}
  
async getMessageStream(assistantId, threadsId, lead_id) {
  const maxRetries = 3;
  const baseDelay = 2000;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (!assistantId) {
        throw new Error("Missing required parameter: 'assistant_id'");
      }

      const messages = await this.openai.beta.threads.messages.list(threadsId);
      if (!messages.data || messages.data.length === 0) {
        throw new Error("El hilo no contiene mensajes. Debes crear un mensaje antes de iniciar el stream.");
      }
      
      await this.waitForActiveRunsToComplete(threadsId);
      
      console.log(`Intento ${attempt} de crear stream en getMessageStream`);
      
      // ✅ NUEVO: Timeout para el stream
      const streamTimeout = 60000; // 60 segundos
      let timeoutId;
      
      const streamPromise = new Promise(async (resolve, reject) => {
        try {
          const stream = this.openai.beta.threads.runs.stream(
            threadsId,
            { 
              assistant_id: assistantId,
            }
          );
          
          // ✅ NUEVO: Configurar timeout
          timeoutId = setTimeout(() => {
            reject(new Error('Stream timeout after 60 seconds'));
          }, streamTimeout);
          
          for await (const event of stream) {
            // ✅ Renovar timeout con cada evento recibido
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
              reject(new Error('Stream timeout after 60 seconds'));
            }, streamTimeout);
            
            if (event.event === "thread.run.requires_action") {
              console.log("Se requiere acción:", event.event);
              const runData = event.data;
              const toolCalls = runData.required_action.submit_tool_outputs.tool_calls;
              const toolOutputs = [];

              for (const toolCall of toolCalls) {
                const args = JSON.parse(toolCall.function.arguments);
                console.log("ToolCall detectado:", toolCall.function);
                console.log("Argumentos procesados:", args);
                let responseMessage;
                
                if (toolCall.function.name === 'unknow_message') {
                  const customer_message = args.customer_message;
                  const action_id = args.action_id;
                  console.log(`Mensaje del cliente: ${customer_message}`);
                  console.log(`ID de acción: ${action_id}`);
                  responseMessage = await this.postAppScriptAndKommo(action_id, customer_message, lead_id);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                } else if (toolCall.function.name === 'send_asesor') {
                  const action_id = args.action_id;
                  const asesor_responsable = args.asesor_responsable;
                  console.log(`ID de acción: ${action_id}`);
                  responseMessage = await this.sendAsesor(action_id, lead_id, asesor_responsable);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                } else if (toolCall.function.name === 'calcular_monto') {
                  const total_mensual = args.total_mensual;
                  const enganche = args.enganche;
                  const interes =  8.5;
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
                    
                    responseMessage = `El monto máximo que el usuario puede financiar para una propiedad es ${precioFormateado}`;
                    
                  } catch (error) {
                    console.error('Error en el cálculo:', error);
                    responseMessage = {
                      error: 'Error al calcular el precio de la propiedad',
                      message: error.message
                    };
                  }
                  
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                  
                } else if (toolCall.function.name === 'send_catalogo') {
                  const send = args.send;
                  console.log(`Enviar catálogo: ${send}`);
                  responseMessage = await this.sendCatalogo(send, lead_id);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                } else if (toolCall.function.name == 'post_cita') {
                  const fecha_hora = args.fecha_hora;
                  const nombre_completo = args.nombre_completo;
                  console.log(`Fecha y hora de la cita: ${fecha_hora}`);
                  console.log(`Nombre completo del cliente: ${nombre_completo}`);
                  const citaOutput = await this.postCita(fecha_hora, lead_id, nombre_completo);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(citaOutput),
                  });
                } else if (toolCall.function.name == 'transferir_asesor') {
                  const action_id = args.action_id;
                  console.log(`ID de acción para transferir a asesor: ${action_id}`);
                  responseMessage = await this.getInterest(action_id, lead_id);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                } else if (toolCall.function.name == 'asignar_nombre_lead') {
                  const nombre_usuario = args.nombre_usuario;
                  console.log(`Nombre del usuario para el lead: ${nombre_usuario}`);
                  responseMessage = await this.updateLeadName(lead_id, nombre_usuario);
                  toolOutputs.push({
                    tool_call_id: toolCall.id,
                    output: JSON.stringify(responseMessage),
                  });
                }
              }

              const tools = await this.submitToolOutputs(toolOutputs, runData.id, threadsId, lead_id);
              clearTimeout(timeoutId);
              resolve(tools);
              return;
            }
            
            if (event.event === "thread.run.completed") {
              const message = await this.openai.beta.threads.messages.list(threadsId);
              let filteredMessage = message.data[0].content[0].text.value.replace(/【\d+:\d+†[^】]+】/g, '');
              filteredMessage = filteredMessage.replace(/\[\d+:\d+\+[^\]]+\]/g, '');
              
              const markdownPattern = /(\*\*|_|~~|`|# |\* |- )/;
              if (markdownPattern.test(filteredMessage)) {
                filteredMessage = this.transformMarkdownToWhatsApp(filteredMessage);
              }
              
              console.log(`getMessageStream completado exitosamente en intento ${attempt}`);
              clearTimeout(timeoutId);
              resolve(filteredMessage);
              return;
            }
          }
          
          clearTimeout(timeoutId);
          reject(new Error('Stream terminó sin completarse'));
          
        } catch (streamError) {
          clearTimeout(timeoutId);
          reject(streamError);
        }
      });
      
      // Ejecutar el stream con timeout
      const result = await streamPromise;
      return result;
      
    } catch (error) {
      console.error(`Error en intento ${attempt} de getMessageStream:`, error);
      
      // ✅ Manejo específico de errores de conexión
      const isPrematureClose = error.cause?.code === 'ERR_STREAM_PREMATURE_CLOSE';
      const isTimeout = error.message?.includes('timeout');
      const isServerError = error.type === 'server_error' || 
                           error.message?.includes('server had an error') ||
                           error.message?.includes('The server had an error');
      
      // ✅ NUEVO: Reintentar para errores de conexión
      if ((isPrematureClose || isTimeout || isServerError) && attempt < maxRetries) {
        console.log(`Error de conexión/timeout detectado. Intento ${attempt}/${maxRetries}. Reintentando...`);
        
        const delay = baseDelay * Math.pow(2, attempt - 1);
        const jitter = Math.random() * 1000;
        const totalDelay = delay + jitter;
        
        console.log(`Esperando ${Math.round(totalDelay)}ms antes del siguiente intento...`);
        await new Promise(resolve => setTimeout(resolve, totalDelay));
        
        try {
          await this.waitForActiveRunsToComplete(threadsId);
        } catch (waitError) {
          console.warn("Error verificando runs activos antes del reintento:", waitError.message);
        }
        
        continue;
      }
      
      // Manejo de errores de runs activos
      if (error.message && error.message.includes("while a run") && error.message.includes("is active")) {
        console.log("Intentando resolver conflicto de runs activos...");
        try {
          await this.waitForActiveRunsToComplete(threadsId);
          
          if (attempt < maxRetries) {
            console.log("Runs activos resueltos, reintentando...");
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
        } catch (resolveError) {
          console.error("Error resolviendo conflicto:", resolveError);
        }
      }
      
      // Si es el último intento o error no recuperable
      if (attempt === maxRetries || (!isPrematureClose && !isTimeout && !isServerError && !error.message?.includes("while a run"))) {
        console.error(`Error final en getMessageStream después de ${attempt} intentos:`, error);
        
        try {
          console.log("Derivando a asesor debido a error persistente...");
          await this.getInterest("ASESOR", lead_id);
          return "No te preocupes, enseguida le envio la información.";
        } catch (fallbackError) {
          console.error("Error en la transferencia a asesor:", fallbackError);
          return "No te preocupes, enseguida le envio la información";
        }
      }
    }
  }
  
  // Si llega aquí, significa que se agotaron todos los intentos
  try {
    console.log("Se agotaron todos los reintentos. Derivando a asesor...");
    await this.getInterest("ASESOR", lead_id);
    return "No te preocupes, un asesor te atenderá a la brevedad.";
  } catch (fallbackError) {
    console.error("Error en la transferencia final a asesor:", fallbackError);
    return "No te preocupes, enseguida le envio la información";
  }
}



  transformMarkdownToWhatsApp(markdownText) {
    // Filtrar referencias a archivos JSON primero
    let whatsappText = markdownText.replace(/【\d+:\d+†[^\]]+】/g, '');
    whatsappText = whatsappText.replace(/\[\d+:\d+\+[^\]]+\]/g, '');
    
    // Transformar formato markdown a WhatsApp
    whatsappText = whatsappText.replace(/\*\*(.*?)\*\*/g, '*$1*');
    whatsappText = whatsappText.replace(/_(.*?)_/g, '_$1_');
    whatsappText = whatsappText.replace(/~~(.*?)~~/g, '~$1~');
    whatsappText = whatsappText.replace(/`(.*?)`/g, '```$1```');
    whatsappText = whatsappText.replace(/^# (.*$)/gim, '*$1*');
    whatsappText = whatsappText.replace(/^## (.*$)/gim, '*$1*');
    whatsappText = whatsappText.replace(/^### (.*$)/gim, '*$1*');
    whatsappText = whatsappText.replace(/^\* (.*$)/gim, '- $1');
    whatsappText = whatsappText.replace(/^- (.*$)/gim, '- $1');
    return whatsappText;
  }

      toRFC3339(isoDateString) {
      // Parsear manualmente la fecha y hora local
      const [datePart, timePart] = isoDateString.split('T');
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute, second] = timePart.split(':').map(Number);
    
      // Obtener el offset local
      const now = new Date();
      const offset = -now.getTimezoneOffset();
      const sign = offset >= 0 ? '+' : '-';
      const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
      const hoursOffset = pad(offset / 60);
      const minutesOffset = pad(offset % 60);
    
      // Construir string RFC3339 respetando la hora local
      return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${sign}${hoursOffset}:${minutesOffset}`;
    }


    async postCita(fecha_hora, lead_id, nombre_completo) {
    try {
      // Obtener token actualizado de la base de datos
      const domain = process.env.SUBDOMINIO;
      const tokenData = await readTokenFromDB(domain);
      const token = tokenData.access_token;

      // Sumar 5 horas a la fecha recibida
      const date = new Date(fecha_hora);
      const fechaAjustada = date.toISOString().slice(0, 19).replace('T', 'T'); // "YYYY-MM-DDTHH:MM:SS"

      // Transformar fechaAjustada a RFC-3339 antes de enviarlo a Kommo
      const fechaKommo = this.toRFC3339(fechaAjustada);

      const options = {
        method: 'PATCH',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: 'Bearer ' + token
        },
        body: JSON.stringify([{
          id: Number(lead_id),
          status_id: 96182604,
          custom_fields_values: [
            { field_id: 1385381, values: [{ value: fechaKommo }] },
            { field_id: 1385379, values: [{ value: nombre_completo }] },
            { field_id: 1385363, values: [{ value: "AGENDADO" }] },

          ]
        }])
      };
      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`HTTP error! status: ${response.status}, response: ${errorText}`);
        // Si hay un error HTTP, transferir a asesor
        await this.getInterest("ASESOR", lead_id);
        return { success: false, message: 'Hubo un problema al agendar la cita. Te transferimos a un asesor.' };
      }
      
      return { success: true, message: 'Se actualizó la cita' };
    } catch (error) {
      console.error("Error en postCita:", error);
      // En caso de cualquier error, transferir a asesor
      await this.getInterest("ASESOR", lead_id);
      return { success: false, message: 'Hubo un problema al agendar la cita. Te transferimos a un asesor.' };
    }
  }


  async postAppScriptAndKommo(action_id, customer_message, lead_id) {
    // Obtener token actualizado de la base de datos
    const domain = process.env.SUBDOMINIO;
    const tokenData = await readTokenFromDB(domain);
    const token = tokenData.access_token;

    // Enviar action_id a Kommo
    const kommoOptions = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token
      },
      body: JSON.stringify([{
        id: Number(lead_id),
        custom_fields_values: [
          { field_id: 1385363, values: [{ value: action_id }] }
        ]
      }])
    };

    try {
      const subdominio = domain;
      const kommoResponse = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, kommoOptions);
      if (!kommoResponse.ok) {
        throw new Error(`HTTP error! status: ${kommoResponse.status}`);
      }
      console.log('Se actualizó el lead en Kommo');
    } catch (err) {
      console.error("Error en la solicitud a Kommo:", err);
    }

    // Enviar customer_message a AppScript
    const appScriptUrl = process.env.APP_SCRIPT_URL;
    const appScriptOptions = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message: customer_message })
    };

    console.log('Enviando a AppScript:', { message: customer_message });

    try {
      const appScriptResponse = await fetch(appScriptUrl, appScriptOptions);
      if (!appScriptResponse.ok) {
        throw new Error(`HTTP error! status: ${appScriptResponse.status}`);
      }
      const text = await appScriptResponse.text();
      try {
        const responseData = JSON.parse(text);
        console.log('Respuesta de AppScript:', responseData);
        return responseData;
      } catch (err) {
        console.error("Error parseando la respuesta de AppScript:", err);
        return { success: false, error: 'Error parseando la respuesta de AppScript' };
      }
    } catch (err) {
      console.error("Error en la solicitud a AppScript:", err);
      return { success: false, error: err.message };
    }
  }


    async sendCatalogo(send, lead_id) {
    // Obtener token actualizado de la base de datos
    const domain = process.env.SUBDOMINIO;
    const tokenData = await readTokenFromDB(domain);
    const token = tokenData.access_token;


    const options = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token
      },
      body: JSON.stringify([{
        id: Number(lead_id),
        custom_fields_values: [
          { field_id: 1385369, values: [{ value: send }] }
        ]
      }])
    };
    try {
      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);  
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      console.log('Interés actualizado en Kommo');
      return { success: true, message: 'Interés actualizado' };
    } catch (err) {
      console.error("Error en la solicitud a Kommo:", err);
      return { success: false, message: 'Error al actualizar interés', error: err.message };
    }
  }

  async getInterest(action_id, lead_id) {
    // Obtener token actualizado de la base de datos
    const domain = process.env.SUBDOMINIO;
    const tokenData = await readTokenFromDB(domain);
    const token = tokenData.access_token;


    const options = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token
      },
      body: JSON.stringify([{
        id: Number(lead_id),
      status_id: 96182348,
        custom_fields_values: [
        { field_id: 1385363, values: [{ value: action_id }] },
        ]
      }])
    };
    try {
      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);  
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      console.log('Interés actualizado en Kommo');
      return { success: true, message: 'Interés actualizado' };
    } catch (err) {
      console.error("Error en la solicitud a Kommo:", err);
      return { success: false, message: 'Error al actualizar interés', error: err.message };
    }
  }
async sendAsesor(action_id, lead_id, asesor_responsable) {
    // Obtener token actualizado de la base de datos
    const domain = process.env.SUBDOMINIO;
    const tokenData = await readTokenFromDB(domain);
    const token = tokenData.access_token;

    // Mapeo de asesores a sus IDs de usuario responsable
    const asesorMapping = {
      'The Open House': 9522447,
      'Cindy Morales': 14054944,
      'Juana Barrientos': 14089096,
      'Leah Martinez': 14118792,
      'Osman Gonzalez': 14141720,
      'Angel Tahuite': 14250448
    };

    // Obtener el ID del usuario responsable basado en el nombre del asesor
    // Si no se encuentra, usar The Open House como valor por defecto
    const responsable_user_id = asesorMapping[asesor_responsable] || 9522447;
    const nombre_asesor = asesorMapping[asesor_responsable] ? asesor_responsable : 'The Open House';

    if (!asesorMapping[asesor_responsable]) {
      console.warn(`Asesor "${asesor_responsable}" no encontrado en el mapeo. Usando The Open House como valor por defecto.`);
    }

    // Construir el cuerpo de la petición
    const bodyData = {
      id: Number(lead_id),
      status_id: 96182348,
      responsible_user_id: responsable_user_id,
      custom_fields_values: [
        { field_id: 1385363, values: [{ value: action_id }] },
        { field_id: 1385385, values: [{ value: nombre_asesor }] }
      ]
    };

    const options = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token
      },
      body: JSON.stringify([bodyData])
    };

    try {
      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);  
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      console.log(`Interés actualizado en Kommo - Asignado a: ${asesorMapping[asesor_responsable] ? asesor_responsable : 'The Open House (por defecto)'}`);
      return { success: true, message: 'Interés actualizado', asesor: asesor_responsable };
    } catch (err) {
      console.error("Error en la solicitud a Kommo:", err);
      return { success: false, message: 'Error al actualizar interés', error: err.message };
    }
  }

  async updateLeadName(lead_id, nombre_usuario) {
    try {
      // Obtener token actualizado de la base de datos
      const domain = process.env.SUBDOMINIO;
      const tokenData = await readTokenFromDB(domain);
      const token = tokenData.access_token;

      const options = {
        method: 'PATCH',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: 'Bearer ' + token
        },
        body: JSON.stringify([{
          id: Number(lead_id),
          name: nombre_usuario
        }])
      };

      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`HTTP error! status: ${response.status}, response: ${errorText}`);
        return { success: false, message: 'Error al actualizar el nombre del lead' };
      }
      
      console.log(`Nombre del lead actualizado a: ${nombre_usuario}`);
      return { success: true, message: `Nombre actualizado a ${nombre_usuario}` };
    } catch (error) {
      console.error("Error en updateLeadName:", error);
      return { success: false, message: 'Error al actualizar el nombre', error: error.message };
    }
  }


async processRequestData(request) {
    try {
        console.log('request.body:', request.body);

        const formData = request.body;
        const idLead = formData.leads.add[0].id;
        
        if (!idLead) {
            throw new Error('idLead no encontrado en los datos del formulario');
        }

        const domain = process.env.SUBDOMINIO;
        const tokenData = await readTokenFromDB(domain);
        const token = tokenData.access_token;

        const optionsGetLead = {
            method: 'get',
            headers: {
                'Accept': 'application/json',
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json',
            }
        };

        const subdominio = domain;
        const response_get = await fetch(`https://${subdominio}.kommo.com/api/v4/leads/${idLead}`, optionsGetLead);
        
        // Verificar si la respuesta es exitosa
        if (!response_get.ok) {
            console.error('Error en la petición a Kommo:', response_get.status, response_get.statusText);
            throw new Error(`Error al obtener lead de Kommo: ${response_get.status} ${response_get.statusText}`);
        }
        
        const responseBody = await response_get.json();
        console.log('Respuesta completa de Kommo:', JSON.stringify(responseBody, null, 2));

        if (!responseBody.custom_fields_values) {
            console.error('Estructura de respuesta recibida:', Object.keys(responseBody));
            throw new Error('custom_fields_values no encontrado en la respuesta. Estructura recibida: ' + Object.keys(responseBody).join(', '));
        }

        const msj_client = responseBody.custom_fields_values.find((obj) => obj.field_id === 1385359);
        let msj_client_value = msj_client?.values?.[0]?.value ?? "";
        
        const thread_id = responseBody.custom_fields_values.find((obj) => obj.field_id === 1385365);
        let thread_id_value = thread_id?.values?.[0]?.value || null;

        // Verificar si el mensaje es solo "No" o "Si" (ignorando mayúsculas/minúsculas y espacios)
        const mensajeSimple = msj_client_value?.trim().toLowerCase();
        const esMensajeSimple = mensajeSimple === "no" || mensajeSimple === "si" || mensajeSimple === "sí";
        
        // Solo añadir fecha y hora si NO es un mensaje simple
        if (!esMensajeSimple && msj_client_value && msj_client_value.trim() !== "") {
            // Obtener fecha y hora actual en horario de Guatemala (GMT-6)
            const now = new Date();
            const gmt6 = new Date(now.getTime() - (6 * 60 * 60 * 1000));
            const fechaGuatemala = `${gmt6.getFullYear()}-${String(gmt6.getMonth() + 1).padStart(2, '0')}-${String(gmt6.getDate()).padStart(2, '0')} ${String(gmt6.getHours()).padStart(2, '0')}:${String(gmt6.getMinutes()).padStart(2, '0')}:${String(gmt6.getSeconds()).padStart(2, '0')}`;
            
            // Adjuntar la fecha en una línea debajo del mensaje
            msj_client_value = `${msj_client_value}\nY la hora actual es: ${fechaGuatemala}`;
        }
        
        console.log('msj_client_value:', msj_client_value); // Log para depuración

        if (!msj_client_value || msj_client_value.trim() === "") {
            console.log('Mensaje del cliente vacío o no encontrado, derivando a ASESOR');
            await this.getInterest("ASESOR", idLead);
            const message = "No te preocupes, enseguida le envio la información";
            await this.updateLeadCustomField(idLead, message, thread_id_value || null);
            return null;
        }

        // ✅ NUEVO: Guardar el mensaje del cliente en un campo de respaldo
        // Esto te permitirá recuperarlo en caso de error
        await this.saveLastClientMessage(idLead, msj_client_value);

        if (!thread_id_value) {
            console.log('Creando un nuevo hilo');
            thread_id_value = await this.createdThread();
        }

        if (thread_id_value) {
            try {                
                const assistantId = process.env.ASSISTANT_ID_IDENTIFICAR;
                await this.createdMessage(thread_id_value, msj_client_value);
                const message = await this.getMessageStream(assistantId, thread_id_value, idLead);
                await this.updateLeadCustomField(idLead, message, thread_id_value);
            } catch (error) {
                console.error("Error procesando el thread:", error);
                await this.getInterest("ASESOR", idLead);
                const message = "No te preocupes, enseguida le envio la información";
                await this.updateLeadCustomField(idLead, message, thread_id_value);
            }
        }

        return {
            msj_client: msj_client_value,
            lead_id: idLead,
            thread_id: thread_id_value
        };

    } catch (error) {
        console.error("Error procesando los datos de la solicitud:", error);
        return null;
    }
}

// ✅ NUEVO: Método para guardar el último mensaje del cliente
async saveLastClientMessage(lead_id, message) {
    try {
        const domain = process.env.SUBDOMINIO;
        const tokenData = await readTokenFromDB(domain);
        const token = tokenData.access_token;

        // Usa un campo personalizado diferente para el respaldo
        const options = {
            method: 'PATCH',
            headers: {
                accept: 'application/json',
                'content-type': 'application/json',
                authorization: 'Bearer ' + token
            },
            body: JSON.stringify([{
                id: Number(lead_id),
                custom_fields_values: [
                    { field_id: 1385367, values: [{ value: message }] } // Campo de respaldo
                ]
            }])
        };

        const subdominio = domain;
        await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);
        console.log('✅ Último mensaje del cliente guardado como respaldo');
    } catch (error) {
        console.error('Error guardando mensaje de respaldo:', error);
        // No lanzar error, solo registrar
    }
}


  async updateLeadCustomField(lead_id, value, thread_id) {
    await authenticate();
    const domain = process.env.SUBDOMINIO;
    const tokenData = await readTokenFromDB(domain);
    const token = tokenData.access_token;
  
    // Crear un array para los campos personalizados que tengan valores válidos
    const customFieldsValues = [];
    
    // Agregar el campo value solo si no es nulo o vacío
    if (value !== null && value !== undefined && value !== '') {
      customFieldsValues.push({ field_id: 1385361, values: [{ value: value }] });
    }
    
    // Agregar el campo thread_id solo si no es nulo o vacío
    if (thread_id !== null && thread_id !== undefined && thread_id !== '') {
      customFieldsValues.push({ field_id: 1385365, values: [{ value: thread_id }] });
    }
    
    // Si no hay campos personalizados válidos, no realizar la solicitud
    if (customFieldsValues.length === 0) {
      console.log('No hay campos personalizados válidos para actualizar.');
      return { success: false, message: 'No hay campos válidos para actualizar' };
    }
  
    const options = {
      method: 'PATCH',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token
      },
      body: JSON.stringify([{
        id: Number(lead_id),
        custom_fields_values: customFieldsValues
      }])
    };
  
    try {
      const subdominio = domain;
      const response = await fetch(`https://${subdominio}.kommo.com/api/v4/leads`, options);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
  
      console.log('Campo personalizado actualizado exitosamente.');
  
      await this.launchSalesbot(lead_id, token, subdominio);
      console.log('Bot ejecutado exitosamente.');
      return { success: true, message: 'Se actualizó el lead y se ejecutó el bot' };
    } catch (err) {
      console.error("Error en la solicitud:", err);
      return { success: false, message: 'Error al actualizar el lead', error: err.message };
    }
  }

  async launchSalesbot(idLead, token, subdominio) {
    const botLaunch = JSON.stringify([{ bot_id: 62799, entity_type: 2, entity_id: idLead }]);

    const optionsPostBot = {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: botLaunch,
    };

    fetch(`https://${subdominio}.kommo.com/api/v2/salesbot/run`, optionsPostBot)
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        console.log('Respuesta del bot:', data);
      })
      .catch(error => {
        console.error('Error al ejecutar el bot:', error);
      });
  }
}

module.exports = OpenAIService;
