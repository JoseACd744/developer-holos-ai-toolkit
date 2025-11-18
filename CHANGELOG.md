# Changelog

Todos los cambios notables de este proyecto serán documentados en este archivo.

## [1.0.0] - 2025-11-18

### Añadido
- ✨ **OpenAIService** - Servicio completo para OpenAI Assistants
  - Manejo de threads, mensajes y streaming
  - Sistema de tool handlers personalizable
  - Espera automática de ejecuciones activas
  - Retry automático en envío de tool outputs

- ✨ **KommoAuthService** - Autenticación automática con Kommo CRM
  - Refresh automático de tokens
  - Verificación de validez de tokens
  - Persistencia opcional en base de datos
  - Peticiones autenticadas con retry automático

- ✨ **ThreadManager** - Gestión de threads con cache
  - Cache LRU para threads activos
  - Asociación thread-entidad
  - Operaciones CRUD de threads
  - Listado de mensajes

- ✨ **SchedulerService** - Sistema de tareas programadas
  - Tareas diarias a hora específica
  - Tareas por intervalo
  - Ejecución manual de tareas
  - Gestión de múltiples tareas

- ✨ **CLI Tools**
  - `oh-migrate` - Migración de proyectos antiguos
  - `oh-extract` - Extracción de servicios individuales

- 📚 Documentación completa
  - README con ejemplos
  - Guía de migración
  - Ejemplos de uso completos
  - API documentation

### Características Técnicas
- Soporte para Sequelize (persistencia tokens)
- Compatible con Express.js
- Manejo robusto de errores
- Logging detallado
- TypeScript-friendly (exports limpios)
