# Zapp

> Marketplace de servicios del hogar que conecta **clientes** con **profesionales** (electricistas, plomeros, gasistas, etc.). Estilo TaskRabbit, pensado como **PWA mobile-first**.

Este repositorio es la **aplicación pública** (`zapp-app`). Tiene un proyecto hermano, el **backoffice** (`zapp-admin`), que administra la plataforma y comparte la **misma base de datos Supabase**. Ambos se explican en este README.

---

## 📑 Índice

1. [De qué se trata](#-de-qué-se-trata)
2. [Tecnologías utilizadas](#-tecnologías-utilizadas)
3. [Cómo levantar el proyecto](#-cómo-levantar-el-proyecto)
4. [Funcionalidades implementadas](#-funcionalidades-implementadas)
5. [Toda la parte de Supabase](#-toda-la-parte-de-supabase)
6. [El backoffice (zapp-admin) y cómo se usa](#-el-backoffice-zapp-admin-y-cómo-se-usa)
7. [Estado del proyecto: lo que está y lo que falta](#-estado-del-proyecto-lo-que-está-y-lo-que-falta)
8. [Estructura de carpetas](#-estructura-de-carpetas)

---

## 🎯 De qué se trata

Zapp es una plataforma de dos lados (marketplace):

- **Clientes**: tienen un problema en su casa (una pérdida de agua, un enchufe que no anda) y publican un **trabajo** describiendo qué necesitan, con urgencia, ubicación y fotos.
- **Profesionales**: ven los trabajos publicados en su zona/rubro y envían **presupuestos** (precio + mensaje + fecha estimada).
- El cliente compara presupuestos, **acepta uno y paga** (pago simulado tipo MercadoPago). A partir de ahí se abre un **chat en tiempo real** entre ambos para coordinar.
- Cuando el profesional termina, **finaliza el trabajo** (con fotos de "después") y ambos se **califican** mutuamente con estrellas.

Hay además un sistema de **planes** (Free vs Premium) y un **backoffice** aparte para que los administradores moderen usuarios y denuncias.

### Los dos tipos de usuario y sus flujos

| | **Cliente** | **Profesional** |
|---|---|---|
| Publica | Trabajos | Presupuestos sobre trabajos |
| Pantalla principal | Lista de sus solicitudes | Feed de trabajos disponibles |
| Acción clave | Aceptar presupuesto + pagar | Enviar presupuesto / finalizar trabajo |
| Perfil | Datos personales | Rubros, galería, matrícula, rating |

---

## 🛠️ Tecnologías utilizadas

### Frontend (app y backoffice)
- **Vite 8** — bundler y dev server.
- **Vue 3.5** con `<script setup lang="ts">` (Composition API).
- **TypeScript 6**.
- **Pinia 3** — manejo de estado global (auth, jobs).
- **Vue Router 4** — ruteo con guards de autenticación y rol.
- **Tailwind CSS v4** — vía plugin `@tailwindcss/vite`. **Importante:** Tailwind v4 **no usa `tailwind.config.js`**; los colores y tokens custom se definen con `@theme {}` directamente en `src/style.css`.

### Específicas de la app (PWA)
- **vite-plugin-pwa** — genera el `manifest` y el service worker (instalable como app de celular).
- **Leaflet + OpenStreetMap** — mapas y selección de ubicación por GPS.
- **VeeValidate + Zod v3** — validación de formularios.
- **date-fns** — formateo de fechas y horas (en español).

### Backend
- **Supabase** (todo el backend, sin servidor propio):
  - **Auth** — registro/login con email + password.
  - **Postgres** — base de datos relacional.
  - **Realtime** — el chat usa canales de Supabase para mensajes en vivo.
  - **Storage** — buckets para avatares, fotos de trabajos, etc.
  - **RLS (Row Level Security)** — seguridad a nivel de fila.

### Paleta de colores (tokens en `src/style.css`)
| Token | Hex | Uso |
|---|---|---|
| `crema` | `#F9EFE5` | Fondo general |
| `amarillo` | `#FEBD00` | Marca, FAB, CTAs destacados |
| `terracota` | `#D87D4A` | Profesional, acciones secundarias, peligro |
| `azul-medio` / `azul-gris` | `#518394` / `#546E7A` | Texto body, íconos |
| `azul-acero` | `#375B8B` | Navegación, headers, CTA primario |
| `dark` | `#1E2A35` | Texto principal |

Tipografías: **Arvo** (títulos/wordmark) y **Montserrat** (cuerpo), cargadas desde Google Fonts en `index.html`.

---

## 🚀 Cómo levantar el proyecto

### Requisitos previos
- **Node.js 20+** (recomendado 22) y **npm**.
- Acceso al proyecto Supabase (las credenciales van en un archivo `.env`).

### 1) Variables de entorno

Creá un archivo **`.env`** en la raíz de `zapp-app` con:

```env
VITE_SUPABASE_URL=https://gsdloypnhwsagdkkiwwo.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_8vo6Cpl0YQdhzUW6ccaijQ_-N-X3Zgb
```

> La **anon key** es pública (publishable) y está pensada para usarse en el cliente; la seguridad real la imponen las **RLS policies** en la base, no el ocultamiento de esta clave.

### 2) Instalar dependencias y correr

```bash
# Parado en la carpeta del proyecto:  c:\Users\Bruno\Desktop\davinci\zapp-app

npm install        # instala dependencias

npm run dev        # levanta el dev server (Vite) → http://localhost:5173

npm run build      # build de producción (corre vue-tsc + vite build) → carpeta dist/

npm run preview    # sirve el build de producción para probarlo localmente
```

### 3) Backoffice (proyecto aparte)

```bash
# Parado en:  c:\Users\Bruno\Desktop\davinci\zapp-admin
npm install
npm run dev        # corre en otro puerto → http://localhost:5174
```

> El backoffice usa el **mismo `.env`** (misma URL y anon key de Supabase). Corre en el puerto **5174** para no chocar con la app (5173), y usa un `storageKey` distinto en el cliente Supabase para no pisar la sesión de la PWA en localhost.

### Verificación rápida del build
```bash
npx vue-tsc -b --noEmit   # chequea tipos sin generar archivos
npm run build             # termina con "dist/sw.js" si todo salió bien
```

### 4) App Android (APK) con Capacitor

La misma base de código se empaqueta como app Android con [Capacitor](https://capacitorjs.com) (WebView nativo). **La PWA no cambia**: el build normal (`npm run dev` / `npm run build`) sigue igual; el APK usa su propio modo de build (`--mode android`), sin service worker.

**Qué es distinto en la app nativa** (todo concentrado en [`src/lib/platform.ts`](src/lib/platform.ts) y [`src/lib/native.ts`](src/lib/native.ts); en el navegador cada helper hace lo de siempre):

| Tema | Navegador / PWA | App Android |
|---|---|---|
| Dirección pública (`appOrigin()`) | `window.location.origin` | `VITE_APP_URL` (en el APK `origin` es `https://localhost`) |
| Pago MercadoPago (`openCheckout()`) | Redirige la pestaña | Chrome Custom Tab; al volver consulta el estado del pago |
| Compartir (`shareLink()`) | `navigator.share` o copiar link | Menú nativo de Android (plugin Share) |
| Links `zapp://ruta` | — | Abren la app y navegan a `/ruta` |

**Requisitos:** Android Studio (trae el JDK y el SDK). Variable opcional `VITE_APP_URL` en `.env` (ver `.env.example`).

```bash
npm run build:android     # type-check + build web (modo android) + cap sync
npm run android:open      # abre el proyecto en Android Studio (Run ▶ para probar)

# APK debug por línea de comandos (PowerShell, rutas de Windows):
#   $env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"
#   cd android; .\gradlew assembleDebug
# Resultado: android/app/build/outputs/apk/debug/app-debug.apk
```

> `android/local.properties` lo crea Android Studio (o a mano: `sdk.dir=C:/Users/<vos>/AppData/Local/Android/Sdk`, **con barras normales**). No se versiona.

**Íconos y splash:** salen de `assets/` (`icon-only`, `icon-foreground`, `icon-background`, `splash`). Para regenerar: `npx capacitor-assets generate --android --assetPath assets`.

**Pendiente antes de publicar en Google Play:**
- **Volver de MercadoPago directo a la app (App Links):** necesita un dominio HTTPS propio. Agregar el dominio al `AndroidManifest.xml` (`autoVerify`) y publicar `/.well-known/assetlinks.json`. Mientras tanto, al cerrar la pestaña de pago la app consulta el estado del pago sola.
- **Firmar el APK/AAB de release** (keystore propio; Google Play pide AAB: `.\gradlew bundleRelease`).
- **Premium en Google Play:** Google suele exigir Play Billing para suscripciones digitales; hoy el Premium se cobra con MercadoPago.
- **Notificaciones push** (FCM): no están implementadas ni en la PWA.
- Si se usa el link de recuperación de contraseña desde la app, agregar `VITE_APP_URL` a las *Redirect URLs* de Supabase Auth.

---

## ✅ Funcionalidades implementadas

### 🔐 Autenticación (módulo `auth`)
- **Registro con wizard por rol**: el usuario elige si es Cliente o Profesional; el profesional carga rubros, título/matrícula, etc.
- **Login** con email + password.
- **Reset de contraseña**.
- **Guards de ruta**: cada ruta declara `meta: { requiresAuth, role }`. El router redirige según el rol (cliente vs profesional) y bloquea accesos cruzados.

### 👤 Lado Cliente (módulos `jobs`, `profiles`, `plans`)
- **Publicar un trabajo** (`CreateJobView`): título, descripción, rubro, urgencia (urgente / esta semana / flexible), hasta 3 fotos y ubicación por GPS (mapa Leaflet).
- **Mis solicitudes** (`ClientJobsView`): lista de trabajos publicados con estado (badge), filtros (pendiente/en proceso/finalizado/cancelado) y contador de presupuestos.
- **En curso** (`ClientInProgressView`): sub-tabs "En proceso" / "Finalizado".
- **Detalle del trabajo + presupuestos** (`ClientJobDetailView`): lista de presupuestos recibidos con avatar, rating, distancia (cálculo Haversine), precio y mensaje; ordenable por relevancia/precio/distancia/rating.
- **Flujo de aceptar y pagar** (5 pantallas): ver perfil del profesional → confirmar presupuesto → elegir método de pago → **pago aprobado (simulado, tipo MercadoPago)**. Al pagar se asigna el profesional, se rechazan los otros presupuestos y se crea la conversación de chat.
- **Solicitud directa** (`DirectRequestView`): contratar a un profesional puntual sin publicar al feed.
- **Buscar profesionales** (`SearchView`): búsqueda por oficio/nombre, filtro por rubro.
- **Perfil público del profesional** (`ProfessionalPublicProfileView`): datos, rating, galería de trabajos.
- **Límite del plan Free**: máximo **2 trabajos activos**; al tocar "+" estando en el límite se abre el modal Premium.
- **Calificar al profesional** al finalizar (modal de review con estrellas).
- **Cancelar** y **denunciar** trabajos (con modales de motivo).

### 🔧 Lado Profesional (módulos `jobs`, `quotes`, `profiles`)
- **Feed de trabajos** (`ProfessionalFeedView`): trabajos disponibles filtrados por rubro/zona.
- **Detalle del trabajo + enviar presupuesto** (`ProfessionalJobDetailView` + `SendQuoteModal`).
- **Mis presupuestos** (`ProfessionalQuotesView`): lista unificada de presupuestos enviados + trabajos asignados, con estado (pendiente/aceptado/en proceso/finalizado/cancelado/rechazado).
- **Finalizar trabajo** (`FinishJobView`): subir fotos y mensaje de cierre.
- **Calificar al cliente** (`RateClientView`).
- **Perfil profesional** (`ProfessionalProfileView`): rubros, galería (portfolio), título/matrícula, avatar.
- **Cancelar** y **denunciar** trabajos/clientes.

### 💬 Chat (módulo `chat`)
- **Conversaciones en tiempo real** entre cliente y profesional (Supabase Realtime).
- Lista de conversaciones + ventana de chat con header (avatar, nombre, "En línea").
- **Banner de presupuesto acordado** dentro del chat (muestra el monto y un botón "Continuar" al detalle del trabajo).
- Mensajes marcados como leídos automáticamente.

### 💎 Planes (módulo `plans`)
- Pantalla de planes Free vs Premium.
- La lógica de Premium se evalúa como: `is_premium === true` **o** tener una suscripción activa con `price > 0`.
- Premium debería estar respaldado por una **suscripción real** (`user_subscriptions`); el campo `is_premium` es un **espejo denormalizado** que en producción mantendría un webhook de MercadoPago.

---

## 🗄️ Toda la parte de Supabase

Todo el backend vive en un único proyecto Supabase:

- **Project ref**: `gsdloypnhwsagdkkiwwo`
- **URL**: `https://gsdloypnhwsagdkkiwwo.supabase.co`

### Cliente Supabase en el código

`src/lib/supabase.ts` crea el cliente con `createClient(url, anonKey)` y `persistSession: true` (la sesión se guarda en `localStorage`). El backoffice hace lo mismo pero con un `storageKey` propio (`zapp-admin-auth`) para no compartir sesión con la app en localhost.

### Tablas (schema `public`)

> Los tipos TypeScript de todas estas tablas están en [`src/types/database.ts`](src/types/database.ts) (mantenidos a mano).

**Datos de la app:**

| Tabla | Para qué |
|---|---|
| `profiles` | Datos de cada usuario (cliente o profesional). Su `id` = `auth.users.id`. Incluye rol, rating, ubicación, galería, flags premium/bloqueo. |
| `service_categories` | Catálogo de rubros (electricista, plomero…). |
| `jobs` | Trabajos publicados por clientes. Incluye estado, ubicación, fotos, profesional seleccionado, fotos de finalización. |
| `job_quotes` | Presupuestos que los profesionales envían a un trabajo. |
| `conversations` | Una conversación de chat por (trabajo + cliente + profesional). |
| `messages` | Mensajes individuales del chat. **Realtime activado.** |
| `reviews` | Calificaciones (estrellas + comentario) entre cliente y profesional. |
| `professional_services` | Relación N:N entre profesionales y los rubros que ofrecen. |
| `portfolio_items` | Galería "antes/después" de trabajos del profesional. |
| `plans` | Catálogo de planes (Free/Premium) con sus límites. |
| `user_subscriptions` | Suscripción de un usuario a un plan. |
| `platform_settings` | Configuración global (ej. `platform_fee_percent`). |

**Tablas que usa el backoffice (moderación):**

| Tabla | Para qué |
|---|---|
| `roles` | Catálogo de roles administrativos (`admin`, `super_admin`). |
| `user_roles` | Qué usuario tiene qué rol administrativo. **Es lo que da acceso al backoffice.** |
| `reports` | Denuncias entre usuarios (denunciante, denunciado, motivo, evidencia). |
| `notification_queue` | Avisos a los usuarios (denuncia resuelta, retiro transferido o rechazado…). Se ven en la campana de la app (`supabase/sql/17`); el envío push está pendiente. |
| `admin_audit_log` | Registro de acciones de los administradores. |
| `push_tokens` | Tokens de dispositivos para notificaciones push *(pendiente de uso real)*. |

> ⚠️ **Dependencia circular conocida**: `jobs.accepted_quote_id` apunta a `job_quotes`, y `job_quotes.job_id` apunta a `jobs`. Por eso, para borrar presupuestos primero hay que poner en NULL `jobs.accepted_quote_id` (ver `db/cleanup_keep_admins.sql`).

### Storage (buckets)

| Bucket | Contenido |
|---|---|
| `avatars` | Fotos de perfil. |
| `job-photos` | Fotos de los trabajos (problema + finalización). |
| `reports` | Evidencia adjunta a denuncias. |
| `licenses` | Matrículas/licencias de profesionales. |

> Supabase **bloquea el borrado directo** de `storage.objects` por SQL (trigger `protect_delete`). Para vaciar un bucket: usar **Storage → Empty bucket** en el dashboard, o la Storage API.

### Auth

- Login/registro con **email + password**.
- Cada usuario de `auth.users` tiene su fila espejo en `public.profiles` (mismo `id`).
- **Nunca crear usuarios de auth por SQL crudo** → rompe identities/logins. Crearlos siempre desde el dashboard o por la API.
- **Borrar** usuarios por SQL sí es seguro (cascada limpia identities/sesiones), pero lo más prolijo es desde Authentication → Users.

### RLS (Row Level Security)

La seguridad real está en las policies de cada tabla. Detalle importante ya detectado:
- **UPDATE bloqueado por RLS devuelve 204 + 0 filas (falla silenciosa).** Pasó con cancelar/finalizar trabajo cuando el profesional asignado no tenía permiso de UPDATE sobre `jobs`. Se mitiga con la policy `jobs: profesional asignado actualiza` (`USING/WITH CHECK auth.uid() = selected_professional_id`) y, en el código, validando el row-count con `.select()`.

### Script de limpieza incluido

`db/cleanup_keep_admins.sql` vacía todos los datos transaccionales y deja **solo a los administradores**. Es idempotente, transaccional y resistente a tablas inexistentes (usa `to_regclass`). Útil para resetear el entorno antes de una demo.

### Generar tipos TS reales (opcional, pendiente)
```bash
npx supabase gen types typescript --project-id gsdloypnhwsagdkkiwwo > src/types/supabase.ts
```

---

## 🛡️ El backoffice (zapp-admin) y cómo se usa

El backoffice es una **web aparte** (no PWA) para que los administradores moderen la plataforma. Vive en `c:\Users\Bruno\Desktop\davinci\zapp-admin`, corre en `http://localhost:5174` y usa **la misma base Supabase** que la app.

### Cómo funciona el acceso (importante)

El login del backoffice valida **dos cosas**, y `profiles` **no** es una de ellas:

1. **`auth.users`** → la contraseña (mismo sistema de auth que la app).
2. **`user_roles`** → que el usuario tenga rol `admin` o `super_admin`. Si no lo tiene, lo **rechaza y desloguea**.

> Por eso un administrador puede **no tener fila en `profiles`** y aun así entrar: `profiles` se usa solo para mostrar su nombre, con fallback al email. Borrar el perfil de app de un admin **no** le quita el acceso al backoffice, siempre que se conserven sus filas en `auth.users` y `user_roles`.

### Cómo se crean los admins

- Los admins **no se registran desde la PWA**.
- Un **super_admin** otorga el rol `admin` a un usuario ya existente desde la pantalla **Admins** (por email).
- Crear un admin nuevo desde cero requiere una **Edge Function con `service_role`** → **pendiente**.

### Qué se puede hacer en el backoffice

| Pantalla | Función |
|---|---|
| **Resumen** | Clientes, profesionales, bloqueados, denuncias pendientes, retiros por transferir, reembolsos pendientes, lo ganado por Zapp en el mes, Premium activos y acreditaciones. |
| **Usuarios** | Lista con filtros (rol, estado, última conexión y búsqueda). Detalle con **bloquear/desbloquear**: se escribe un motivo que el usuario ve, y la app lo saca en el momento. |
| **Validación de perfil y certificaciones** | Aprobar o rechazar acreditaciones y perfiles; las vencidas se marcan y, al aprobar la renovada, el perfil se vuelve a verificar. |
| **Denuncias** | Una fila por trabajo, con la denuncia del cliente y la versión del profesional. Con el pago en garantía se decide **liberarlo** al profesional o **devolverlo** al cliente (bloqueo opcional); sin pago, **desestimar** o **bloquear**. |
| **Retiros** | Pedidos de retiro de los profesionales: copiar el CVU o alias, marcar como transferido o rechazar con motivo. |
| **Pagos y comisiones** | Pagos de trabajos y lo que gana Zapp por período, **reembolsos pendientes** con botón para reintentar, y cambio de la comisión (plan gratis y Premium). |
| **Premium** | Suscripciones activas, canceladas y vencidas, y lo cobrado. |
| **Administradores** *(solo super_admin)* | Otorgar/revocar el rol admin a usuarios. |

### Relación app ↔ backoffice

```
            ┌─────────────────────┐
            │   Supabase (único)  │
            │  Auth · DB · Storage│
            └──────────┬──────────┘
                       │  (misma base de datos)
          ┌────────────┴────────────┐
          │                         │
   ┌──────▼──────┐           ┌──────▼───────┐
   │  zapp-app   │           │  zapp-admin  │
   │   (PWA)     │           │ (backoffice) │
   │   :5173     │           │   :5174      │
   │ clientes y  │           │ admins       │
   │ profesionales│          │ moderación   │
   └─────────────┘           └──────────────┘
```

El backoffice **modera lo que pasa en la app**: ve los usuarios/denuncias que genera la app, bloquea cuentas (la app debería desloguear y mostrar el motivo cuando `is_blocked = true`) y encola notificaciones.

---

## 📊 Estado del proyecto: lo que está y lo que falta

### ✅ Lo que está
- App PWA completa: registro por rol, login, guards, instalable.
- Flujo cliente: publicar trabajo, ver presupuestos, **aceptar + pagar (simulado)**, chat, calificar, cancelar, denunciar.
- Flujo profesional: feed, presupuestos, finalizar trabajo, calificar, perfil con galería.
- Chat en tiempo real con banner de presupuesto acordado.
- Planes Free/Premium con límite de 2 trabajos activos en Free y gate Premium.
- Backoffice: resumen, usuarios (bloqueo), acreditaciones, denuncias con decisión sobre el pago, retiros, pagos y comisiones, Premium y gestión de admins.
- Build sin errores de tipos (`vue-tsc` + `vite build`).

### ⚠️ Lo que falta o está pendiente / simulado
- **Pago real**: hoy el pago es **simulado** (genera un número de operación tipo `#MP-…`). Falta integrar MercadoPago de verdad + webhook que actualice `user_subscriptions` y el espejo `is_premium`.
- **Columna `dni`** en `profiles`: el código la usa, conviene confirmar que exista en el schema.
- **RLS**: revisar/cerrar policies de todas las tablas (especialmente la de `jobs` para el profesional asignado, y las tablas nuevas del backoffice).
- **Políticas de Storage** para los buckets `job-photos`, `reports`, `licenses`.
- **Columnas de finalización** en `jobs` (`completion_photos`, `completion_message`) — confirmar que estén creadas.
- **Notificaciones push reales**: los avisos de `notification_queue` se ven en la campana de la app, pero todavía no se mandan como push.

---

## 📁 Estructura de carpetas

```
zapp-app/
├── db/
│   └── cleanup_keep_admins.sql     # reset de datos conservando admins
├── public/
│   └── icons/                      # íconos PWA
├── src/
│   ├── lib/
│   │   └── supabase.ts             # cliente Supabase
│   ├── types/
│   │   └── database.ts             # tipos de todas las tablas (a mano)
│   ├── router/                     # rutas + guards de auth/rol
│   ├── layouts/                    # AuthLayout, ClientLayout, ProfessionalLayout
│   ├── shared/                     # components, composables, utils reutilizables
│   ├── style.css                   # Tailwind v4 + tokens @theme (paleta)
│   └── modules/
│       ├── auth/                   # login, registro por rol, reset password
│       ├── jobs/                   # trabajos: cliente (publicar, pagar) y profesional (feed, finalizar)
│       ├── quotes/                 # presupuestos del profesional
│       ├── chat/                   # conversaciones realtime
│       ├── profiles/               # perfiles cliente/profesional, búsqueda, portfolio
│       └── plans/                  # planes Free/Premium
├── index.html                      # fonts (Arvo/Montserrat), meta PWA
├── vite.config.ts                  # Vite + Tailwind + PWA
└── .env                            # VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (no se commitea)
```

## [x] Lista de Promesas para la tesis
[x] Integración con mercadopago
[x] Sistema de refereidos
[x] Chequeo de matrículas de profesionales
[x] Notificaciones push

## [x] Lista de Pendientes
[x] Pulir sistema ads on
[x] Revisión experiencia de usuario
[x] Pantalla de notificaciones
[x] Pantalla de comprobante y descarga de archivo.

---

*Proyecto académico — Da Vinci. Marketplace Zapp (app PWA + backoffice). Bruno de Renzis - Axel Ian Cuz*
