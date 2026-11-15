# Cuentas de la demo

Cuentas que carga `npm run seed`. **Todas usan la misma contraseña: la de `SEED_PASSWORD`** en `supabase/seed/.env.seed.local` (no está en el repo).
Los emails son con el dominio `zapp.test`; si al correr el seed se usó otro `SEED_EMAIL_DOMAIN`, cambia esa parte.

> Las fechas de la demo son relativas al día en que se corrió el seed, y los trabajos terminados se confirman solos a los 3 días: el de Camila con Gustavo, al día siguiente de correrlo; los de Mariana y Rocío, a los dos días. Si la presentación es más adelante, volvé a correr el seed el día anterior.

## Para la presentación

| Qué mostrar | Cuenta | Dónde |
|---|---|---|
| Pagar un presupuesto con MercadoPago | juan.perez@zapp.test | Solicitudes → «Cambiar la canilla del baño» → presupuesto de Carlos |
| Confirmar un trabajo terminado y calificar | mariana.silva@zapp.test | Solicitudes → «Cambiar la grifería de la cocina» |
| Ver el comprobante de un pago | juan.perez@zapp.test | Detalle de un trabajo pagado → ícono de comprobante |
| Enviar un presupuesto | laura.mendez@zapp.test | Inicio → «Gotea la conexión del inodoro» (de Florencia) |
| Presupuestar un trabajo urgente | carlos.ruiz@zapp.test | Inicio → «El calefón se apaga solo» (de Camila, urgente) |
| Finalizar un trabajo con fotos | martin.gomez@zapp.test | Presupuestos → «Cambiar la instalación de luz del quincho» (tener una foto a mano) |
| Profesional sin verificar | lucas.benitez@zapp.test | Inicio → cualquier trabajo de plomería: no lo deja presupuestar |
| Ganancias, retiros y comprobantes | martin.gomez@zapp.test | Perfil → Mis ganancias |
| Chat en tiempo real | juan.perez@zapp.test y matias.herrera@zapp.test | Chat → «Service y carga de gas a dos aires» (en dos navegadores) |
| Denuncia y versión del profesional | federico.acosta@zapp.test / roberto.alvarez@zapp.test | «Colocar cerámicos en el baño» |
| Premium vencido con rubro pausado | andrea.gimenez@zapp.test | Perfil → Mis rubros |
| Cuenta bloqueada | tomas.ibarra@zapp.test | Al iniciar sesión muestra el motivo del bloqueo |
| Referidos | juan.perez@zapp.test (código JUAN7F2) | Perfil → Referidos: un invitado completado y un beneficio disponible |

## Profesionales

| Nombre | Email | Rubros | Plan | Verificación | Zona | Reseñas | Qué tiene para mostrar |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Martín Gómez | martin.gomez@zapp.test | Electricista, Técnico de aire acondicionado | Premium | Verificado | Palermo | 3 (5,0 ★) | Puede presupuestar: «Colocar lámpara en el living», «Instalar aire split de 3000 frigorías», «Agregar dos tomacorrientes en la cocina» (pedido directo). Presupuestos esperando respuesta: «Salta la térmica cuando enciendo el horno». «Cambiar la instalación de luz del quincho»: en curso con Lucía, para finalizar con fotos. 3 completados en su galería |
| Laura Méndez | laura.mendez@zapp.test | Plomero | Gratis | Verificado | Caballito | 3 (4,7 ★) | Puede presupuestar: «Gotea la conexión del inodoro». Presupuestos esperando respuesta: «Pérdida de agua debajo de la pileta». «Destapar la cañería del baño»: en curso con Paula, para finalizar con fotos. 3 completados en su galería |
| Carlos Ruiz | carlos.ruiz@zapp.test | Gasista, Plomero | Premium cancelado (sigue vigente hasta que vence) | Verificado | Quilmes | 3 (5,0 ★) | Puede presupuestar: «Gotea la conexión del inodoro», «El calefón se apaga solo». Presupuestos esperando respuesta: «Pérdida de agua debajo de la pileta», «Una hornalla no prende y huele a gas», «Cambiar la canilla del baño». «Cambiar la grifería de la cocina»: terminado, esperando que Mariana confirme. 3 completados en su galería |
| Diego Fernández | diego.fernandez@zapp.test | Pintor | Gratis | Verificado | Almagro | 3 (5,0 ★) | Puede presupuestar: «Pintar dos ambientes y el pasillo». «Pintar el frente de la casa»: en curso con Graciela, para finalizar con fotos. 3 completados en su galería |
| Sofía Romero | sofia.romero@zapp.test | Electricista | Gratis | Verificado | Belgrano | 3 (5,0 ★) | Puede presupuestar: «Colocar lámpara en el living». Presupuestos esperando respuesta: «Salta la térmica cuando enciendo el horno». «Cambiar tomacorrientes viejos»: terminado, esperando que Rocío confirme. 3 completados en su galería. 1 acreditación en revisión |
| Javier López | javier.lopez@zapp.test | Carpintero | Gratis | Verificado | Villa Urquiza | 3 (5,0 ★) | Presupuestos esperando respuesta: «Arreglar puerta de placard que no cierra». 3 completados en su galería |
| Roberto Álvarez | roberto.alvarez@zapp.test | Albañil | Gratis | Verificado | Lanús | 3 (5,0 ★) | Presupuestos esperando respuesta: «Reparar grieta en la pared del comedor». «Colocar cerámicos en el baño»: terminado, con denuncia del cliente (puede contar su versión). 3 completados en su galería. 1 acreditación vencida |
| Valeria Torres | valeria.torres@zapp.test | Jardinero | Gratis | Verificado | Bernal | 3 (5,0 ★) | Puede presupuestar: «Cortar el pasto y limpiar el fondo». «Armar un cantero y podar la ligustrina»: en curso con Alberto, para finalizar con fotos. 3 completados en su galería |
| Hernán Sosa | hernan.sosa@zapp.test | Techista | Gratis | Verificado | Avellaneda | 1 (4,0 ★) | Presupuestos esperando respuesta: «Entra agua por el techo cuando llueve». 1 completado en su galería |
| Pablo Medina | pablo.medina@zapp.test | Herrero | Gratis | Verificado | Lomas de Zamora | 1 (5,0 ★) | Presupuestos esperando respuesta: «Arreglar y pintar portón oxidado». 1 completado en su galería. 1 acreditación rechazada (puede volver a subirla) |
| Gustavo Pereyra | gustavo.pereyra@zapp.test | Cerrajero | Gratis | Verificado | Flores | 3 (5,0 ★) | Puede presupuestar: «Cambiar cerradura de la puerta de entrada». «Colocar cerradura de seguridad»: terminado, esperando que Camila confirme. 3 completados en su galería |
| Nicolás Castro | nicolas.castro@zapp.test | Fumigador | Gratis | Verificado | Berazategui | 1 (4,0 ★) | Puede presupuestar: «Fumigar por polilla en los muebles». 1 completado en su galería |
| Matías Herrera | matias.herrera@zapp.test | Técnico de aire acondicionado | Premium | Verificado | La Plata | 3 (4,7 ★) | Puede presupuestar: «Instalar aire split de 3000 frigorías». «Service y carga de gas a dos aires»: en curso con Juan, para finalizar con fotos. 3 completados en su galería |
| Andrea Giménez | andrea.gimenez@zapp.test | Pintor, Albañil | Gratis (el Premium venció) | Verificado | Bernal | 1 (5,0 ★) | Puede presupuestar: «Pintar dos ambientes y el pasillo». 1 completado en su galería. Rubro Albañil pausado por el plan gratis |
| Lucas Benítez | lucas.benitez@zapp.test | Plomero | Gratis | Sin verificar | Flores | Sin reseñas | No puede presupuestar hasta que el backoffice apruebe su acreditación. 1 acreditación en revisión |

## Clientes

| Nombre | Email | Plan | Zona | Favoritos | Trabajos |
| --- | --- | --- | --- | --- | --- |
| Juan Pérez | juan.perez@zapp.test | Premium | Caballito | Martín, Matías, Carlos, Javier | «Instalar aire split de 3000 frigorías»: publicado, sin presupuestos. «Agregar dos tomacorrientes en la cocina»: pedido directo a Martín, sin respuesta. «Cambiar la canilla del baño»: pedido directo, presupuesto de Carlos, para elegir y pagar. «Service y carga de gas a dos aires»: en curso con Matías (pago en garantía, chat abierto). 4 completados. 1 cancelado |
| Mariana Silva | mariana.silva@zapp.test | Gratis | Palermo | Diego, Laura | «Colocar lámpara en el living»: publicado, sin presupuestos. «Cambiar la grifería de la cocina»: terminado por Carlos, falta confirmar y calificar. 1 completado. 1 cancelado |
| Lucía Fernández | lucia.fernandez@zapp.test | Gratis | Quilmes | Valeria, Andrea, Martín | «Cortar el pasto y limpiar el fondo»: publicado, sin presupuestos. «Cambiar la instalación de luz del quincho»: en curso con Martín (pago en garantía, chat abierto). 4 completados |
| Graciela Ortiz | graciela.ortiz@zapp.test | Gratis | Bernal | Carlos, Sofía, Valeria | «Pérdida de agua debajo de la pileta»: presupuesto de Laura y Carlos, para elegir y pagar. «Pintar el frente de la casa»: en curso con Diego (pago en garantía, chat abierto). 4 completados |
| Alberto Domínguez | alberto.dominguez@zapp.test | Gratis | Lanús | Valeria, Roberto | «Reparar grieta en la pared del comedor»: presupuesto de Roberto, para elegir y pagar. «Armar un cantero y podar la ligustrina»: en curso con Valeria (pago en garantía, chat abierto). 4 completados |
| Camila Rossi | camila.rossi@zapp.test | Premium | Belgrano | Pablo, Gustavo, Sofía | «El calefón se apaga solo»: publicado, sin presupuestos (urgente). «Salta la térmica cuando enciendo el horno»: presupuesto de Sofía y Martín, para elegir y pagar (urgente). «Arreglar puerta de placard que no cierra»: presupuesto de Javier, para elegir y pagar. «Colocar cerradura de seguridad»: terminado por Gustavo, falta confirmar y calificar. 4 completados. 1 cancelado |
| Federico Acosta | federico.acosta@zapp.test | Gratis | Almagro | — | «Entra agua por el techo cuando llueve»: presupuesto de Hernán, para elegir y pagar. «Colocar cerámicos en el baño»: terminado por Roberto, con denuncia pendiente. 3 completados |
| Paula Vega | paula.vega@zapp.test | Gratis | Avellaneda | Gustavo, Laura | «Fumigar por polilla en los muebles»: publicado, sin presupuestos. «Destapar la cañería del baño»: en curso con Laura (pago en garantía, chat abierto). 4 completados |
| Tomás Ibarra | tomas.ibarra@zapp.test | Gratis · BLOQUEADO: Pidió pagar trabajos en efectivo por fuera de la app. | La Plata | — | 1 completado |
| Rocío Navarro | rocio.navarro@zapp.test | Gratis | Villa Urquiza | Javier, Sofía | «Una hornalla no prende y huele a gas»: presupuesto de Carlos, para elegir y pagar. «Cambiar tomacorrientes viejos»: terminado por Sofía, falta confirmar y calificar. 3 completados |
| Ezequiel Romano | ezequiel.romano@zapp.test | Gratis | Lomas de Zamora | — | «Pintar dos ambientes y el pasillo»: publicado, sin presupuestos. «Arreglar y pintar portón oxidado»: presupuesto de Pablo, para elegir y pagar. 2 completados |
| Florencia Luna | florencia.luna@zapp.test | Gratis | Flores | — | «Cambiar cerradura de la puerta de entrada»: publicado, sin presupuestos. «Gotea la conexión del inodoro»: publicado, sin presupuestos |

## Backoffice

Las cuentas del backoffice no las crea el seed: son las del equipo, con sus propias contraseñas. Ahí se ven las acreditaciones en revisión (Lucas y la renovación de Sofía), la denuncia pendiente de Federico, los retiros pedidos por Martín y Laura, el retiro rechazado de Carlos, la cuenta bloqueada de Tomás y los Premium.
