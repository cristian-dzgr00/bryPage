# bryPage — Tienda en línea de BryBall Importaciones

Tienda multimarca con catálogo, bolsa de compras, pago en línea con **Bold**, panel de administración y la sección de importaciones a pedido (cotizador con impuestos de la DIAN).

El diseño original de la tienda (Claude Design) está en `project/Main.dc.html`.

## Qué incluye

| Ruta | Página |
|---|---|
| `/` | Inicio: hero, marcas, categorías, nuevos ingresos, importaciones, beneficios |
| `/tienda` | Catálogo con filtros (producto, categoría, marca, talla, precio, búsqueda y orden) en la URL |
| `/producto/:slug` | Detalle con galería, tallas con stock y productos relacionados |
| `/bolsa` | Bolsa, datos de entrega y botón de pago de Bold (para pagar hay que iniciar sesión) |
| `/ingresar` | Inicio de sesión y registro de clientes |
| `/cuenta` | Cuenta del cliente: sus pedidos y sus datos de entrega |
| `/pedido/:id` | Estado del pedido al volver de Bold (se confirma con la API de Bold) |
| `/admin` | Panel del administrador (aparte de las cuentas de clientes): productos con fotos, tallas y stock; categorías por tipo de producto; pedidos; TRM |

## Arquitectura

```
bryPage/
├── packages/core      Lógica compartida: cotizador, impuestos DIAN, tipos de la tienda
├── apps/api           Express 5 + Zod + SQLite (node:sqlite)
│   └── src/
│       ├── db/            migraciones
│       ├── repositories/  productos, pedidos, ajustes
│       ├── services/      auth (scrypt + cookie firmada), bold (firma, webhook, consulta), orders
│       ├── routes/        products, orders, payments (webhook), admin, quote, leads, config
│       └── middleware/    admin (sesión + CSRF), errores, rate limit
└── apps/web           React 19 + React Router + Vite
    └── src/
        ├── pages/         Home, Shop, Product, Cart, Order, Import, admin/*
        ├── components/    Header, Footer, store/* (tarjeta, bolsa, botón Bold), secciones de importación
        └── state/         bolsa (localStorage) y configuración
```

## Seguridad

- Panel: usuarios guardados en la base (administrador y trabajadores). El primer administrador se crea con `ADMIN_EMAIL` y `ADMIN_PASSWORD`; después se manejan desde Configuración y Usuarios. Cambiar la contraseña o quitar el acceso cierra las sesiones abiertas de ese usuario. Los trabajadores no ven Usuarios ni Ajustes.
- Recuperar contraseña del panel: enlace de un solo uso que vence en 30 minutos (en la base solo se guarda su hash). Se envía por SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`); sin SMTP queda en los registros del servidor. La respuesta es la misma exista o no el correo.

- Cuentas de clientes: contraseñas con scrypt, sesión en cookie HttpOnly `bb_cliente` (SameSite=Lax, 30 días) firmada con una clave distinta a la del panel. La bolsa se guarda en la cuenta y cada pedido queda asociado al cliente.

- **Precios y stock se calculan en el servidor**: el navegador solo envía producto, talla y cantidad.
- **Firma de integridad de Bold** (SHA-256 de `orderId + monto + moneda + llave secreta`) generada solo en el servidor.
- **Webhook de Bold** verificado con HMAC-SHA256 sobre el cuerpo crudo, comparación en tiempo constante e idempotencia por evento. El stock se descuenta una sola vez, cuando el pedido queda pagado.
- **Estado del pedido** visible solo con su token secreto (va en la URL de retorno).
- **Panel**: contraseña con scrypt, cookie `HttpOnly` + `SameSite=Strict` (+ `Secure` en producción), cabecera obligatoria para cambios (CSRF), límite de intentos de ingreso.
- **Fotos**: solo JPG/PNG/WebP verificados por su firma binaria, máximo 5 MB, nombres aleatorios.
- Helmet con CSP que solo permite Bold y Google Fonts como orígenes externos.

## Uso

```bash
npm install
cp .env.example apps/api/.env   # completa ADMIN_* y BOLD_*
npm run dev                     # API :4000 + web :5173
npm test
npm run build && npm start      # producción en :4000
```

Docker:

```bash
docker build -t bryball .
docker run -d --name bryball -p 4000:4000 -v bryball-data:/app/data --env-file apps/api/.env bryball
```

Requiere Node 22.13 o superior (usa `node:sqlite`).

## Activar los pagos con Bold

1. Crea la cuenta en [bold.co](https://bold.co) y entra a **Integraciones → Botón de pagos → Llaves**.
2. Copia la **llave de identidad** en `BOLD_API_KEY` y la **llave secreta** en `BOLD_SECRET_KEY`.
3. Para probar usa las llaves de pruebas y `BOLD_TEST_MODE=true`.
4. En el panel de Bold configura el webhook a `https://TU-DOMINIO/api/payments/bold/webhook`.
5. Define `PUBLIC_URL` con tu dominio (con HTTPS).

Sin llaves, la bolsa ofrece hacer el pedido por WhatsApp.

**Moneda:** los precios se muestran en dólares y Bold cobra en pesos con la TRM que configures en el panel (Bold exige montos enteros).

## Pendiente por definir

- Costo y forma del envío dentro de Colombia (hoy el total es el valor de los productos y la entrega se coordina después del pago).
- Correo e Instagram/TikTok reales (en `apps/web/src/content/site.ts`).
- Políticas de cambios, devoluciones y privacidad.
