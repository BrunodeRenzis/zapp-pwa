# Paleta de colores — Iteración A (Cálida y clara)

Documentación completa del sistema de color usado en la aplicación.

**Principio rector:** 60-30-10 con jerarquía tipográfica por color.
- **60%** crema (fondo dominante)
- **30%** azul-acero (estructura: header, marca, secundarios)
- **10%** amarillo (acento principal — CTA)
- Más: terracota (acento cálido secundario), azul-medio (texto secundario), blanco (superficies elevadas), dark (texto principal).

---

## 1. Paleta definida (`src/style.css`)

```css
@theme {
  --color-crema: #F9EFE5;            /* fondo principal */
  --color-crema-dark: #EFE2D4;       /* hover sobre crema, deshabilitados */
  --color-amarillo: #FEBD00;         /* CTA primario, identidad cliente */
  --color-amarillo-dark: #E5A800;    /* hover del amarillo, estado activo nav */
  --color-terracota: #D87D4A;        /* asteriscos obligatorios, identidad profesional */
  --color-terracota-dark: #C06A37;   /* hover del terracota */
  --color-azul-gris: #1E2A35;        /* texto principal sobre claro (era #000000) */
  --color-azul-gris-dark: #0F1820;   /* hover sobre azul-gris */
  --color-azul-acero: #375B8B;       /* estructura: header, botón secundario, bubble enviada */
  --color-azul-acero-dark: #2B4870;  /* hover sobre azul-acero */
  --color-azul-medio: #518394;       /* AGREGADO: texto secundario, labels, metadata */
  --color-azul-medio-dark: #3F6B7B;  /* hover sobre azul-medio */
  --color-dark: #1E2A35;             /* títulos, body principal */
}
```

### Mapeo a la paleta original

| Color original | Variable | Rol asignado |
|---|---|---|
| `#F9EFE5` | `--color-crema` | Fondo de la app (60% de la pantalla) |
| `#FEBD00` | `--color-amarillo` | CTAs primarios + identidad cliente (10% acento) |
| `#D87D4A` | `--color-terracota` | Identidad profesional + indicadores obligatorios |
| `#518394` | `--color-azul-medio` | Texto secundario, labels, bordes — el "puente" entre claros y oscuros |
| `#375B8B` | `--color-azul-acero` | Header, botón secundario, burbuja chat enviada (30% estructura) |
| `#1E2A35` | `--color-dark` / `--color-azul-gris` | Texto principal sobre fondo claro |
| Blanco | (literal `white` de Tailwind) | Fondo de cards, fondo de bottom nav, texto sobre azul-acero |

---

## 2. Uso de cada color, elemento por elemento

### `#F9EFE5` crema — fondo dominante

| Elemento | Archivo |
|---|---|
| Background de toda la app | `src/style.css` (#app) — `background-color: var(--color-crema)` |
| Fondo del área de mensajes en chat | `src/modules/chat/components/ChatWindow.vue` — `bg-crema` |
| Fondo del textarea del chat | `src/modules/chat/components/ChatWindow.vue` |
| Fondo de input deshabilitado (variante `-dark`) | `src/shared/components/AppInput.vue` — `disabled:bg-crema-dark` |
| Fondo del avatar del cliente en cards profesionales (variante `-dark`) | `src/modules/jobs/components/JobCard.vue` |

### `#FEBD00` amarillo — CTA primario + identidad cliente

| Elemento | Archivo |
|---|---|
| Botón primario (fondo) | `src/shared/components/AppButton.vue` — `bg-amarillo` |
| Hover del botón primario (variante `-dark`) | mismo archivo |
| Item activo del bottom nav (cliente) — texto `-dark` | `src/layouts/ClientLayout.vue` — `text-amarillo-dark` |
| Avatar del cliente en header (fondo al 20%) + inicial (texto) | `src/layouts/ClientLayout.vue` — `bg-amarillo/20 text-amarillo` |
| Avatar grande en perfil cliente (fondo al 20%) | `src/modules/profiles/views/ClientProfileView.vue` |
| Pastilla "Profesional" en header (fondo al 20%) | `src/layouts/ProfessionalLayout.vue` |
| Logo SVG (pieza superior — relleno `#FEBD00` literal) | `src/layouts/ClientLayout.vue`, `src/layouts/AuthLayout.vue` |

### `#D87D4A` terracota — identidad profesional + obligatoriedad

| Elemento | Archivo |
|---|---|
| Asterisco de campos requeridos en formularios | `src/shared/components/AppInput.vue`, `src/shared/components/AppSelect.vue`, `src/modules/jobs/views/client/CreateJobView.vue` — `text-terracota` |
| Avatar del profesional en header (fondo al 30%) + inicial | `src/layouts/ProfessionalLayout.vue` — `bg-terracota/30 text-terracota` |
| Avatar grande en perfil profesional (fondo al 20%) | `src/modules/profiles/views/ProfessionalProfileView.vue` |
| Item activo del bottom nav (profesional) | `src/layouts/ProfessionalLayout.vue` — `text-terracota` |
| Badge "terracota" | `src/shared/components/AppBadge.vue` — `bg-orange-100 text-terracota` |

### `#518394` azul-medio — texto secundario y bordes (color que sumamos)

| Elemento | Archivo |
|---|---|
| Labels de todos los formularios | `src/shared/components/AppInput.vue`, `src/shared/components/AppSelect.vue` |
| Hint debajo de inputs | `src/shared/components/AppInput.vue` |
| Label custom de "Descripción" y "Ubicación" | `src/modules/jobs/views/client/CreateJobView.vue` |
| Subtítulo "Hola, {nombre} 👋" | `src/modules/jobs/views/client/ClientJobsView.vue` |
| Subtítulo "Cliente · DNI ..." | `src/modules/profiles/views/ClientProfileView.vue` |
| Subtítulo "Calificación" en card de perfil | `src/modules/profiles/views/ClientProfileView.vue` |
| Subtítulos de perfil profesional (título profesional, DNI) | `src/modules/profiles/views/ProfessionalProfileView.vue` |
| Subtítulo "En tus rubros, {ciudad}" | `src/modules/jobs/views/professional/ProfessionalFeedView.vue` |
| Subtítulo "Trabajos a los que cotizaste" | `src/modules/quotes/views/ProfessionalQuotesView.vue` |
| Subtítulos empty-state (sin datos) en todas las vistas anteriores | mismos archivos |
| Subtítulos del login ("Ingresá a tu cuenta...", "Ingresá tu email...") | `src/modules/auth/views/LoginView.vue` |
| Link "¿Olvidaste la contraseña?" y "← Volver al login" | `src/modules/auth/views/LoginView.vue` |
| Texto "¿No tenés cuenta?" | `src/modules/auth/views/LoginView.vue` |
| Botón "← Volver" en create job | `src/modules/jobs/views/client/CreateJobView.vue` |
| Categoría, descripción, ubicación, fecha, info del cliente en JobCard | `src/modules/jobs/components/JobCard.vue` |
| Subtítulo del chat (job title) | `src/modules/chat/components/ChatWindow.vue` |
| Texto inactivo del bottom nav (cliente y profesional) | `src/layouts/ClientLayout.vue`, `src/layouts/ProfessionalLayout.vue` |
| Borde del bottom nav (al 25%) | mismos archivos |
| Borde de todas las cards (al 20%) | `src/shared/components/AppCard.vue`, `src/modules/jobs/components/JobCard.vue`, `src/modules/chat/components/ChatWindow.vue` |

### `#375B8B` azul-acero — estructura y marca

| Elemento | Archivo |
|---|---|
| Header sticky superior (ambos layouts) | `src/layouts/ClientLayout.vue`, `src/layouts/ProfessionalLayout.vue` — `bg-azul-acero` |
| Botón secundario (variante) | `src/shared/components/AppButton.vue` — `bg-azul-acero text-white` |
| Burbuja de mensaje propio (enviado) en chat | `src/modules/chat/components/ChatWindow.vue` — `bg-azul-acero text-white` |
| Anillo de foco en inputs y selects | `src/shared/components/AppInput.vue`, `src/shared/components/AppSelect.vue` — `focus:ring-azul-acero` |
| Hover de items inactivos del bottom nav | `src/layouts/ClientLayout.vue`, `src/layouts/ProfessionalLayout.vue` — `hover:text-azul-acero` |
| Link "Registrate" en login | `src/modules/auth/views/LoginView.vue` — `text-azul-acero` |
| Badge "azul-acero" | `src/shared/components/AppBadge.vue` — `bg-blue-100 text-azul-acero` |

### `#1E2A35` dark / azul-gris — texto principal

| Elemento | Archivo |
|---|---|
| Todos los títulos `h1`/`h2` de página | múltiples vistas — `text-dark` |
| Texto del botón primario (amarillo de fondo, texto oscuro) | `src/shared/components/AppButton.vue` |
| Valores escritos en los inputs (no labels) | `src/shared/components/AppInput.vue` — `text-dark` |
| Nombre del trabajo en JobCard | `src/modules/jobs/components/JobCard.vue` |
| Stats numéricos en perfil profesional (rating, reseñas, cancelados) | `src/modules/profiles/views/ProfessionalProfileView.vue` |
| Logo SVG en AuthLayout (pieza inferior — fill literal `#1E2A35`) | `src/layouts/AuthLayout.vue` |
| Texto "app" del brand en AuthLayout | `src/layouts/AuthLayout.vue` |

### Blanco (`white` literal de Tailwind) — superficies elevadas y texto sobre azul

| Elemento | Archivo |
|---|---|
| Fondo de toda card (AppCard + JobCard) | `src/shared/components/AppCard.vue`, `src/modules/jobs/components/JobCard.vue` |
| Fondo del bottom nav | `src/layouts/ClientLayout.vue`, `src/layouts/ProfessionalLayout.vue` |
| Texto sobre header azul-acero ("app", título) | `src/layouts/ClientLayout.vue` — `text-white` |
| Texto del botón secundario (azul-acero de fondo) | `src/shared/components/AppButton.vue` |
| Texto en burbuja de chat enviado | `src/modules/chat/components/ChatWindow.vue` |
| Logo SVG (pieza inferior en ClientLayout — fill literal `white`) | `src/layouts/ClientLayout.vue` |
| Fondo de inputs y selects | `src/shared/components/AppInput.vue`, `src/shared/components/AppSelect.vue` |
| Fondo del header y input del chat | `src/modules/chat/components/ChatWindow.vue` |

---

## 3. Qué se modificó respecto del estado original

| Archivo | Cambio |
|---|---|
| `src/style.css` | `--color-azul-gris` pasó de `#000000` → `#1E2A35` (era negro puro). Se agregó `--color-azul-medio: #518394` (faltaba en el mapeo). `#app` background era `--color-azul-acero` → ahora `--color-crema`. |
| `src/shared/components/AppCard.vue` | Borde `border-azul-gris/10` → `border-azul-medio/20` |
| `src/modules/jobs/components/JobCard.vue` | Borde a azul-medio/20. Textos secundarios (categoría, ubicación, fecha, info cliente) pasaron de `text-azul-gris` con opacidades → `text-azul-medio` con opacidades. |
| `src/shared/components/AppInput.vue`, `src/shared/components/AppSelect.vue` | Labels y hints `text-azul-gris` → `text-azul-medio` |
| `src/layouts/ClientLayout.vue`, `src/layouts/ProfessionalLayout.vue` | Bottom nav: texto inactivo `text-azul-gris/60` → `text-azul-medio`; hover `text-azul-gris` → `text-azul-acero`; borde `border-azul-gris/15` → `border-azul-medio/25` |
| `src/modules/jobs/views/client/ClientJobsView.vue`, `src/modules/profiles/views/ClientProfileView.vue`, `src/modules/jobs/views/client/CreateJobView.vue`, `src/modules/profiles/views/ProfessionalProfileView.vue`, `src/modules/jobs/views/professional/ProfessionalFeedView.vue`, `src/modules/quotes/views/ProfessionalQuotesView.vue` | Todos los subtítulos, metadata y empty states `text-azul-gris` → `text-azul-medio` |
| `src/modules/chat/views/ChatView.vue`, `src/modules/chat/components/ChatWindow.vue` | "← Volver", subtítulos y bordes pasaron de azul-gris a azul-medio |
| `src/modules/auth/views/LoginView.vue` | Subtítulos y links secundarios `text-azul-gris` → `text-azul-medio` |

---

## 4. Regla para mantener coherencia en pantallas nuevas

Jerarquía tipográfica con color, no solo con tamaño:

```
text-dark        (#1E2A35) → títulos + datos primarios (nombre, valor del input)
text-azul-medio  (#518394) → contexto (labels, subtítulos, metadata, fechas)
text-amarillo    (#FEBD00) → llamadas a la acción
text-terracota   (#D87D4A) → señalizaciones (obligatorio, identidad pro)
white                      → solo sobre azul-acero (header, botones secundarios, burbuja chat)
```

Los porcentajes (`/20`, `/25`, `/80`) son **opacidades** que aplican sobre el color base. Sirven para bordes muy sutiles (`/20`) o para texto menos importante (`/80`). Es la convención de Tailwind y respeta la paleta.

Si se agregan nuevas pantallas, siguiendo esta regla todo queda coherente sin tener que pensar el color caso por caso.
