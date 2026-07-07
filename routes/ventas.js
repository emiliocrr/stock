const express = require('express');
const router = express.Router();
const sql = require('mssql');
const { connections } = require('./db');

// GET /api/producto/:codigo/ventas?sessionId=xxx&empresa=01&dias=90
router.get('/producto/:codigo/ventas', async (req, res) => {
  const { sessionId, empresa = '01', dias = 90 } = req.query;
  const { codigo } = req.params;

  const pool = connections[sessionId];
  if (!pool) return res.status(401).json({ error: 'Sin conexión activa.' });

  try {
    const query = `
      SELECT TOP 50
        EDO.TIDO          AS tipo_documento,
        EDO.NUDO          AS numero_documento,
        EDO.FEEMDO        AS fecha_emision,
        EDO.ENDO          AS codigo_cliente,
        MAEEN.NOKOEN      AS nombre_cliente,
        DDO.NULIDO        AS linea,
        DDO.KOPRCT        AS codigo_producto,
        DDO.CAPRCO1       AS cantidad_u1,
        DDO.CAPRCO2       AS cantidad_u2,
        DDO.VANELI        AS valor_neto_linea,
        DDO.VABRLI        AS valor_bruto_linea,
        DDO.PPPRNE        AS precio_neto_unitario,
        DDO.PPPRBR        AS precio_bruto_unitario,
        DDO.UD01PR        AS unidad1,
        DDO.UD02PR        AS unidad2,
        EDO.SUENDO        AS sucursal_cliente,
        EDO.MODO          AS moneda,
        EDO.TAMODO        AS tipo_cambio,
        EDO.ESDO          AS estado_doc,
        DDO.KOLTPR        AS lista_precio
      FROM MAEEDO EDO WITH (NOLOCK)
      INNER JOIN MAEDDO DDO WITH (NOLOCK)
        ON EDO.IDMAEEDO = DDO.IDMAEEDO
        AND DDO.LILG NOT IN ('GR','IM')
      LEFT JOIN MAEEN WITH (NOLOCK)
        ON MAEEN.KOEN = EDO.ENDO
        AND MAEEN.SUEN = EDO.SUENDO
      WHERE EDO.EMPRESA = @empresa
        AND DDO.KOPRCT = @kopr
        AND EDO.TIDO IN ('FCV','FDV','FVL','FVT','FVX','FYV','BLV','BSV')
        AND EDO.FEEMDO >= DATEADD(DAY, -@dias, GETDATE())
        AND EDO.NUDONODEFI = 0
        AND EDO.ESDO <> 'N'
        AND DDO.PRCT = 0
      ORDER BY EDO.FEEMDO DESC
      OPTION (FAST 50)
    `;

    const request = pool.request();
    request.input('empresa', sql.VarChar(2), empresa);
    request.input('kopr', sql.VarChar(50), codigo.trim());
    request.input('dias', sql.Int, parseInt(dias));

    const result = await request.query(query);
    res.json({ ok: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ error: `Error en consulta ventas: ${err.message}` });
  }
});

module.exports = router;
