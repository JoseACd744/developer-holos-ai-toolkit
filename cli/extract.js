#!/usr/bin/env node

/**
 * CLI para extraer componentes del framework desde un proyecto existente
 * Uso: npx oh-extract --service openai --output ./my-custom-service.js
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const serviceType = args[args.indexOf('--service') + 1];
const outputPath = args[args.indexOf('--output') + 1];

console.log('\n📤 Open Home AI Toolkit - Extractor de Servicios\n');

if (!serviceType) {
  console.log('Servicios disponibles:\n');
  console.log('  • openai      - OpenAIService completo');
  console.log('  • kommo       - KommoAuthService completo');
  console.log('  • threads     - ThreadManager');
  console.log('  • scheduler   - SchedulerService');
  console.log('  • utils       - Utilidades OpenAI\n');
  console.log('Uso: npx oh-extract --service <nombre> --output <archivo.js>\n');
  process.exit(0);
}

const serviceMap = {
  'openai': 'core/OpenAIService.js',
  'kommo': 'core/KommoAuthService.js',
  'threads': 'core/ThreadManager.js',
  'scheduler': 'core/SchedulerService.js',
  'utils': 'utils/openai-helpers.js'
};

const sourceFile = serviceMap[serviceType];

if (!sourceFile) {
  console.error(`❌ Servicio "${serviceType}" no encontrado`);
  process.exit(1);
}

const frameworkPath = path.join(__dirname, '..', sourceFile);

if (!fs.existsSync(frameworkPath)) {
  console.error(`❌ Archivo fuente no encontrado: ${frameworkPath}`);
  process.exit(1);
}

if (outputPath) {
  const content = fs.readFileSync(frameworkPath, 'utf-8');
  fs.writeFileSync(outputPath, content);
  console.log(`✓ Servicio extraído a: ${outputPath}\n`);
} else {
  console.log(`📄 Contenido del servicio "${serviceType}":\n`);
  console.log('─'.repeat(60));
  const content = fs.readFileSync(frameworkPath, 'utf-8');
  console.log(content);
  console.log('─'.repeat(60) + '\n');
}
