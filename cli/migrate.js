#!/usr/bin/env node

/**
 * CLI para migrar proyectos antiguos al framework
 * Uso: npx oh-migrate --from ./old-project
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const projectPath = args[args.indexOf('--from') + 1] || process.cwd();

console.log('\n🔄 Open Home AI Toolkit - Migración de Proyecto\n');
console.log(`📁 Proyecto: ${projectPath}\n`);

// Verificar si el proyecto existe
if (!fs.existsSync(projectPath)) {
  console.error('❌ Error: El proyecto no existe');
  process.exit(1);
}

console.log('🔍 Analizando proyecto...\n');

// Buscar archivos relevantes
const servicesToMigrate = [
  { old: 'src/services/openaiService.js', new: '@open-home/ai-toolkit/OpenAIService' },
  { old: 'src/services/refreshTokenKommo.js', new: '@open-home/ai-toolkit/KommoAuthService' },
  { old: 'src/utils/index.js', new: '@open-home/ai-toolkit/utils' }
];

console.log('📦 Archivos detectados para migración:\n');

servicesToMigrate.forEach(service => {
  const fullPath = path.join(projectPath, service.old);
  if (fs.existsSync(fullPath)) {
    console.log(`  ✓ ${service.old}`);
    console.log(`    → ${service.new}`);
  }
});

console.log('\n📋 Pasos recomendados:\n');
console.log('1. Instalar el framework:');
console.log('   npm install @open-home/ai-toolkit\n');

console.log('2. Reemplazar imports en tus controladores:');
console.log('   // Antes:');
console.log('   const OpenAIService = require("./services/openaiService");\n');
console.log('   // Después:');
console.log('   const { OpenAIService } = require("@open-home/ai-toolkit");\n');

console.log('3. Actualizar configuración en .env (si es necesario)\n');

console.log('4. Eliminar archivos antiguos después de verificar que todo funciona\n');

console.log('💡 Para más información, visita la documentación del framework\n');
