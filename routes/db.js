const express = require('express');
const router = express.Router();
const sql = require('mssql');

// Store de conexiones activas por sesión (en producción usar Redis o similar)
const connections = {};

// POST /api/conectar — recibe credenciales y prueba la conexión
router.post('/conectar', async (req, res) => {
  const { server, database, user, password, port, sessionId } = req.body;

  if (!server || !database || !user || !password || !sessionId) {
    return res.status(400).json({ error: 'Faltan datos de conexión' });
  }

  const config = {
    user,
    password,
    server,
    database,
    port: parseInt(port) || 1433,
    options: {
      encrypt: true,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
    connectionTimeout: 15000,
    requestTimeout: 30000,
  };

  try {
    // Cerrar conexión previa si existe
    if (connections[sessionId]) {
      try { await connections[sessionId].close(); } catch (_) {}
    }

    const pool = await sql.connect(config);
    connections[sessionId] = pool;

    res.json({ ok: true, message: 'Conexión exitosa', database, server });
  } catch (err) {
    res.status(500).json({ error: `Error de conexión: ${err.message}` });
  }
});

// POST /api/desconectar
router.post('/desconectar', async (req, res) => {
  const { sessionId } = req.body;
  if (connections[sessionId]) {
    try { await connections[sessionId].close(); } catch (_) {}
    delete connections[sessionId];
  }
  res.json({ ok: true });
});

module.exports = router;
module.exports.connections = connections;
