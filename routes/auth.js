const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/usuarioModel');

const router = express.Router();

console.log('🔐 Inicializando rutas de Auth...');

// Ruta de estado
router.get('/status', (req, res) => {
  res.json({
    status: 'Auth routes funcionando',
    message: 'El servidor de autenticación está activo',
    timestamp: new Date().toISOString()
  });
});

// Login
router.post('/login', async (req, res) => {
  try {
    console.log('🔐 LOGIN recibido:', req.body);
    
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email y password son requeridos.'
      });
    }

    const usuario = await Usuario.findByEmail(email);
    if (!usuario) {
      return res.status(401).json({
        error: 'Credenciales inválidas.'
      });
    }

    if (!usuario.activo) {
      return res.status(401).json({
        error: 'Usuario inactivo.'
      });
    }

    const isValidPassword = await bcrypt.compare(password, usuario.password);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Credenciales inválidas.'
      });
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        email: usuario.email,
        rol: usuario.rol,
        nombre: usuario.nombre
      },
      process.env.JWT_SECRET || 'fallback-secret',
      { expiresIn: '8h' }
    );

    console.log('✅ LOGIN EXITOSO para:', email);

    res.json({
      message: 'Login exitoso',
      token,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        rol: usuario.rol
      }
    });

  } catch (error) {
    console.error('❌ ERROR en login:', error);
    res.status(500).json({
      error: 'Error interno del servidor.'
    });
  }
});

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, nombre, apellido, rol } = req.body;

    if (!email || !password || !nombre) {
      return res.status(400).json({
        error: 'Email, password y nombre son requeridos.'
      });
    }

    const usuarioExistente = await Usuario.findByEmail(email);
    if (usuarioExistente) {
      return res.status(409).json({
        error: 'El email ya está registrado.'
      });
    }

    const usuario = new Usuario({
      email, password, nombre, apellido,
      rol: rol || 'empleado'
    });

    const usuarioCreado = await usuario.save();
    const { password: _, ...usuarioRespuesta } = usuarioCreado;

    res.status(201).json({
      message: 'Usuario registrado exitosamente',
      usuario: usuarioRespuesta
    });

  } catch (error) {
    console.error('❌ ERROR en registro:', error);
    res.status(500).json({
      error: 'Error interno del servidor.'
    });
  }
});

console.log('✅ Auth routes configuradas:');
console.log('   GET  /api/auth/status');
console.log('   POST /api/auth/login');
console.log('   POST /api/auth/register');

module.exports = router;