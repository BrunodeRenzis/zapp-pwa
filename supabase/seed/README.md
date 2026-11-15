# Seed de la base

Vacía la base de Supabase y la carga con datos de demo: profesionales con foto, rubros, acreditaciones y galería; clientes; trabajos en todos los estados con presupuestos, pagos, chats y reseñas; Premium, referidos, retiros, denuncias y avisos.

> ⚠️ La base es **compartida**. Avisá al equipo antes de correrlo: las cuentas de prueba que no son del backoffice desaparecen.

## Qué conserva y qué borra

- **Conserva:** las cuentas del backoffice (todo usuario con fila en `user_roles`), sus perfiles y fotos, y los catálogos: `roles`, `service_categories`, `plans` y `platform_settings`.
- **Borra:** todas las demás cuentas de Auth, sus perfiles y todo lo transaccional (trabajos, presupuestos, pagos, chats, reseñas, acreditaciones, Premium, referidos, retiros, denuncias, avisos y el registro del backoffice), y vacía los buckets `avatars`, `job-photos`, `licenses`, `reports` y `portfolio`.

Las cuentas se crean con la API de Auth (nunca por SQL) y las fotos se suben a Storage con las mismas rutas que usa la app.

## Cómo correrlo

1. Copiá `.env.seed.example` como `.env.seed.local` en esta carpeta y completá `SUPABASE_SERVICE_ROLE_KEY` y `SEED_PASSWORD`. Ese archivo no se sube a git.
2. Desde la raíz del proyecto:

```bash
npm run seed -- --validar   # revisa los datos sin conectarse
npm run seed -- --prueba    # se conecta y muestra qué borraría, sin cambiar nada
npm run seed                # borra y carga (pide escribir BORRAR para seguir)
```

Si algo falla a la mitad, se corrige y se vuelve a correr: siempre empieza borrando. Antes de borrar crea y borra una cuenta de prueba, así un problema con el dominio de los emails no deja la base vacía.

## Qué carga

- **27 cuentas:** 15 profesionales (al menos uno por rubro) y 12 clientes. Los emails son `nombre.apellido@zapp.test` y todas usan la contraseña de `SEED_PASSWORD`.
- **63 trabajos:** abiertos (entre ellos uno de plomería y uno de gas sin presupuestos, para mostrar en vivo cómo presupuestan Laura o Carlos), con presupuestos, pedidos directos, en curso, terminados esperando confirmación, uno con denuncia pendiente, completados con reseñas y galería, y cancelados (con y sin reembolso). "Urgente" solo aparece en trabajos de clientes con Premium, como en la app.
- **Reseñas y favoritos:** 10 profesionales con 3 reseñas o más (la app los marca como "Recomendado") y otros con una sola; 21 favoritos repartidos entre 8 clientes.
- **Casos para el backoffice:** acreditaciones en revisión, rechazada y vencida; un profesional sin verificar; denuncias pendiente y resueltas; retiros pedidos, transferidos y rechazado; un cliente bloqueado; Premium activo, cancelado y vencido (con un rubro pausado).

Todas las cuentas, con sus rubros, plan, zona, trabajos y qué mostrar con cada una, están en **[`CUENTAS.md`](CUENTAS.md)**. Las más útiles para probar:

| Email | Qué es |
|---|---|
| `juan.perez@zapp.test` | Cliente con Premium (pedidos directos, varios trabajos) |
| `mariana.silva@zapp.test` | Cliente con plan gratis |
| `martin.gomez@zapp.test` | Profesional con Premium, ganancias y retiros |
| `laura.mendez@zapp.test` | Profesional con plan gratis |
| `lucas.benitez@zapp.test` | Profesional recién registrado, sin verificar |

## A tener en cuenta

- **Los pagos del seed no existen en MercadoPago**, aunque sus números de operación tengan el mismo formato (empiezan con 98 o 97). Un trabajo cargado "en garantía" no se puede reembolsar de verdad: si se cancela, el backoffice lo muestra como reembolso pendiente. Para mostrar un pago, hacé uno nuevo con la cuenta de prueba.
- **Las fechas son relativas al momento en que se corre** (por ejemplo, "publicado hace 3 horas"). Conviene correrlo cerca de la demo. Las credenciales de ejemplo tienen sus fechas impresas y no cambian.
- Las tareas programadas siguen corriendo: los trabajos terminados se confirman solos a los 3 días y los Premium vencen en su fecha.

## Archivos

- `datos.mjs`: personas, trabajos y sus historias. Para cambiar la demo, se edita acá y se corre `--validar`.
- `CUENTAS.md`: cuadro con todas las cuentas y un guion de qué mostrar en la presentación. Si se cambian los datos, hay que actualizarlo.
- `seed.mjs`: el script.
- `imagenes/perfiles` y `imagenes/trabajos`: fotos de [Pexels](https://www.pexels.com/license/), de uso libre (detalle en `imagenes/CREDITOS.txt`).
- `imagenes/acreditaciones`: credenciales ficticias, marcadas como "Documento de ejemplo" y "No es una credencial real".
