const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const authMiddleware = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Login (público)
app.use('/api', require('./routes/auth'));

// Rutas protegidas
app.use('/api', authMiddleware);
app.use('/api', require('./routes/db'));
app.use('/api', require('./routes/productos'));
app.use('/api', require('./routes/ventas'));
app.use('/api', require('./routes/rotacion'));

// Fallback al frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
