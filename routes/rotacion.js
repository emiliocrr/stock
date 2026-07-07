const express = require('express');
const router  = express.Router();
const sql     = require('mssql');
const { connections } = require('./db');

// GET /api/rotacion?sessionId=xxx&empresa=01&dias=60&umbral=10
router.get('/rotacion', async (req, res) => {
  const { sessionId, empresa = '01', dias = 60, umbral, ventaMin, stockMin, stockMax } = req.query;
  const pool = connections[sessionId];
  if (!pool) return res.status(401).json({ error: 'Sin conexión activa.' });

  const filtroVentaMin = ventaMin !== '' && ventaMin != null ? 'AND COALESCE(V.total_vendido, 0) >= @ventaMin' : '';
  const filtroVentaMax = umbral   !== '' && umbral   != null ? 'AND COALESCE(V.total_vendido, 0) <= @umbral'   : '';
  const filtroStockMin = stockMin !== '' && stockMin != null ? 'AND MAEPR.STFI1 >= @stockMin' : '';
  const filtroStockMax = stockMax !== '' && stockMax != null ? 'AND MAEPR.STFI1 <= @stockMax' : '';

  try {
    const query = `
      SELECT TOP 200
        MAEPR.KOPR                        AS codigo,
        RTRIM(MAEPR.NOKOPR)               AS nombre,
        MAEPR.UD01PR                      AS unidad1,
        MAEPR.UD02PR                      AS unidad2,
        MAEPR.STFI1                       AS stock_fisico_u1,
        (MAEPR.STFI1 - COALESCE(MAEPR.STOCNV1,0) + COALESCE(MAEPR.STOCNV1C,0)) AS stock_teorico_u1,
        COALESCE(V.total_vendido, 0)      AS total_vendido,
        V.ultima_venta
      FROM MAEPR WITH (NOLOCK)
      INNER JOIN MAEPREM WITH (NOLOCK)
        ON MAEPREM.KOPR = MAEPR.KOPR
        AND MAEPREM.EMPRESA = @empresa
      LEFT JOIN (
        SELECT
          DDO.KOPRCT              AS kopr,
          SUM(DDO.CAPRCO1)        AS total_vendido,
          MAX(EDO.FEEMDO)         AS ultima_venta
        FROM MAEEDO EDO WITH (NOLOCK)
        INNER JOIN MAEDDO DDO WITH (NOLOCK)
          ON EDO.IDMAEEDO = DDO.IDMAEEDO
          AND DDO.LILG NOT IN ('GR','IM')
          AND DDO.PRCT = 0
        WHERE EDO.EMPRESA = @empresa
          AND EDO.TIDO IN ('FCV','FDV','FVL','FVT','FVX','FYV','BLV','BSV')
          AND EDO.FEEMDO >= DATEADD(DAY, -@dias, GETDATE())
          AND EDO.NUDONODEFI = 0
          AND EDO.ESDO <> 'N'
        GROUP BY DDO.KOPRCT
      ) V ON V.kopr = MAEPR.KOPR
      WHERE MAEPR.STFI1 > 0
        ${filtroVentaMin}
        ${filtroVentaMax}
        ${filtroStockMin}
        ${filtroStockMax}
      ORDER BY COALESCE(V.total_vendido, 0) ASC, MAEPR.STFI1 DESC
      OPTION (FAST 200)
    `;

    const request = pool.request();
    request.input('empresa', sql.VarChar(2), empresa);
    request.input('dias',    sql.Int,        parseInt(dias));
    if (filtroVentaMin) request.input('ventaMin', sql.Decimal(18,2), parseFloat(ventaMin));
    if (filtroVentaMax) request.input('umbral',   sql.Decimal(18,2), parseFloat(umbral));
    if (filtroStockMin) request.input('stockMin', sql.Decimal(18,2), parseFloat(stockMin));
    if (filtroStockMax) request.input('stockMax', sql.Decimal(18,2), parseFloat(stockMax));

    const result = await request.query(query);
    res.json({ ok: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ error: `Error en consulta rotación: ${err.message}` });
  }
});

module.exports = router;
