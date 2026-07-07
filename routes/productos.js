const express = require('express');
const router = express.Router();
const sql = require('mssql');
const { connections } = require('./db');

// GET /api/listas?sessionId=xxx&empresa=01
router.get('/listas', async (req, res) => {
  const { sessionId, empresa = '01' } = req.query;
  const pool = connections[sessionId];
  if (!pool) return res.status(401).json({ error: 'Sin conexión activa.' });

  try {
    const query = `
      SELECT DISTINCT p.KOLT, ISNULL(t.NOKOLT, '') AS NOKOLT
      FROM TABPRE p WITH (NOLOCK)
      LEFT JOIN TABPP t WITH (NOLOCK) ON t.KOLT = p.KOLT
      WHERE p.KOLT LIKE '%P'
      ORDER BY p.KOLT
    `;
    const request = pool.request();
    const result = await request.query(query);
    res.json({ ok: true, data: result.recordset.map(r => ({ kolt: r.KOLT.trim(), nombre: r.NOKOLT.trim() })) });
  } catch (err) {
    res.status(500).json({ error: `Error cargando listas: ${err.message}` });
  }
});

// GET /api/productos?sessionId=xxx&buscar=texto&empresa=01&lista=01P
router.get('/productos', async (req, res) => {
  const { sessionId, buscar, empresa = '01', lista = '' } = req.query;

  const pool = connections[sessionId];
  if (!pool) return res.status(401).json({ error: 'Sin conexión activa. Conéctate primero.' });

  try {
    const buscarClean = (buscar || '').trim();
    const filtro = buscarClean
      ? `AND (RTRIM(LTRIM(MAEPR.KOPR)) LIKE @buscar OR UPPER(MAEPR.NOKOPR) LIKE @buscar)`
      : '';

    const joinPrecio = lista
  ? `LEFT JOIN TABPRE WITH (NOLOCK)
       ON TABPRE.KOPR = MAEPR.KOPR
       AND TABPRE.KOLT = @lista`
  : '';

    const campoPrecio = lista
      ? `TABPRE.PP01UD AS precio_u1, TABPRE.PP02UD AS precio_u2,`
      : `NULL AS precio_u1, NULL AS precio_u2,`;

    const query = `
      SELECT TOP 50
        MAEPR.KOPR        AS codigo,
        MAEPR.NOKOPR      AS nombre,
        MAEPR.TIPR        AS tipo,
        MAEPR.UD01PR      AS unidad1,
        MAEPR.UD02PR      AS unidad2,
        MAEPR.STFI1       AS stock_fisico_u1,
        MAEPR.STOCNV1     AS stock_comprometido_u1,
        MAEPR.STOCNV1C    AS stock_pedido_u1,
        (MAEPR.STFI1 - COALESCE(MAEPR.STOCNV1,0) + COALESCE(MAEPR.STOCNV1C,0)) AS stock_teorico_u1,
        MAEPR.STFI2       AS stock_fisico_u2,
        MAEPR.STOCNV2     AS stock_comprometido_u2,
        MAEPR.STOCNV2C    AS stock_pedido_u2,
        (MAEPR.STFI2 - COALESCE(MAEPR.STOCNV2,0) + COALESCE(MAEPR.STOCNV2C,0)) AS stock_teorico_u2,
        ${campoPrecio}
        MAEPR.PRESDEPRO1  AS precio_proveedor_1
      FROM MAEPR WITH (NOLOCK)
      LEFT JOIN MAEPREM WITH (NOLOCK)
        ON MAEPREM.KOPR = MAEPR.KOPR
        AND MAEPREM.EMPRESA = @empresa
      ${joinPrecio}
      WHERE MAEPR.ATPR <> 'OCU'
        AND MAEPR.TIPR <> 'SSN'
        ${filtro}
      ORDER BY MAEPR.KOPR
      OPTION (FAST 50)
    `;

    const request = pool.request();
    request.input('empresa', sql.VarChar(2), empresa);
    if (lista) request.input('lista', sql.VarChar(10), lista.trim());
    if (buscarClean) {
      request.input('buscar', sql.VarChar(100), `%${buscarClean.toUpperCase()}%`);
    }

    const result = await request.query(query);
    res.json({ ok: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ error: `Error en consulta: ${err.message}` });
  }
});

// GET /api/producto/:codigo/stock?sessionId=xxx&empresa=01
router.get('/producto/:codigo/stock', async (req, res) => {
  const { sessionId, empresa = '01' } = req.query;
  const { codigo } = req.params;

  const pool = connections[sessionId];
  if (!pool) return res.status(401).json({ error: 'Sin conexión activa.' });

  try {
    const query = `
      SELECT
        MAEST.*,
        TABBOPR.STMIPR,
        TABBOPR.STMAPR,
        TABBOPR.DATOSUBIC
      FROM MAEST WITH (NOLOCK)
      LEFT JOIN TABBOPR WITH (NOLOCK)
        ON MAEST.KOSU = TABBOPR.KOSU
        AND MAEST.KOBO = TABBOPR.KOBO
        AND MAEST.KOPR = TABBOPR.KOPR
      WHERE MAEST.KOPR = @kopr
        AND MAEST.EMPRESA = @empresa
    `;

    const request = pool.request();
    request.input('kopr', sql.VarChar(50), codigo.trim());
    request.input('empresa', sql.VarChar(2), empresa);

    const result = await request.query(query);
    res.json({ ok: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ error: `Error en consulta stock: ${err.message}` });
  }
});

module.exports = router;
