# Guía de Inicio Rápido

## 🚀 Configuración del Proyecto

### 1. Clonar o iniciar proyecto

```bash
git clone https://github.com/Developer-Holos/developer-holos-toolkit.git
cd developer-holos-toolkit
npm install
```

### 2. Uso Local (sin publicar)

Para usar este toolkit en tus proyectos sin publicarlo a NPM:

```bash
# En este proyecto
cd c:\Users\JOSE\Documents\GitHub\open-home-ai-toolkit
npm link

# En tus otros proyectos
cd tu-proyecto
npm link developer-holos-toolkit
```

### 3. Publicar a NPM

#### A. NPM Público (Recomendado)

```bash
# Login a NPM
npm login

# Publicar
npm publish --access public
```

#### B. GitHub Packages

```bash
# Agregar .npmrc en la raíz del proyecto
echo "@developer-holos:registry=https://npm.pkg.github.com" > .npmrc

# Login a GitHub Packages
npm login --registry=https://npm.pkg.github.com

# Publicar
npm publish
```

### 4. Crear nuevo proyecto usando el toolkit

```bash
mkdir mi-proyecto-nuevo
cd mi-proyecto-nuevo
npm init -y
npm install developer-holos-toolkit
```

Crear `index.js`:

```javascript
const { OpenAIService, KommoAuthService } = require('developer-holos-toolkit');

const ai = new OpenAIService({
  apiKey: process.env.OPENAI_API_KEY,
  assistantId: process.env.ASSISTANT_ID
});

const kommo = new KommoAuthService({
  domain: process.env.SUBDOMINIO,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.CLIENT_REDIRECT_URI
});

// Tu código aquí...
```

## 📝 Migrar proyecto existente

```bash
# Opción 1: Usar CLI
npx dh-migrate --from ./mi-proyecto-viejo

# Opción 2: Manual
cd mi-proyecto-viejo
npm install developer-holos-toolkit

# Luego reemplazar imports según documentación
```

## 🧪 Probar el toolkit

```bash
# Probar CLI
node cli/migrate.js --from ../mi-proyecto
node cli/extract.js --service openai

# Ejecutar ejemplo
node examples/usage-example.js
```

## 🔄 Actualizar versión

```bash
# Cambio menor (bug fixes)
npm version patch    # 1.0.0 -> 1.0.1

# Nueva funcionalidad
npm version minor    # 1.0.0 -> 1.1.0

# Breaking changes
npm version major    # 1.0.0 -> 2.0.0

# Publicar
git push && git push --tags
npm publish
```

## 📦 Estructura del proyecto

```
developer-holos-toolkit/
├── core/                      # Servicios principales
│   ├── OpenAIService.js
│   ├── KommoAuthService.js
│   ├── ThreadManager.js
│   └── SchedulerService.js
├── utils/                     # Utilidades
│   └── openai-helpers.js
├── cli/                       # Herramientas CLI
│   ├── migrate.js
│   └── extract.js
├── examples/                  # Ejemplos de uso
│   └── usage-example.js
├── index.js                   # Punto de entrada
├── package.json
├── README.md
├── MIGRATION.md
├── CHANGELOG.md
├── .gitignore
└── .npmignore
```

## 💡 Tips

### Desarrollo Local

```bash
# Watch mode (si agregas scripts de build)
npm run dev

# Probar cambios en otro proyecto sin re-publicar
npm link
cd ../otro-proyecto
npm link developer-holos-toolkit
```

### Antes de publicar

1. ✅ Actualizar `CHANGELOG.md`
2. ✅ Actualizar version en `package.json`
3. ✅ Commit y push
4. ✅ `npm publish`
5. ✅ Crear release en GitHub

### Instalar en proyecto nuevo

```bash
# Desde NPM (después de publicar)
npm install developer-holos-toolkit

# Desde GitHub
npm install github:Developer-Holos/developer-holos-toolkit

# Local (desarrollo)
npm link developer-holos-toolkit
```

## 🐛 Troubleshooting

### Error: Cannot find module

```bash
# Reinstalar dependencias
rm -rf node_modules package-lock.json
npm install
```

### Error al publicar

```bash
# Verificar login
npm whoami

# Re-login
npm logout
npm login
```

### Conflictos de versión

```bash
# Limpiar cache de NPM
npm cache clean --force
```

## 📞 Siguiente paso

1. ✅ El toolkit está listo en: `c:\Users\JOSE\Documents\GitHub\open-home-ai-toolkit`
2. Puedes usar `npm link` para probarlo localmente
3. O publicarlo a NPM con `npm publish --access public`

## 🎯 Usar en tus proyectos

En cualquier proyecto (por ejemplo, `open-home-server`):

```bash
cd c:\Users\JOSE\Documents\GitHub\tu-proyecto
npm link developer-holos-toolkit
```

Luego actualizar imports:

```javascript
// Antes
const OpenAIService = require('./services/openaiService');

// Después
const { OpenAIService } = require('developer-holos-toolkit');
```
