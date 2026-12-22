# Zapp

> Marketplace de servicios del hogar que conecta **clientes** con **profesionales** (plomeros, electricistas, gasistas, cerrajeros y más). Es una app **para celular**: se usa desde el navegador del teléfono, se instala como **PWA** o como **app Android**.

Zapp son tres proyectos que comparten la misma base de datos:

| Proyecto | Qué es | Dirección |
|---|---|---|
| **App** (este repositorio, `zapp-pwa`) | Para clientes y profesionales: publicar trabajos, presupuestar, pagar con MercadoPago, chatear y calificar. | `<completar>` |
| **Backoffice** (`zapp-backoffice`) | Panel del equipo de Zapp: usuarios, acreditaciones, denuncias, retiros, pagos y Premium. | `<completar>` |
| **Landing** (`zapp_landing`) | Página de presentación, que lleva a registrarse o a instalar la app. | `<completar>` |

Mientras no estén publicados, los tres se corren en local (ver [Levantar la app](#1-levantar-la-app)).

---

## 📑 Índice

1. [Guía para probarlo](#-guía-para-probarlo)
   1. [Levantar la app](#1-levantar-la-app)
   2. [Cuentas de prueba](#2-cuentas-de-prueba)
   3. [Pagar con MercadoPago](#3-pagar-con-mercadopago)
   4. [Recorrido sugerido](#4-recorrido-sugerido)
   5. [A tener en cuenta](#5-a-tener-en-cuenta)
2. [De qué se trata](#-de-qué-se-trata)
3. [Funcionalidades](#-funcionalidades)
4. [Cómo está armado](#-cómo-está-armado)
5. [App Android](#-app-android)
6. [Notas para desarrollo](#️-notas-para-desarrollo)

---

## 🧭 Guía para probarlo

### 1. Levantar la app

Requiere **Node.js 20 o más nuevo** y npm.

```bash
npm install
npm run dev
```

Se abre en **http://localhost:5173**. No hay que configurar nada: el repositorio ya trae el `.env` con la conexión a la base del equipo, que tiene cargados los datos de demo.

> Zapp es solo para celular. Para probarla en la computadora, abrí la vista de dispositivo del navegador (F12 → ícono del celular) y elegí un teléfono. Para usarla en el celular, entrá desde su navegador a la dirección publicada o instalá el APK.

Para tener los tres proyectos abiertos a la vez, cada uno en su carpeta:

| Proyecto | Comando | Dirección |
|---|---|---|
| App | `npm run dev` | http://localhost:5173 |
| Backoffice | `npm run dev` | http://localhost:5174 |
| Landing | `npm run dev -- --port 5175` | http://localhost:5175 |

### 2. Cuentas de prueba

Todas las cuentas de la demo terminan en `@zapp.test` y usan la misma contraseña: **`<completar>`**

**Clientes**

| Cuenta | Plan | Qué se puede ver |
|---|---|---|
| `juan.perez@zapp.test` | Premium | Pagar un presupuesto, el chat de un trabajo en curso, comprobantes de pago, favoritos, referidos y un pedido directo a un profesional |
| `mariana.silva@zapp.test` | Gratis | Confirmar un trabajo terminado y calificar al profesional; pasarse a Premium |
| `camila.rossi@zapp.test` | Premium | Trabajos urgentes y otro trabajo terminado para confirmar |
| `federico.acosta@zapp.test` | Gratis | Una denuncia sobre un trabajo |
| `tomas.ibarra@zapp.test` | Gratis | Cuenta bloqueada: al ingresar, la app muestra el motivo |

**Profesionales**

| Cuenta | Plan | Qué se puede ver |
|---|---|---|
| `martin.gomez@zapp.test` | Premium | Finalizar un trabajo con fotos, Mis ganancias y retiros, Mis métricas |
| `laura.mendez@zapp.test` | Gratis | Enviar un presupuesto |
| `carlos.ruiz@zapp.test` | Premium (cancelado, sigue hasta que vence) | Presupuestar un trabajo urgente |
| `matias.herrera@zapp.test` | Premium | El otro lado del chat con Juan |
| `roberto.alvarez@zapp.test` | Gratis | Contar su versión en la denuncia de Federico |
| `lucas.benitez@zapp.test` | Gratis | Profesional sin verificar: no puede presupuestar hasta que el backoffice apruebe su acreditación |
| `andrea.gimenez@zapp.test` | Gratis (el Premium venció) | Un rubro pausado por volver al plan gratis |

**Backoffice** (se levanta desde su repositorio)

| Usuario | Contraseña |
|---|---|
| `<completar>` | `<completar>` |

**MercadoPago** (cuenta compradora de prueba, para pagar)

| Usuario | Contraseña | Código de verificación (si lo pide) |
|---|---|---|
| `<completar>` | `<completar>` | `<completar>` |

### 3. Pagar con MercadoPago

MercadoPago está en **modo prueba**: no se mueve plata real.

1. Hacé la prueba en una **ventana de incógnito**, así MercadoPago no toma tu cuenta real.
2. Entrá a la app como `juan.perez@zapp.test` → **Solicitudes** → «Cambiar la canilla del baño» → presupuesto de Carlos → **Aceptar presupuesto** → **Confirmar y continuar el pago** → **Continuar con MercadoPago**. En los trabajos publicados para todos, el botón del presupuesto dice **Elegir presupuesto**.
3. En MercadoPago, iniciá sesión con la **cuenta compradora de prueba** y pagá con una de estas tarjetas:

   | Tarjeta | Número | Código | Vencimiento |
   |---|---|---|---|
   | Mastercard (crédito) | 5031 7557 3453 0604 | 123 | 11/30 |
   | Visa (crédito) | 4509 9535 6623 3704 | 123 | 11/30 |
   | Visa (débito) | 4002 7686 9439 5619 | 123 | 11/30 |

   El **nombre del titular** decide cómo termina el pago (DNI `12345678`):

   | Titular | Resultado |
   |---|---|
   | `APRO` | Aprobado |
   | `CONT` | Pendiente |
   | `OTHE` | Rechazado |

4. **Volver a la app:** en local, MercadoPago no vuelve solo a la app (lo hace cuando está publicada con HTTPS). Si no aparece el botón para volver, entrá a http://localhost:5173 en la misma ventana. MercadoPago le avisa a Zapp el resultado por su cuenta, así que el trabajo ya figura **En curso**, con el pago **en garantía** y el chat abierto.

El **Premium** se paga igual: con un usuario del plan gratis, como `mariana.silva@zapp.test`, **Perfil** → **Mi plan** → **Suscribirme a Premium**.

Si el pago de Juan ya se usó, hay otros presupuestos para elegir y pagar: Juan («Instalar aire split de 3000 frigorías»), Graciela Ortiz («Pérdida de agua debajo de la pileta»), Camila («Salta la térmica cuando enciendo el horno») y Rocío Navarro («Una hornalla no prende y huele a gas»), todos con la misma contraseña.

### 4. Recorrido sugerido

| # | Qué probar | Cuenta | Dónde |
|---|---|---|---|
| 1 | Pagar un presupuesto | `juan.perez` | Ver [Pagar con MercadoPago](#3-pagar-con-mercadopago) |
| 2 | Chat en tiempo real | `juan.perez` y `matias.herrera`, en dos ventanas (una normal y otra de incógnito) | **Chat** → «Service y carga de gas a dos aires» |
| 3 | Finalizar un trabajo con fotos | `martin.gomez` | **Presupuestos** → «Cambiar la instalación de luz del quincho» → **Finalizar trabajo** (tener una foto a mano) |
| 4 | Confirmar el trabajo y calificar | `mariana.silva` | **En curso** → «Cambiar la grifería de la cocina» → **Confirmar** |
| 5 | Ganancias, retiros y métricas | `martin.gomez` | **Perfil** → **Mis ganancias** (**Solicitar retiro**) y **Mis métricas** |
| 6 | Enviar un presupuesto | `laura.mendez` | **Inicio** → «Gotea la conexión del inodoro» |
| 7 | Profesional sin verificar | `lucas.benitez` | **Inicio** → cualquier trabajo de plomería: la app explica por qué todavía no puede presupuestar |
| 8 | Moderar desde el backoffice | Cuenta de admin | Aprobar la acreditación de Lucas (después ya puede presupuestar), resolver la denuncia de Federico (liberar o devolver el pago) y marcar como transferido un retiro de Martín |
| 9 | Pasarse a Premium | `mariana.silva` | **Perfil** → **Mi plan** |
| 10 | Cuenta bloqueada | `tomas.ibarra` | Al iniciar sesión |

### 5. A tener en cuenta

- **Base compartida:** la app, el backoffice y la landing usan la misma base con datos de demo. Lo que se haga (pagar, confirmar, aprobar) queda guardado y cambia la demo; el equipo la vuelve a cargar antes de cada presentación.
- **Fechas relativas:** las fechas de la demo dependen del día en que se cargó. Los trabajos terminados se confirman solos a los 3 días, así que pasado ese tiempo quedan menos para confirmar.
- **Pagos de prueba:** ningún pago es real. Los retiros se transfieren a mano: el backoffice los marca como transferidos.
- **Lo que todavía no está:**
  - las notificaciones push (los avisos se ven en la campana de la app);
  - la publicidad del plan gratis;
  - la app publicada en internet (por ahora se corre en local).

---

## 🎯 De qué se trata

- El **cliente** publica un **trabajo**: qué necesita, rubro, urgencia, ubicación en el mapa y hasta 3 fotos. Con Premium también puede pedírselo **directo** a un profesional.
- Los **profesionales verificados** ven los trabajos de sus rubros y mandan **presupuestos**: precio, mensaje y fecha y hora estimadas.
- El cliente acepta uno y **paga con MercadoPago**. El pago queda **en garantía**, el trabajo pasa a "en curso" y se abre el **chat** entre los dos.
- El profesional **finaliza** el trabajo con fotos. Cuando el cliente lo confirma, o pasados 3 días sin que lo confirme ni lo denuncie, el pago se **libera** y el profesional lo **retira** a su CVU, CBU o alias. Los dos se **califican**.
- Si algo sale mal, el trabajo se puede **cancelar** (si el pago estaba en garantía, se devuelve solo) o **denunciar** (lo resuelve el equipo desde el backoffice).

Además hay **planes** (gratis y Premium), **referidos**, **favoritos**, **acreditaciones** que revisa el backoffice y **avisos** en la campana.

| | **Cliente** | **Profesional** |
|---|---|---|
| Publica | Trabajos y pedidos directos | Presupuestos |
| Pantalla principal | Sus solicitudes | Trabajos disponibles en sus rubros |
| Acción clave | Aceptar un presupuesto y pagar | Presupuestar y finalizar el trabajo |
| Perfil | Datos personales | Rubros, galería, acreditaciones, calificación |
| Plata | Paga con MercadoPago | Cobra en "Mis ganancias" y pide retiros |

---

## ✅ Funcionalidades

### 🔐 Ingreso y registro
- **Registro en pasos según el tipo de cuenta**: datos personales, ubicación en el mapa y, para profesionales, rubros y acreditación con foto. En el primer paso avisa si el email o el DNI ya están en otra cuenta.
- **Desde la landing**, los botones llevan al registro con el tipo de cuenta ya elegido.
- **Ingreso** y **recuperación de contraseña**.
- **Cuenta bloqueada** desde el backoffice: la app cierra la sesión en el momento y muestra el motivo al ingresar.
- **Instalar la app**: pantalla con los pasos para instalarla en Android y en iPhone, y aviso cuando se usa desde el navegador.

### 👤 Cliente
- **Publicar un trabajo**: título, descripción, rubro, urgencia (urgente, esta semana o sin urgencia), ubicación y hasta 3 fotos.
- **Mis solicitudes** y **En curso**, con filtros.
- **Presupuestos recibidos**: calificación, distancia, precio, mensaje y fecha y hora estimadas. Se ordenan por relevancia (los profesionales Premium suman un plus y llevan la insignia "Destacado"), precio, distancia o puntuación.
- **Aceptar y pagar** con MercadoPago, con el resumen de la comisión y del descuento por referidos. Hay pantallas de pago aprobado, pendiente y rechazado.
- **Comprobante de pago**: el trabajo, las partes, el medio y el número de operación de MercadoPago, el estado (en garantía, liberado o reembolsado) y el detalle del monto.
- **Pedido directo** a un profesional, sin publicarlo para todos (Premium).
- **Buscar profesionales** por oficio o nombre y guardarlos en **favoritos**.
- **Perfil público del profesional**: rubros, calificación, galería de antes y después, y acreditaciones.
- **Confirmar** que el trabajo terminó, **calificar**, **cancelar** (con devolución) y **denunciar**. En **Mis denuncias** se sigue el estado de cada una.
- **Plan gratis**: hasta 2 trabajos publicados a la vez; al llegar al límite aparece la invitación a Premium.

### 🔧 Profesional
- **Inicio** con los trabajos de sus rubros y los pedidos directos.
- **Enviar presupuesto** con precio, mensaje, fecha y hora. Solo puede el profesional **verificado** por el backoffice; si no lo está, la app le explica por qué.
- **Mis presupuestos**: enviados y trabajos asignados, con su estado.
- **Finalizar el trabajo** con fotos y mensaje, **calificar al cliente** y **contar su versión** si lo denuncian.
- **Perfil**: datos y foto, rubros (1 en el plan gratis y hasta 10 con Premium; los de más se pausan si vence el Premium), galería y **acreditaciones** (cargarlas, ver si están en revisión, aprobadas, rechazadas o vencidas, y volver a subir una rechazada).
- **Mis ganancias**: lo que está en garantía, lo disponible y los **retiros** a CVU, CBU o alias.
- **Mis métricas** (Premium): presupuestos enviados y contratados, trabajos terminados, lo cobrado y el tiempo de respuesta.

### 💬 Chat y avisos
- **Chat en tiempo real** por trabajo, desde que se confirma el pago, con leído y no leído.
- **Campana** con los mensajes nuevos y los avisos de Zapp (denuncia resuelta, retiro transferido o rechazado, etc.).
- Los estados de trabajos, presupuestos, pagos y Premium se actualizan **sin recargar**.

### 💎 Planes y referidos
- **Premium** es un pase de **30 días** que se paga con MercadoPago. Se puede cancelar y sigue activo hasta que vence. Da más rubros, trabajos ilimitados, pedido directo, trabajos urgentes y una comisión menor; al profesional, además, le suma visibilidad y las métricas.
- **Referidos**: cada usuario tiene su código y su link. Quien se registra con él recibe un 10 % de descuento en un trabajo (cliente) o un trabajo sin comisión (profesional), y quien invitó gana su beneficio cuando el invitado completa su primer trabajo.

---

## 🧩 Cómo está armado

- **App:** Vue 3, TypeScript y Tailwind CSS, con Vite. Se instala como PWA y se arma como app Android con Capacitor.
- **Backend:** Supabase (base de datos, usuarios, archivos y tiempo real). No hay un servidor propio.
- **MercadoPago (Checkout Pro):** el pago se arma y se verifica en funciones que corren en el servidor de Supabase, donde está la clave secreta de MercadoPago. El navegador nunca la ve.

| Función del servidor | Qué hace |
|---|---|
| `create-preference` | Arma el pago del Premium. |
| `create-job-preference` | Arma el pago de un trabajo, con el monto de la base, la comisión y los descuentos por referidos. |
| `mp-webhook` | Recibe el aviso de MercadoPago, verifica el pago y lo aplica: activa el Premium o pone el pago del trabajo en garantía. |
| `refund-job-payment` | Devuelve el pago de un trabajo cancelado. |

**El pago de un trabajo:** pendiente → MercadoPago lo aprueba → **en garantía** (trabajo en curso y chat abierto) → el cliente confirma o pasan 3 días → **liberado** (disponible en "Mis ganancias") → el profesional pide el retiro y el equipo lo transfiere desde el backoffice. Si se cancela antes, el pago se **devuelve**.

```
         Landing ──(registro)──┐
                               ▼
   ┌───────────┐        ┌─────────────┐        ┌──────────────┐
   │    App    │◄──────►│  Supabase   │◄──────►│  Backoffice  │
   │ (zapp-pwa)│        │ base, Auth, │        │   (equipo)   │
   └─────┬─────┘        │  archivos,  │        └──────────────┘
         │              │  funciones  │
         │   pagar      └──────▲──────┘
         ▼                     │ aviso del pago
   ┌──────────────┐            │
   │ MercadoPago  │────────────┘
   └──────────────┘
```

El código de las funciones del servidor, los cambios de la base y los datos de demo están en la carpeta `zapp-supabase`, fuera de este repositorio.

---

## 📱 App Android

La misma base de código se arma como app Android con Capacitor. Hay un APK para descargar desde la landing. Para armarlo hace falta Android Studio:

```bash
npm run build:android     # arma la web en modo Android y la copia al proyecto nativo
npm run android:open      # abre el proyecto en Android Studio (Run ▶ para probar)
```

En la app nativa, el pago con MercadoPago se abre en una pestaña de Chrome y, al cerrarla, la app consulta el resultado sola.

---

## 🛠️ Notas para desarrollo

```bash
npm run build      # chequea los tipos y arma la web en dist/
npm run preview    # sirve lo armado en dist/
npm run a11y:contraste   # revisa el contraste de los colores de la marca
```

**Contraste de colores.** `npm run a11y:contraste` toma los colores de `src/style.css` y revisa las combinaciones de texto y fondo de `scripts/contraste.pares.json`. Frena (código 1) si una combinación nueva no llega a WCAG 2 AA (4,5:1 para texto normal, 3:1 para texto grande). Como segunda opinión muestra el valor de [Bridge-PCA](https://www.myndex.com/BPCA/) (Lc 75 para texto normal, Lc 60 para texto grande), que necesita Node 22 o más. Las combinaciones marcadas con `"pendiente": true` son deuda conocida: se informan pero no frenan. Al corregir un color, sacar esa marca. Para sumar una combinación, agregarla al JSON con un color de `src/style.css`, `blanco` o un `#RRGGBB`.

Bridge-PCA se publica solo para uso no comercial y sin modificar su código, por eso está como dependencia de desarrollo y no se copia al proyecto.

| Variable | Para qué |
|---|---|
| `VITE_SUPABASE_URL` | Dirección del proyecto de Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Clave pública de Supabase. La seguridad la ponen las reglas de acceso de cada tabla. |
| `VITE_APP_URL` | Solo el APK: dirección de la web publicada (links de referidos, recuperación de contraseña y vuelta de MercadoPago). |

Ya vienen en `.env` (web) y `.env.android` (APK). Para apuntar a otro proyecto de Supabase, copiar `.env.example` a `.env.local`.

**Estructura de carpetas**

```
zapp-pwa/
├── android/            # proyecto Android de Capacitor
├── public/             # íconos de la PWA
└── src/
    ├── assets/         # logo, íconos (un .svg por ícono) y marca
    ├── lib/            # cliente de Supabase, funciones del servidor, web vs. APK
    ├── router/         # rutas y control de sesión y tipo de cuenta
    ├── layouts/        # estructura de las pantallas de cliente, profesional e ingreso
    ├── shared/         # componentes y utilidades comunes
    ├── types/          # tipos de las tablas
    └── modules/
        ├── auth/       # ingreso, registro, recuperar contraseña, instalar
        ├── jobs/       # trabajos del cliente y del profesional, pagos y denuncias
        ├── quotes/     # presupuestos del profesional
        ├── chat/       # chat, campana y avisos
        ├── profiles/   # perfiles, búsqueda, galería y acreditaciones
        ├── favorites/  # favoritos
        ├── plans/      # planes y pago del Premium
        ├── referrals/  # referidos
        ├── earnings/   # ganancias y retiros
        └── metrics/    # métricas del profesional Premium
```

**Créditos:** íconos basados en [Lucide](https://lucide.dev) (licencia ISC); tipografías Montserrat y Arvo, de Google Fonts (licencia SIL Open Font License).

---

*Proyecto académico — Da Vinci. Marketplace Zapp (app, backoffice y landing). Bruno de Renzis - Axel Ian Cuz - Ricardo Farizano - Santiago Altamirano*
