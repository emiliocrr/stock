const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');

router.post('/login', (req, res) => {
  const { usuario, clave } = req.body;
  const validUser = process.env.APP_USER;
  const validPass = process.env.APP_PASS;

  if (!usuario || !clave || usuario !== validUser || clave !== validPass) {
    return res.status(401).json({ ok: false, error: 'Usuario o clave incorrectos.' });
  }

  const token = jwt.sign({ usuario }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ ok: true, token });
});

module.exports = router;
