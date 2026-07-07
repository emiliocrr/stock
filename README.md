# StockQuery — Consulta de Stock y Ventas ERP

Aplicación web para consultar productos, stock y últimas ventas desde un ERP con SQL Server.

## Estructura

```
stock-app/
├── server.js           # Servidor Express principal
├── routes/
│   ├── db.js           # Conexión dinámica a SQL Server
│   ├── productos.js    # API: productos y stock (MAEPR / MAEST)
│   └── ventas.js       # API: últimas ventas (MAEEDO / MAEDDO)
├── public/
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── package.json
```

## Requisitos

- Node.js 18+
- SQL Server accesible desde internet (para Render)

## Ejecutar localmente

```bash
npm install
npm start
# Abrir http://localhost:3000
```

## Deploy en Render

1. Sube este repositorio a GitHub
2. En [render.com](https://render.com) → **New Web Service**
3. Conecta tu repositorio de GitHub
4. Configura:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Deploy → obtendrás una URL pública

## Uso

1. Abre la app → ingresa los datos de conexión a tu SQL Server:
   - Servidor (IP o nombre)
   - Puerto (por defecto 1433)
   - Empresa (campo EMPRESA de las tablas, ej: `01`)
   - Base de datos
   - Usuario y contraseña

2. Busca productos por código o nombre

3. Haz clic en **Ver detalle** para ver:
   - Cards de stock (físico, disponible, tránsito, precios)
   - Últimas ventas con fecha, cliente, cantidades y precios

## Notas

- El SQL Server debe ser accesible desde los servidores de Render (internet)
- Si tu SQL Server está en red local, necesitarás VPN o exponer el puerto 1433
- Las consultas usan `WITH (NOLOCK)` para no bloquear el ERP
