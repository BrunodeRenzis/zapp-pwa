# Zapp

> Marketplace de servicios del hogar que conecta **clientes** con **profesionales** (plomeros, electricistas, gasistas, cerrajeros, etc.). Es **mobile-first**: se usa desde el navegador, se instala como **PWA** y también se arma como **app Android** con Capacitor.

Este repositorio (`zapp-pwa`) es la **app** para clientes y profesionales. Comparte la **misma base de Supabase** con otros dos proyectos:

| Proyecto | Para qué |
|---|---|
| **App** (este repo) | Clientes y profesionales: publicar, presupuestar, pagar, chatear, calificar. |
| **Backoffice** (`zapp-backoffice`) | El equipo de Zapp modera usuarios, acreditaciones, denuncias, retiros, pagos y Premium. Tiene su propio README. |
| **Landing** | Página pública. Sus botones llevan al registro (con el tipo de cuenta elegido) o a instalar la app. |

---

## 📑 Índice

1. [De qué se trata](#-de-qué-se-trata)
2. [Tecnologías](#️-tecnologías)
3. [Cómo levantar el proyecto](#-cómo-levantar-el-proyecto)
4. [App Android (APK)](#-app-android-apk)
5. [Funcionalidades](#-funcionalidades)
6. [Pagos con MercadoPago](#-pagos-con-mercadopago)
7. [Supabase](#️-supabase)
8. [El backoffice](#️-el-backoffice)
9. [Estado del proyecto](#-estado-del-proyecto)
10. [Estructura de carpetas](#-estructura-de-carpetas)
11. [Íconos](#íconos)
12. [Créditos](#créditos)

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

## 🛠️ Tecnologías

### Frontend
- **Vite 8**: bundler y servidor de desarrollo.
- **Vue 3.5** con `<script setup lang="ts">` (Composition API) y **TypeScript 6**.
- **Pinia 3** (estado global) y **Vue Router 4** (rutas con control de sesión y de tipo de cuenta).
- **Tailwind CSS v4** con `@tailwindcss/vite` y `@tailwindcss/forms`. **No hay `tailwind.config.js`**: los colores y las fuentes se definen con `@theme {}` en `src/style.css`.
- **yup**: validación de formularios (`src/shared/utils/validation.ts` y `src/modules/profiles/utils/certificationRules.ts`).
- **Leaflet + OpenStreetMap**: mapas y ubicación.
- **Swiper**: carruseles (galería y acreditaciones).
- **date-fns** (fechas en español) y **@vueuse/core**.
- **vite-plugin-pwa**: manifest y service worker (instalable).
- **Capacitor 8**: app Android (plugins App, Browser, Share y Status Bar).

### Backend
- **Supabase**, sin servidor propio:
  - **Auth**: email y contraseña.
  - **Postgres** con **RLS** (seguridad por fila), funciones y triggers.
  - **Realtime**: chat, avisos y estados que se actualizan sin recargar.
  - **Storage**: avatares, fotos de trabajos, evidencia de denuncias y acreditaciones.
  - **Edge Functions** (Deno): MercadoPago y alta de admins del backoffice.
  - **pg_cron**: vencimientos y confirmación automática.
- **MercadoPago Checkout Pro**, con cuentas de prueba.
- **Vercel**: `vercel.json` devuelve `index.html` en cualquier ruta (SPA).

### Colores (tokens en `src/style.css`)
| Token | Hex | Uso |
|---|---|---|
| `crema` | `#F9EFE5` | Fondo general |
| `amarillo` | `#FEBD00` | Marca, botón de publicar, acciones destacadas |
| `terracota` | `#D87D4A` | Acciones secundarias y de peligro |
| `azul-medio` | `#518394` | Texto secundario |
| `azul-gris` | `#000000` | Bordes y detalles (casi siempre con transparencia) |
| `azul-acero` | `#375B8B` | Barras, títulos y botón principal |
| `dark` | `#1E2A35` | Texto principal |

Cada color tiene su versión `-dark` para el hover. Tipografías: **Arvo** (títulos) y **Montserrat** (texto), de Google Fonts en `index.html`.

---

## 🚀 Cómo levantar el proyecto

### Requisitos
- **Node.js 20+** (recomendado 22) y **npm**.

### 1) Variables de entorno

El repo ya trae **`.env`** (web) y **`.env.android`** (APK) con la URL y la clave pública de Supabase del equipo: no hace falta crear nada. Para apuntar a otro proyecto de Supabase, copiar `.env.example` a **`.env.local`**, que pisa al `.env` y no se sube a git.

| Variable | Para qué |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (*publishable*) de Supabase. |
| `VITE_APP_URL` | Solo el APK: dirección HTTPS de la web publicada. De ahí salen los links de referidos y de recuperación de contraseña, y la dirección a la que vuelve MercadoPago. |
| `VITE_MAX_UNPUBLISHED_JOBS` | Opcional, solo desarrollo (en `.env.local`): trabajos finalizados sin publicar que se toleran antes de bloquear nuevos presupuestos. Por defecto 0. |

> La clave pública está pensada para el navegador: la seguridad la ponen las **policies de RLS**. Los secretos (el Access Token de MercadoPago y la service role) viven en Supabase, nunca en un `.env` del frontend (ver `supabase/functions/README.md`).

### 2) Comandos

```bash
npm install        # instala las dependencias
npm run dev        # servidor de desarrollo → http://localhost:5173
npm run build      # chequea los tipos (vue-tsc) y arma la web en dist/
npm run preview    # sirve lo armado en dist/
```

Para probar desde el celular, o volver de MercadoPago con HTTPS, se puede exponer el servidor con **ngrok**: `vite.config.ts` ya acepta esos dominios.

### 3) Backoffice

Está en su propio repo (`zapp-backoffice`) y corre en `http://localhost:5174`, con la misma base. Usa otra clave de sesión (`zapp-admin-auth`), así que la app y el backoffice pueden estar abiertos a la vez en `localhost` sin cerrarse la sesión uno al otro.

---

## 📱 App Android (APK)

La misma base de código se arma como app Android con [Capacitor](https://capacitorjs.com) (WebView nativo). **La PWA no cambia**: el build normal sigue igual y el APK usa su propio modo (`--mode android`), sin service worker.

**Qué cambia en la app nativa.** Todo está en [`src/lib/platform.ts`](src/lib/platform.ts) y [`src/lib/native.ts`](src/lib/native.ts); en el navegador cada función hace lo de siempre.

| Tema | Navegador / PWA | App Android |
|---|---|---|
| Dirección pública (`appOrigin()`) | `window.location.origin` | `VITE_APP_URL` (en el APK `origin` es `https://localhost`) |
| Pago con MercadoPago (`openCheckout()`) | Redirige la pestaña | Chrome Custom Tab; al volver consulta el estado del pago |
| Compartir (`shareLink()`) | `navigator.share` o copiar el link | Menú nativo de Android (plugin Share) |
| Links `zapp://ruta` | — | Abren la app y van a `/ruta` |

**Requisitos:** Android Studio (trae el JDK y el SDK).

```bash
npm run build:android     # chequea tipos + build web (modo android) + cap sync
npm run android:open      # abre el proyecto en Android Studio (Run ▶ para probar)
```

APK de prueba por línea de comandos (PowerShell):

```powershell
$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"
cd android; .\gradlew assembleDebug
# Queda en android/app/build/outputs/apk/debug/app-debug.apk
```

> `android/local.properties` lo crea Android Studio (o a mano: `sdk.dir=C:/Users/<vos>/AppData/Local/Android/Sdk`, **con barras normales**). No se sube a git.

**Íconos y splash:** salen de `assets/` (`icon-only`, `icon-foreground`, `icon-background`, `splash`, `splash-dark`). Para regenerarlos: `npx capacitor-assets generate --android --assetPath assets`.

**Pendiente antes de publicar en Google Play:**
- **Volver de MercadoPago directo a la app (App Links):** necesita un dominio HTTPS propio, agregarlo al `AndroidManifest.xml` (`autoVerify`) y publicar `/.well-known/assetlinks.json`. Mientras tanto, al cerrar la pestaña de pago la app consulta el estado del pago sola.
- **Firmar el APK/AAB de release** con un keystore propio (Google Play pide AAB: `.\gradlew bundleRelease`).
- **Premium en Google Play:** Google suele exigir Play Billing para suscripciones digitales; hoy el Premium se cobra con MercadoPago.
- Para usar el link de recuperación de contraseña desde la app, agregar `VITE_APP_URL` a las *Redirect URLs* de Supabase Auth.

---

## ✅ Funcionalidades

### 🔐 Ingreso y registro (`auth`)
- **Registro en pasos según el tipo de cuenta**: datos personales, ubicación en el mapa y, para profesionales, rubros y acreditación con foto. En el primer paso avisa si el email o el DNI ya están en otra cuenta.
- **Desde la landing**: `?role=client` o `?role=professional` marca el tipo de cuenta, y `?redirect=` lleva, después de ingresar o registrarse, a la pantalla a la que iba (solo rutas de la propia app).
- **Ingreso** y **recuperación de contraseña**.
- **Rutas protegidas**: cada ruta declara `meta: { requiresAuth, role }` y el router manda a cada uno a su lado.
- **Cuenta bloqueada** desde el backoffice: la app cierra la sesión en el momento y muestra el motivo en el ingreso.
- **Instalar la app**: pantalla `/install` (Android, computadora e iPhone) y aviso debajo de la barra cuando se usa desde el navegador.

### 👤 Cliente (`jobs`, `profiles`, `favorites`)
- **Publicar un trabajo**: título, descripción, rubro, urgencia (urgente, esta semana o sin urgencia), ubicación y hasta 3 fotos.
- **Mis solicitudes** y **En curso**, con filtros por estado y cantidad de presupuestos.
- **Presupuestos recibidos**: calificación, distancia, precio, mensaje y fecha y hora estimadas. Se ordenan por relevancia (puntuación con un plus para los profesionales con Premium, que llevan la insignia "Destacado"), precio, distancia o puntuación. "Recomendado" aparece con 3 reseñas o más y promedio de 4,5 o más.
- **Aceptar y pagar**: confirmar el presupuesto, ver el resumen (comisión y descuento por referidos) y pagar con MercadoPago. Hay pantallas de pago aprobado, pendiente y rechazado.
- **Comprobante de pago** (`ReceiptView`): desde "Ver mi comprobante" y desde el detalle de cualquier trabajo pagado. Muestra el trabajo, las partes, el medio y el número de operación de MercadoPago, el estado (en garantía, liberado o reembolsado) y el detalle del monto. El profesional ve además la comisión y lo que cobra. Aclara que no es válido como factura. No se descarga: con verlo en la app alcanza.
- **Pedido directo** a un profesional, sin publicarlo para todos (Premium).
- **Buscar profesionales** por oficio o nombre y guardarlos en **favoritos**. Aparecen solo los verificados, ordenados por puntuación con un plus para los que tienen Premium (o por cercanía, si se elige).
- **Puntuación para ordenar** (`src/shared/utils/rating.ts`): pesa la cantidad de reseñas, como si cada profesional arrancara con 3 reseñas de 4 estrellas. Así, una sola reseña de 5 (4,25) no queda arriba de 30 reseñas de 4,9 (4,82). El Premium suma 0,3: ayuda, pero un Premium mal puntuado no pasa adelante de uno bien puntuado. Las estrellas que se muestran siguen siendo el promedio real.
- **Perfil público del profesional**: rubros, calificación, galería de antes y después, y acreditaciones.
- **Confirmar** que el trabajo terminó, **calificar**, **cancelar** (con devolución) y **denunciar**.
- **Plan gratis**: hasta 2 trabajos publicados a la vez; al llegar al límite aparece la invitación a Premium.

### 🔧 Profesional (`jobs`, `quotes`, `profiles`, `earnings`)
- **Inicio** con los trabajos de sus rubros y los pedidos directos.
- **Enviar presupuesto** con precio, mensaje, fecha y hora. Solo puede el profesional **verificado** por el backoffice; si no lo está, la app le explica por qué.
- **Mis presupuestos**: enviados y trabajos asignados, con su estado.
- **Finalizar el trabajo** con fotos y mensaje, **calificar al cliente** y **contar su versión** si lo denuncian.
- **Perfil**: datos y foto, rubros (1 en el plan gratis y hasta 10 con Premium; los de más se pausan si vence el Premium), galería y **acreditaciones** (cargarlas, ver si están en revisión, aprobadas, rechazadas o vencidas, y volver a subir una rechazada).
- **Mis ganancias**: lo que está en garantía, lo disponible y los **retiros** a CVU, CBU (con dígitos verificadores) o alias. Cada trabajo cobrado abre su comprobante.

### 💬 Chat y avisos (`chat`)
- **Chat en tiempo real** por trabajo, desde que se confirma el pago: leído y no leído, y el estado del trabajo en la lista de conversaciones.
- **Campana** con los mensajes nuevos y los **Avisos de Zapp** (`notification_queue`): denuncia resuelta, retiro transferido o rechazado, etc. Se marcan vistos al abrirla y se borran con la X.
- Los estados de trabajos, presupuestos, pagos y Premium se actualizan **sin recargar** (Supabase Realtime, `useLiveRefresh`).

### 💎 Planes y referidos (`plans`, `referrals`)
- **Premium** es un pase de **30 días** que se paga con MercadoPago. Se puede cancelar y sigue activo hasta que vence; el vencimiento lo hace la base sola (`pg_cron`). Da más rubros, trabajos ilimitados, pedido directo y una comisión menor; al profesional, además, le suma un plus en el orden de la búsqueda y de los presupuestos.
- `profiles.is_premium` lo mantiene la base cuando se acredita el pago: el usuario no puede cambiárselo desde la app (`supabase/sql/07`).
- **Referidos**: cada usuario tiene su código y su link. Quien se registra con él recibe un 10 % de descuento en un trabajo (cliente) o un trabajo sin comisión (profesional), y quien invitó gana su beneficio cuando el invitado completa su primer trabajo. Los beneficios se aplican solos en el próximo pago.

---

## 💳 Pagos con MercadoPago

La integración es **Checkout Pro** y la parte con el Access Token secreto vive en **Edge Functions** de Supabase (`supabase/functions/`):

| Function | Qué hace |
|---|---|
| `create-preference` | Arma el pago del **Premium**. |
| `create-job-preference` | Arma el pago de un **trabajo** (monto leído de la base, comisión y beneficios de referidos). |
| `mp-webhook` | Recibe el aviso de MercadoPago, verifica el pago y lo aplica: activa el Premium o pone el pago del trabajo en garantía y lo pasa a "en curso". |
| `refund-job-payment` | Devuelve el pago de un trabajo cancelado (si sigue en garantía). |
| `create-admin` | No es de pagos: da de alta admins del backoffice. |

**Pago de un trabajo, paso a paso:** `pending` → MercadoPago lo aprueba → `approved` (en garantía, trabajo en curso y chat abierto) → el cliente confirma o pasan 3 días → `released` (disponible en "Mis ganancias") → el profesional pide el retiro y el equipo lo transfiere desde el backoffice. Si se cancela antes, el pago pasa a `refunded`.

MercadoPago vuelve a la misma dirección desde la que se pagó (`return_origin`), así cada uno vuelve con su sesión. Los secretos, el despliegue y el detalle de cada función están en **[`supabase/functions/README.md`](supabase/functions/README.md)**.

---

## 🗄️ Supabase

Todo el backend vive en un único proyecto de Supabase (ref `gsdloypnhwsagdkkiwwo`). `src/lib/supabase.ts` crea el cliente con la sesión guardada en `localStorage`.

### Cambios de base de datos

Los cambios hechos desde que arrancó el proyecto están en **`supabase/sql/`**, numerados del 01 al 22, cada uno con su rollback. Se corren **a mano y en orden** desde el SQL Editor. Qué hace cada uno, de qué depende y si ya está aplicado está en **[`supabase/sql/README.md`](supabase/sql/README.md)**.

`supabase-setup.sql`, en la raíz, es lo primero que se corrió: las policies de RLS de las tablas originales, la columna `dni`, el Realtime de los mensajes y el bucket `avatars`.

### Datos de demo (seed)

`npm run seed` vacía la base (conserva las cuentas del backoffice y los catálogos) y la carga con datos de demo: profesionales con foto, acreditaciones y galería, clientes y trabajos en todos los estados. Necesita la clave de servicio en un archivo local y pide confirmación antes de borrar. Cómo usarlo y qué carga: **[`supabase/seed/README.md`](supabase/seed/README.md)**. Las cuentas de la demo, con qué mostrar en cada una: **[`supabase/seed/CUENTAS.md`](supabase/seed/CUENTAS.md)**.

### Tablas (schema `public`)

> Los tipos TypeScript de las tablas que usa la app están en [`src/types/database.ts`](src/types/database.ts), escritos a mano.

**De la app:**

| Tabla | Para qué |
|---|---|
| `profiles` | Datos de cada usuario. Su `id` es el de `auth.users`. Incluye tipo de cuenta, calificación, ubicación, Premium, verificación y bloqueo. |
| `service_categories` | Rubros (12). |
| `professional_services` | Qué rubros ofrece cada profesional. |
| `jobs` | Trabajos: estado, ubicación, fotos, profesional elegido, fotos y mensaje de cierre. |
| `job_quotes` | Presupuestos, con fecha y hora estimadas. |
| `conversations` / `messages` | Chat: una conversación por trabajo y sus mensajes (en tiempo real). |
| `reviews` | Calificaciones entre cliente y profesional. |
| `portfolio_items` | Galería de antes y después del profesional. |
| `certifications` | Acreditaciones del profesional (matrícula, certificación, etc.) y su revisión. |
| `favorite_professionals` | Favoritos del cliente. |
| `job_payments` | Pagos de trabajos: monto, comisión, neto del profesional y estado (garantía, liberado, devuelto). |
| `withdrawal_requests` | Pedidos de retiro de los profesionales. |
| `plans` / `user_subscriptions` / `subscription_payments` | Planes, suscripciones Premium y sus pagos. |
| `referral_codes` / `referrals` / `user_benefits` | Códigos de referidos, invitaciones y beneficios. |
| `platform_settings` | Comisión de Zapp (plan gratis y Premium). |

**Del backoffice** (la app lee algunas):

| Tabla | Para qué |
|---|---|
| `roles` / `user_roles` | Roles del equipo (`admin`, `super_admin`). **Es lo que da acceso al backoffice.** |
| `reports` | Denuncias: quién, a quién, sobre qué trabajo, motivo y evidencia. |
| `notification_queue` | Avisos a los usuarios. Se ven en la campana de la app (`supabase/sql/17`); el envío push está pendiente. |
| `admin_audit_log` | Registro de lo que hacen los admins. |
| `push_tokens` | Tokens para notificaciones push *(todavía sin uso)*. |

> ⚠️ **Referencia circular**: `jobs.accepted_quote_id` apunta a `job_quotes` y `job_quotes.job_id` apunta a `jobs`. Para borrar presupuestos, primero hay que poner en NULL `jobs.accepted_quote_id`.

### Storage (buckets)

| Bucket | Contenido |
|---|---|
| `avatars` | Fotos de perfil. |
| `job-photos` | Fotos de los trabajos (del pedido y del cierre). |
| `reports` | Evidencia de las denuncias. |
| `licenses` | Fotos de las acreditaciones. |

> Supabase **no deja borrar** `storage.objects` por SQL (trigger `protect_delete`). Para vaciar un bucket: **Storage → Empty bucket** en el panel, o la Storage API.

### Auth
- Email y contraseña. Cada usuario de `auth.users` tiene su fila en `public.profiles` con el mismo `id`.
- **Nunca crear usuarios de auth con SQL**: rompe las identidades y el ingreso. Crearlos desde el panel o por la API.
- **Borrarlos** por SQL sí es seguro (la cascada limpia identidades y sesiones), pero lo más prolijo es desde Authentication → Users.

### RLS
La seguridad está en las policies de cada tabla. Algo a tener en cuenta: **un UPDATE que la RLS no deja pasar responde 204 con 0 filas, sin error.** Por eso el código pide `.select()` después de actualizar y controla que haya vuelto la fila.

### Tipos generados (opcional)
```bash
npx supabase gen types typescript --project-id gsdloypnhwsagdkkiwwo > src/types/supabase.ts
```

---

## 🛡️ El backoffice

Es una **web aparte** (`zapp-backoffice`, no es PWA) para el equipo de Zapp. Usa la misma base y corre en `http://localhost:5174`. El detalle de cada pantalla está en su README.

### Acceso
El ingreso del backoffice controla **dos cosas**, y `profiles` no es una de ellas:

1. **`auth.users`**: la contraseña (el mismo Auth que la app).
2. **`user_roles`**: que tenga el rol `admin` o `super_admin` vigente. Si no lo tiene, lo rechaza y cierra la sesión.

Por eso un admin puede **no tener fila en `profiles`** y entrar igual: `profiles` solo se usa para mostrar su nombre.

### Alta de admins
- Los admins **no se registran desde la app**. Un **super_admin** los da de alta por email desde la pantalla **Administradores**, con la Edge Function **`create-admin`**:
  - si el email ya tiene cuenta, le agrega el rol `admin` (o se lo renueva si estaba vencido);
  - si no, le manda una **invitación** con un link a **Creá tu contraseña** (`/set-password` del backoffice);
  - si la cuenta nunca entró, la vuelve a mandar.
- La dirección `…/set-password` del backoffice tiene que estar en **Authentication → URL Configuration → Redirect URLs**.
- Con `supabase/sql/22`, desde la API ningún admin puede darse ni cambiar roles: darlo lo hace solo `create-admin` y sacarlo, solo un super_admin (y solo el rol `admin`).

### Qué se hace en el backoffice

| Pantalla | Función |
|---|---|
| **Resumen** | Usuarios, bloqueados, denuncias pendientes, retiros por transferir, reembolsos pendientes, lo ganado en el mes, Premium activos y acreditaciones por revisar. |
| **Usuarios** | Lista con filtros y detalle con **bloquear o desbloquear** con motivo (la app saca al usuario en el momento). |
| **Validación de perfil y certificaciones** | Aprobar o rechazar acreditaciones y perfiles. |
| **Denuncias** | Por trabajo, con la denuncia del cliente y la versión del profesional. Con el pago en garantía se **libera** al profesional o se **devuelve** al cliente; sin pago, se **desestima** o se **bloquea**. |
| **Retiros** | Copiar el CVU o alias y marcar como transferido, o rechazar con motivo. |
| **Pagos y comisiones** | Pagos de trabajos, lo que gana Zapp, **reembolsos pendientes** (con botón para reintentar) y cambio de la comisión. |
| **Premium** | Suscripciones activas, canceladas y vencidas, y lo cobrado. |
| **Administradores** *(solo super_admin)* | Dar de alta admins por email y sacarles el rol. |

```
            ┌─────────────────────┐
            │  Supabase (único)   │
            │ Auth · DB · Storage │
            │  Edge Functions     │
            └──────────┬──────────┘
                       │  misma base
          ┌────────────┴────────────┐
          │                         │
   ┌──────▼───────┐          ┌──────▼──────────┐
   │   zapp-pwa   │          │ zapp-backoffice │
   │  (app, PWA)  │          │   (equipo)      │
   │    :5173     │          │     :5174       │
   └──────────────┘          └─────────────────┘
```

---

## 📊 Estado del proyecto

### ✅ Lo que está
- App completa para clientes y profesionales: registro por tipo de cuenta, ingreso, instalable como PWA y como APK.
- Flujo del cliente: publicar, pedido directo, recibir presupuestos, **pagar con MercadoPago** (pago en garantía), chat, confirmar, calificar, cancelar con devolución y denunciar.
- Flujo del profesional: trabajos de sus rubros, presupuestos con fecha y hora, finalizar, calificar, contar su versión, ganancias y retiros.
- Premium (pase de 30 días), referidos, favoritos, acreditaciones con vencimiento y avisos en la campana.
- Backoffice: resumen, usuarios y bloqueo, acreditaciones, denuncias con decisión sobre el pago, retiros, pagos y comisiones, Premium y administradores.
- Íconos como archivos, encabezados en orden y sin errores en la consola; build sin errores de tipos (`vue-tsc` + `vite build`).

### ⚠️ Lo que falta
- **Notificaciones push**: los avisos se ven en la campana, pero todavía no llegan como push al celular.
- **Lo que promete la tabla de planes y todavía no existe**: publicidad en el plan gratis, y alertas de trabajo y métricas para el profesional Premium.
- **Para producción**: credenciales reales de MercadoPago (hoy es una cuenta de prueba), la dirección publicada en `RETURN_ORIGINS`, y las direcciones publicadas de la app y del `/set-password` del backoffice en las *Redirect URLs* de Supabase.
- Revisar las policies de Storage de los buckets `job-photos`, `reports` y `licenses`.
- Lo que falta para Google Play (ver [App Android](#-app-android-apk)).

### Promesas para la tesis
- [x] Integración con MercadoPago
- [x] Sistema de referidos
- [x] Chequeo de matrículas de profesionales
- [ ] Notificaciones push (los avisos ya se ven en la campana; falta el envío push)

### Pendientes
- [ ] Pulir el sistema de publicidad (no hay anuncios en la app)
- [x] Revisión de la experiencia de usuario
- [x] Pantalla de notificaciones (campana con mensajes y avisos)
- [x] Pantalla de comprobante (la descarga del archivo quedó afuera: se decidió que no hacía falta)

---

## 📁 Estructura de carpetas

```
zapp-pwa/
├── android/                        # proyecto Android de Capacitor
├── assets/                         # ícono y splash del APK (fuente de capacitor-assets)
├── public/
│   ├── favicon.svg
│   └── icons/                      # íconos de la PWA
├── supabase/
│   ├── functions/                  # Edge Functions (MercadoPago y create-admin) + README
│   ├── sql/                        # cambios de base 01–22 con rollback + README
│   └── seed/                       # datos de demo: script, datos, fotos y README
├── supabase-setup.sql              # policies RLS iniciales, columna dni y bucket avatars
├── src/
│   ├── assets/
│   │   ├── iconos/                 # un .svg por ícono (toman el color del texto)
│   │   ├── marca/                  # patrón de Z, puntos, esquinas y pantalla de carga
│   │   └── logo.svg
│   ├── iconos.css                  # una clase por ícono: icono-<nombre>
│   ├── style.css                   # Tailwind v4 + tokens @theme
│   ├── lib/                        # cliente Supabase, Edge Functions, mensajes de error, web vs APK
│   ├── router/                     # rutas y control de sesión y tipo de cuenta
│   ├── layouts/                    # AuthLayout, ClientLayout, ProfessionalLayout
│   ├── shared/                     # componentes, composables y utilidades comunes
│   ├── types/
│   │   └── database.ts             # tipos de las tablas (a mano)
│   └── modules/
│       ├── auth/                   # ingreso, registro, recuperar contraseña, instalar
│       ├── jobs/                   # trabajos del cliente y del profesional, pagos
│       ├── quotes/                 # presupuestos del profesional
│       ├── chat/                   # chat, campana y avisos
│       ├── profiles/               # perfiles, búsqueda, galería y acreditaciones
│       ├── favorites/              # favoritos
│       ├── plans/                  # planes y resultado del pago de Premium
│       ├── referrals/              # referidos
│       └── earnings/               # ganancias y retiros
├── capacitor.config.ts             # configuración del APK
├── index.html                      # fuentes y meta de la PWA
├── vercel.json                     # SPA en Vercel
├── vite.config.ts                  # Vite + Tailwind + PWA (y modo android)
├── .env / .env.android             # URL y clave pública de Supabase (web y APK)
└── .env.example                    # plantilla con todas las variables
```

## Íconos

Los íconos son archivos `.svg` en `src/assets/iconos` y se muestran con `<AppIcon name="..." :size="16" />`. El color lo toman del texto (`text-*`), así que cambian solos con los estados (activo, hover, deshabilitado). Si el ícono dice algo que no está escrito al lado, se le pasa `label` para el lector de pantalla. Para sumar uno:

1. Guardar el archivo en `src/assets/iconos/<nombre>.svg` (trazo negro, `viewBox="0 0 24 24"`).
2. Agregar su clase en `src/iconos.css`: `.icono-<nombre> { -webkit-mask-image: url(...); mask-image: url(...); }`.
3. Sumar el nombre al tipo `IconName` de `src/shared/utils/icons.ts`.

Los que llevan varios colores (logo, puntos, esquinas, pantalla de carga) van como `<img>` desde `src/assets` y `src/assets/marca`.

## Créditos

- Íconos basados en [Lucide](https://lucide.dev) (licencia ISC).
- Tipografías Montserrat y Arvo, de Google Fonts (licencia SIL Open Font License).

---

*Proyecto académico — Da Vinci. Marketplace Zapp (app, backoffice y landing). Bruno de Renzis - Axel Ian Cuz*
