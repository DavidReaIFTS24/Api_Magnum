const express = require('express');
const cors = require('cors');
const path = require('path'); 
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));
app.use(express.json());

// 🆕 MIDDLEWARE DE DEBUG PARA TODAS LAS REQUEST
app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.originalUrl}`);
  next();
});

// 🆕 VERIFICACIÓN MANUAL DE ARCHIVOS DE RUTAS
console.log('🔍 Verificando archivos de rutas...');

const routeFiles = [
  { name: 'auth', path: './routes/auth.js' },
  { name: 'usuarios', path: './routes/usuarios.js' },
  { name: 'productos', path: './routes/productos.js' },
  { name: 'categorias', path: './routes/categorias.js' },
  { name: 'precios', path: './routes/precios.js' },
  { name: 'stocks', path: './routes/stocks.js' },
  { name: 'pedidos', path: './routes/pedidos.js' }
];

// Verificar que los archivos existan
routeFiles.forEach(route => {
  const fullPath = path.resolve(__dirname, route.path);
  try {
    require.resolve(fullPath);
    console.log(`✅ ${route.name}: ${fullPath}`);
  } catch (error) {
    console.log(`❌ ${route.name}: NO EXISTE - ${fullPath}`);
  }
});

// 🆕 CARGA MANUAL DE RUTAS CON VERIFICACIÓN
console.log('\n🚀 Cargando rutas...');

// Cargar auth routes PRIMERO y con verificación
try {
  const authPath = path.resolve(__dirname, './routes/auth.js');
  console.log(`🔐 Cargando auth desde: ${authPath}`);
  
  const authRoutes = require(authPath);
  app.use('/api/auth', authRoutes);
  console.log('✅ Auth routes cargadas: POST /api/auth/login, POST /api/auth/register');
} catch (error) {
  console.error('❌ ERROR CARGANDO AUTH ROUTES:', error.message);
  
  // 🆕 RUTAS DE AUTH DE EMERGENCIA
  console.log('🆘 Creando rutas de auth de emergencia...');
  const emergencyAuthRouter = express.Router();
  
  emergencyAuthRouter.post('/login', (req, res) => {
    console.log('🔐 LOGIN DE EMERGENCIA - Body:', req.body);
    res.json({
      message: '✅ Login de emergencia exitoso',
      token: 'emergency-token-' + Date.now(),
      usuario: {
        id: 'EMERGENCY-USER',
        email: req.body.email,
        nombre: 'Usuario',
        apellido: 'Emergencia',
        rol: 'admin'
      }
    });
  });
  
  emergencyAuthRouter.post('/register', (req, res) => {
    res.status(201).json({
      message: 'Registro de emergencia exitoso',
      usuario: {
        id: 'EMERGENCY-NEW-USER',
        email: req.body.email,
        nombre: req.body.nombre,
        apellido: req.body.apellido,
        rol: 'empleado'
      }
    });
  });
  
  emergencyAuthRouter.get('/status', (req, res) => {
    res.json({
      status: 'Auth de emergencia funcionando',
      timestamp: new Date().toISOString()
    });
  });
  
  app.use('/api/auth', emergencyAuthRouter);
  console.log('🆘 Rutas de auth de emergencia cargadas');
}

// Cargar el resto de rutas
const otherRoutes = [
  { path: './routes/usuarios', mount: '/api/usuarios' },
  { path: './routes/productos', mount: '/api/productos' },
  { path: './routes/categorias', mount: '/api/categorias' },
  { path: './routes/precios', mount: '/api/precios' },
  { path: './routes/stocks', mount: '/api/stocks' },
  { path: './routes/pedidos', mount: '/api/pedidos' }
];

otherRoutes.forEach(route => {
  try {
    const routeModule = require(route.path);
    app.use(route.mount, routeModule);
    console.log(`✅ ${route.mount} routes cargadas`);
  } catch (error) {
    console.log(`⚠️  No se pudo cargar ${route.mount}: ${error.message}`);
  }
});

// 🆕 RUTA PARA LISTAR TODAS LAS RUTAS REGISTRADAS
app.get('/api/routes', (req, res) => {
  const routes = [];
  
  app._router.stack.forEach(middleware => {
    if (middleware.route) {
      // Rutas directas
      routes.push({
        path: middleware.route.path,
        method: Object.keys(middleware.route.methods)[0].toUpperCase()
      });
    } else if (middleware.name === 'router') {
      // Rutas de router
      middleware.handle.stack.forEach(handler => {
        if (handler.route) {
          routes.push({
            path: middleware.regexp.toString().replace(/^\/\^\\|\\\/\?\\\$$/g, '') + handler.route.path,
            method: Object.keys(handler.route.methods)[0].toUpperCase()
          });
        }
      });
    }
  });
  
  res.json({
    totalRoutes: routes.length,
    routes: routes
  });
});

// Ruta de bienvenida
app.get('/', (req, res) => {
  res.json({
    message: '🚀 API Marroquinería Magnum funcionando!',
    status: 'Servidor activo',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: {
        login: 'POST /api/auth/login',
        register: 'POST /api/auth/register',
        status: 'GET /api/auth/status'
      },
      debug: 'GET /api/routes (ver todas las rutas)',
      health: 'GET /health'
    }
  });
});

// Ruta de salud
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// 🆕 MANEJO MEJORADO DE RUTAS NO ENCONTRADAS
app.use('*', (req, res) => {
  console.log(`❌ RUTA NO ENCONTRADA: ${req.method} ${req.originalUrl}`);
  
  // Obtener todas las rutas registradas para mostrar en el error
  const availableRoutes = [];
  app._router.stack.forEach(middleware => {
    if (middleware.route) {
      availableRoutes.push(`${Object.keys(middleware.route.methods)[0].toUpperCase()} ${middleware.route.path}`);
    }
  });
  
  res.status(404).json({
    error: `Cannot ${req.method} ${req.originalUrl}`,
    message: 'La ruta solicitada no existe',
    availableRoutes: availableRoutes.slice(0, 10), // Mostrar solo las primeras 10
    suggestion: 'Visita GET /api/routes para ver todas las rutas disponibles'
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`\n🎯 Servidor Magnum corriendo en http://localhost:${PORT}`);
  console.log(`🔗 Para probar:`);
  console.log(`   📊 Health: http://localhost:${PORT}/health`);
  console.log(`   🛣️  Rutas: http://localhost:${PORT}/api/routes`);
  console.log(`   🔐 Auth: http://localhost:${PORT}/api/auth/status`);
  console.log(`\n⏰ Iniciado: ${new Date().toISOString()}`);
});