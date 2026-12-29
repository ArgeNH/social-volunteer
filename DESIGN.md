# DESIGN.md — Una Mano

> Sistema visual de Una Mano: paleta Selva, la cinta de color en cuadritos, tipografía Gabarito + Atkinson Hyperlegible, las manos de las causas y la mascota Manito.
> Fuente de verdad para color, cinta, logo, tipo, formas, movimiento, manos y mascota. El nombre, el lema y la voz siguen en [`docs/brand-guidelines.md`](docs/brand-guidelines.md).
> Tablero de referencia (página "Selva (elegida)"): https://claude.ai/artifact/Ai73fdTUwMti1B1TD9ARLZ
> Decidido: 2026-12-28. Reemplaza la paleta rosa y ciruela.

## Idea

Manos levantadas sobre una cinta de color que pasa despacio, hecha de cuadritos. Cada causa es una mano que sostiene algo suyo; elegir una es ofrecer la propia. Lo demás es plano, grande y directo: letras gruesas, tarjetas con una esquina recta y mucho fondo.

## Color

Los tokens viven en `src/app/globals.css`. En componentes se usan siempre los tokens, nunca el hex.

**Del tema**, cambian con el modo. La composición es la misma en los dos:

| Token        | Claro     | Oscuro    | Uso                                                       |
| ------------ | --------- | --------- | --------------------------------------------------------- |
| `background` | `#f7faec` | `#06140e` | Página, campos y tarjetas dentro de otras                 |
| `foreground` | `#0a2117` | `#f6f8df` | Texto y botón primario                                    |
| `card`       | `#ffffff` | `#0f261b` | Tarjeta principal (`.panel`)                              |
| `soft`       | `#e3f0c4` | `#173727` | Etiquetas, franja de las tarjetas, organizaciones y pie   |
| `muted`      | `#4b5c50` | `#b4c4b4` | Texto secundario                                          |
| `accent`     | `#0f6b43` | `#a6e36b` | La causa elegida, barras, casillas y cuenta (`on-accent`) |
| `link`       | `#0f6b43` | `#a6e36b` | Enlaces en el texto; pulsera de Manito                    |
| `danger`     | `#b8210f` | `#ff8a80` | Errores, rechazos y quitar                                |
| `ribbon-1…4` | ver Cinta | ver Cinta | La cinta, de arriba abajo                                 |
| `hand-1…4`   | ver Logo  | ver Logo  | La mano del logo, de arriba abajo                         |

**Fijos**, iguales en claro y oscuro:

| Token    | Valor     | Uso                                                     |
| -------- | --------- | ------------------------------------------------------- |
| `sun`    | `#ffb02e` | "Ejemplo", pendientes y recordatorios, con texto `ink`  |
| `ink`    | `#0a2117` | Texto sobre `sun`                                       |
| `forest` | `#0f6b43` | Lo aprobado o verificado, con texto blanco              |
| `night`  | `#0f261b` | Los paneles del menú; fija dentro los tokens del oscuro |

Los colores por causa (`CAUSE_COLORS` en `src/lib/causes.ts`) quedan para los pines del mapa y las barras de impacto.

### Pares permitidos (contraste WCAG medido)

| Texto sobre            | Claro: fondo / tarjeta / `soft` | Oscuro: fondo / tarjeta / `soft` |
| ---------------------- | ------------------------------- | -------------------------------- |
| `foreground`           | 16.0 / 16.9 / 14.1              | 17.4 / 14.8 / 12.0               |
| `muted`                | 6.7 / 7.1 / 5.9                 | 10.3 / 8.8 / 7.1                 |
| `link`                 | 6.2 / 6.6 / 5.5                 | 12.4 / 10.5 / 8.6                |
| `danger`               | 6.1 / 6.4 / 5.4                 | 8.3 / 7.0 / 5.7                  |
| `on-accent` / `accent` | 6.6                             | 12.4                             |
| `ink` / `sun`          | 9.3                             | 9.3                              |
| blanco / `forest`      | 6.6                             | 6.6                              |

**Nunca** texto directamente sobre la cinta: va dentro de una tarjeta o fuera de ella.

## Cinta

Una banda que ondula, hecha de cuadritos de 4,5 px de un solo color, elegidos con un patrón Bayer de 8×8 que no se mueve. Se funde con el fondo por los dos bordes. Es el único gradiente permitido, junto al borde difuminado de las causas en Buscar.

| Cinta, de arriba abajo | 1         | 2         | 3         | 4         |
| ---------------------- | --------- | --------- | --------- | --------- |
| Claro                  | `#d5ec7e` | `#4db85f` | `#0f7a4b` | `#ffb02e` |
| Oscuro                 | `#0f7a4b` | `#8fdb6a` | `#fff3c4` | `#ffb02e` |

- **En la home** (`moving-ribbon.tsx`, con WebGL): detrás de las manos, 432 px de alto. Pasa una onda cada 9 segundos y solo se dibuja a la vista.
- **En las páginas interiores** (`.ribbon` en `PageShell`): quieta y baja (162 px), bajo el título. No se mueve porque acompaña formularios y texto.
- La home muestra primero una imagen de su primer cuadro; se queda sin WebGL o con `prefers-reduced-motion: reduce`. Las imágenes se rehacen con `npx tsx scripts/ribbon-stills.ts` si cambian los colores o el sombreador (`ribbon-shader.ts`).

## Logo

La mano de píxeles (`brand-mark.tsx`), en una cuadrícula de 14×16, junto a "Una Mano" en Gabarito 900, sin punto.

| Mano, de los dedos a la muñeca | 1         | 2         | 3         | 4         |
| ------------------------------ | --------- | --------- | --------- | --------- |
| Claro                          | `#0f6b43` | `#2f9e55` | `#6dbb3c` | `#f08a00` |
| Oscuro                         | `#3fbf6e` | `#a6e36b` | `#fff3c4` | `#ffb02e` |

- Siempre a un número entero de píxeles por cuadrito: 16, 32 y 48 px, nunca medidas intermedias en los íconos.
- El ícono de la app y la pestaña es la mano del oscuro sobre `#06140e`. Los archivos salen de `npx tsx scripts/brand-icons.tsx`.

## Tipografía

| Rol         | Fuente                | Peso    | Tamaño / interlínea | Tracking |
| ----------- | --------------------- | ------- | ------------------- | -------- |
| Título home | Gabarito              | 900     | clamp 54–116 / 0.92 | -0.03em  |
| Página      | Gabarito              | 900     | clamp 40–72 / 0.95  | -0.03em  |
| Sección     | Gabarito              | 800–900 | clamp 36–70 / 0.98  | -0.025em |
| Tarjeta     | Gabarito              | 700–800 | 20–28 / 1.05–1.25   | -0.02em  |
| Texto       | Atkinson Hyperlegible | 400     | 16–20 / 1.5         | 0        |
| Etiqueta    | Atkinson Hyperlegible | 700     | 14                  | 0        |

- Se cargan en `src/app/[locale]/layout.tsx` con `next/font/google`. Atkinson solo tiene 400 y 700: `font-semibold` se ve como 700.
- Gabarito solo en títulos, etiquetas de las manos y el nombre; nunca en párrafos.
- `src/app/global-error.tsx` usa `system-ui`, porque sustituye al layout que carga las fuentes. Los correos usan la fuente del sistema.
- Las imágenes para compartir leen las fuentes de `assets/`.
- Etiquetas en minúscula normal (sentence case). Texto mínimo de 14 px; 13 px en notas y etiquetas pequeñas.

## Formas

| Pieza          | Valor                                         | Uso                                  |
| -------------- | --------------------------------------------- | ------------------------------------ |
| Hoja (`leaf`)  | 26 px y la esquina inferior izquierda de 6 px | Tarjetas, bloques de color y el mapa |
| Tarjeta dentro | 16 px, fondo `background`                     | Secciones dentro de una `.panel`     |
| Botón          | 14 px (11 px el pequeño)                      | `.btn`                               |
| Campo          | 12 px, borde 2 px `foreground`                | `.field-input`                       |
| Etiqueta       | 8 px                                          | Causa, lugar, "Convocatoria pública" |

Las tarjetas no llevan borde ni sombra; solo lo lleva el aviso de causa vacía de la home. Una lista de voluntariados dentro de una `.panel` conserva la forma de hoja. No se usan más gradientes que la cinta y el borde difuminado de las causas en Buscar.

## Las manos

Ocho brazos, uno por causa, cada uno con su piel, su manga y su objeto (`HANDS` y `OBJECTS`):

| Causa     | Objeto    | Causa                | Objeto      |
| --------- | --------- | -------------------- | ----------- |
| Ambiente  | Planta    | Hambre y pobreza     | Zanahoria   |
| Animales  | Guacamaya | Igualdad e inclusión | Signo igual |
| Educación | Lápiz     | Niñez y mayores      | Molinete    |
| Salud     | Botiquín  | Emergencias          | Linterna    |

- **Plana** (`cause-hand.tsx`): el brazo entero asoma por el borde inferior de las tarjetas de resultado, sale de detrás del contenido en la ficha (desde 1024 px) y va en las imágenes para compartir. Con `icon` se recorta al puño y va junto al nombre de la causa en filtros y etiquetas.
- **En 3D** (`hands-scene.ts`): solo en la home, las ocho en un canvas detrás de sus botones. La elegida sube con un resorte y da una vuelta. Mientras carga se ve una imagen fija de cada una, con la pose y el lugar de su primer cuadro (`stills/`); se quedan sin WebGL, con `prefers-reduced-motion: reduce` o si falla la descarga. Si cambia la escena, se rehacen con `npx tsx scripts/hand-stills.ts`.
- En teléfono son un carrusel: la del centro es la causa elegida. Las flechas hacen lo mismo que deslizar.
- Llevan un contorno fino del color del fondo (`.arm-edge`), para que la planta y la zanahoria no se pierdan en la cinta verde.
- Son decorativas (`aria-hidden`): el nombre de la causa va siempre en HTML.

## Componentes

- **Botón primario** (`btn btn-primary`): `foreground` con texto `background`. Alto 44 px; 52–54 px en la home. Uno por pantalla o tarjeta.
- **Botón secundario** (`btn-secondary`): borde 2 px `foreground`, sin fondo. **Discreto** (`btn-ghost`): sin borde. **Peligro** (`btn-danger`).
- **Encabezado** (`site-header.tsx`): el logo sobre el fondo de la página, o sobre `soft` en `/para-organizaciones`. Los mismos enlaces en todas las páginas: Buscar, Impacto y Para organizaciones; a la derecha, el idioma y "Ingresar", o Favoritos y la cuenta, que abre un panel `night` con lo demás. La página actual va subrayada. Bajo 1024 px, con sesión o sin ella, todo pasa a un panel `night` tras el botón "Menú". Nada cambia de lugar al llegar la sesión. El idioma es un botón con el otro idioma.
- **Home** (`cartel-home.tsx`, `hand-picker.tsx`): título con su texto y botón al lado, manos sobre la cinta, lista de la causa, tres pasos y banda de organizaciones en `soft`. Abre en la causa con más voluntariados reales de todo el país; muestra hasta 6 y nunca ejemplos. Una causa vacía ofrece el resumen semanal o ver ejemplos en Buscar. Si la carga falla, lo dice: no es lo mismo que estar vacía.
- **`PageShell`**: toda página interior, también las de cuenta y el certificado, abre con el título (con `big`, clamp 48–104 en las de texto y de cuenta) y la cinta debajo; el contenido se monta 72 px sobre ella.
- **`.panel`**: la tarjeta principal de cada página interior. Sus secciones van sobre `background`.
- **Tarjeta de resultado** (`result-card.tsx`): franja `soft` con la causa y la distancia, etiquetas, título, organización y fecha, "Guardar" y la mano a la derecha. La seleccionada en el mapa lleva borde `foreground`.
- **Pines del mapa** (`opportunity-map.tsx`): el resaltado, el de la tarjeta bajo el mouse o el foco, crece y conserva el borde blanco. El seleccionado es un anillo del color de su causa con centro blanco, que se ve en el mapa claro y en el oscuro; si es ambos, manda la selección.
- **Etiquetas:** "Ejemplo" en `sun`; lo aprobado o verificado en `forest`; "Convocatoria pública" en `foreground` con texto `background`; causas e información en `soft`, o en `card` sobre el fondo.
- **Búsqueda** (`search-view.tsx`): si cambia el alto de los filtros, se ajusta también `search-skeleton.tsx`. Las causas se reparten en varias líneas desde 640 px; en teléfono se deslizan bajo un borde difuminado, que es una máscara y no tapa toques ni foco. Páginas de 12 (`result-pages.tsx`): botones de 44 px, máximo cinco casillas entre las flechas para caber a 390 px; la actual en `foreground`.
- **Pie** (`site-footer.tsx`): el mismo en todas las páginas, en `soft`, con "Una Mano" gigante.
- **Foco:** anillo de 3 px, `foreground` en claro y `accent` en oscuro. En las manos son dos, uno claro y uno oscuro, para verse sobre la cinta.
- **Íconos:** SVG de línea con trazo 2–3 y extremos redondeados. Nunca emoji.

## Movimiento

| Qué                      | Duración                | Curva                          |
| ------------------------ | ----------------------- | ------------------------------ |
| Hover de botón y tarjeta | 150–200 ms              | `ease`                         |
| Mano fija al elegirla    | 450 ms                  | `cubic-bezier(.2,.9,.25,1.15)` |
| Mano 3D al elegirla      | ~0.6 s                  | resorte                        |
| Onda de la cinta         | 9 s                     | continua                       |
| Gestos de Manito         | 1.2–1.6 s               | ver Mascota                    |
| Giro de Manito 3D        | 0.6 s, dentro del salto | `smoothstep`                   |

Todo se apaga con `prefers-reduced-motion: reduce`, dejando el estado final. En CSS solo se animan `transform` y `opacity`; lo que va en 3D se dibuja solo mientras está a la vista.

## Mascota: Manito

Una mano amarilla (`#ffd21f`) con trazo `ink` de 3.5 px, cara en la palma (ojos con reflejo, mejillas en coral al 50 %, boca según pose) y una pulsera en `link`. Es SVG en línea, y en algunos lugares 3D (ver abajo); las dos se colorean con variables CSS.

| Pose      | Boca    | Gesto (al aparecer)          | Pantallas                                          |
| --------- | ------- | ---------------------------- | -------------------------------------------------- |
| `saluda`  | Sonrisa | Saludo, 1.6 s                | Bienvenida, registro, búsqueda sin resultados, 404 |
| `senala`  | Pícara  | Toque hacia la acción, 1.4 s | Mis postulaciones vacías                           |
| `celebra` | Abierta | Salto con estrellas, 1.2 s   | Postulación enviada, banda de organizaciones       |

- **Siempre:** respira (escala 1.5 %, 3.2 s) y parpadea (4.6 s).
- **Dónde aparece:** estados vacíos (búsqueda, favoritos, mis postulaciones), confirmaciones, la página 404 y la bienvenida.
- **Dónde nunca:**
  - Sobre formularios, sobre el mapa o junto a errores de datos.
  - Más de una vez por pantalla, ni como ícono de botón.
- **En la home** aparece una vez, en la banda de organizaciones (`celebra`); en `/para-organizaciones`, junto al título (`saluda`). Las manos de las causas son otra cosa: eligen, Manito saluda y celebra.
- **En 3D** (`manito-3d.tsx`, con three.js): en esos dos lugares y al enviar una postulación (170 px, 120 px en teléfono). En el resto del sitio sigue plana.
  - Usa las medidas de `POSES` (`manito.tsx`) y los mismos tokens de color. El sombreado va en tres tonos planos, sin gradientes.
  - La plana hace su gesto una vez; la 3D, cada vez que entra en pantalla. Al celebrar da una vuelta completa.
  - Responde al puntero: mira hacia el cursor, se gira al arrastrarla y salta al tocarla.
  - Primero se ve la plana. La 3D la reemplaza con la página ya cargada, y solo se dibuja mientras está a la vista.
  - Sin WebGL, con `prefers-reduced-motion: reduce` o si falla la descarga, se queda la plana.
- **Accesibilidad:** Manito es decorativa (`aria-hidden="true"`), también en 3D. El mensaje va en HTML al lado.
- **Pendiente:** versión final de ilustrador; el boceto del tablero es la referencia de proporciones.

## Qué evitar

- Sombras, gradientes y bordes en las tarjetas.
- Texto sobre la cinta.
- `accent`, `forest` o `sun` de fondo en formularios y paneles.
- Más 3D que las manos de la home y Manito.
- Mayúsculas espaciadas en etiquetas.
