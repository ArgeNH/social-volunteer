# DESIGN.md — Una Mano

> Sistema visual de Una Mano: rosa y ciruela, tipografía Gabarito + Atkinson Hyperlegible, las manos de las causas y la mascota Manito.
> Fuente de verdad para color, tipo, formas, movimiento, manos y mascota. El nombre, el lema y la voz siguen en [`docs/brand-guidelines.md`](docs/brand-guidelines.md).
> Tablero de referencia (página "Portada"): https://claude.ai/artifact/7eJx3dZTSb12Z1WBJnbofx
> Decidido: 2026-12-25. Reemplaza la paleta Noche andina.

## Idea

Manos levantadas sobre un rosa encendido. Cada causa es una mano que sostiene algo suyo; elegir una es ofrecer la propia. Todo es plano, grande y directo: letras gruesas, bloques de color y tarjetas con una esquina recta.

## Color

Los tokens viven en `src/app/globals.css`. En componentes se usan siempre los tokens, nunca el hex.

**Fijos**, iguales en claro y oscuro:

| Token    | Valor     | Uso                                                          |
| -------- | --------- | ------------------------------------------------------------ |
| `pink`   | `#ffb7d5` | Color dominante: encabezado, franja del título, pie, correos |
| `rose`   | `#ff93bf` | Piso de las manos                                            |
| `plum`   | `#2a0a22` | Texto sobre los colores claros; fondo de la lista de la home |
| `sky`    | `#7cc4f5` | Lo que es para organizaciones                                |
| `yellow` | `#ffc21a` | "Ejemplo", pendientes, pasos y recordatorios                 |
| `violet` | `#5b2bb5` | Bloques destacados, barras y casillas                        |
| `green`  | `#1d6b35` | Bloques destacados y lo aprobado                             |

**Del tema**, cambian con el modo:

| Token        | Claro     | Oscuro    | Uso                                       |
| ------------ | --------- | --------- | ----------------------------------------- |
| `background` | `#ffffff` | `#1c0716` | Página, campos y tarjetas dentro de otras |
| `foreground` | `#2a0a22` | `#fff3f8` | Texto                                     |
| `card`       | `#ffeef5` | `#2a0a22` | Tarjeta principal (`.panel`)              |
| `soft`       | `#ffd6e7` | `#4a1f40` | Etiquetas, avisos, franja de las tarjetas |
| `muted`      | `#6b4a62` | `#d3b3c7` | Texto secundario                          |
| `link`       | `#3346c9` | `#9aa8ff` | Enlaces en el texto; pulsera de Manito    |
| `danger`     | `#c4231a` | `#ff8a80` | Errores, rechazos y quitar                |

`.bg-pink` y `.bg-sky` fijan los tokens del modo claro, y `.bg-plum` los del oscuro, para todo lo que llevan dentro. Así un `btn-primary` o un campo se leen bien sobre cualquiera de ellos sin variantes. Por eso en modo oscuro la franja y el pie siguen rosa y solo cambia el resto.

Los colores por causa (`CAUSE_COLORS` en `src/lib/causes.ts`) quedan para los pines del mapa y las barras de impacto.

### Pares permitidos (contraste WCAG medido)

| Texto sobre fondo             | Ratio  | Nivel |
| ----------------------------- | ------ | ----- |
| `plum` / blanco               | 18.0:1 | AAA   |
| `plum` / `card`               | 16.1:1 | AAA   |
| `plum` / `pink`               | 11.1:1 | AAA   |
| `plum` / `yellow`             | 11.1:1 | AAA   |
| `plum` / `sky`                | 9.5:1  | AAA   |
| `plum` / `rose`               | 8.7:1  | AAA   |
| blanco / `violet`             | 8.5:1  | AAA   |
| blanco / `green`              | 6.5:1  | AA    |
| `muted` / `card`              | 6.8:1  | AA    |
| `muted` / `soft`              | 5.8:1  | AA    |
| `link` / `card`               | 6.6:1  | AA    |
| `danger` / `card`             | 5.2:1  | AA    |
| Oscuro: `foreground` / `card` | 16.7:1 | AAA   |
| Oscuro: `muted` / `soft`      | 7.1:1  | AAA   |
| Oscuro: `link` / `card`       | 8.1:1  | AAA   |
| Oscuro: `danger` / `card`     | 7.9:1  | AAA   |

**Nunca:** `danger` como texto sobre `pink` (3.6:1): los errores van sobre blanco o dentro de una tarjeta.

## Tipografía

| Rol         | Fuente                | Peso    | Tamaño / interlínea | Tracking |
| ----------- | --------------------- | ------- | ------------------- | -------- |
| Título home | Gabarito              | 900     | clamp 54–124 / 0.92 | -0.03em  |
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

Las tarjetas no llevan borde ni sombra; solo lo lleva el aviso de causa vacía de la home. Una lista de voluntariados dentro de una `.panel` conserva la forma de hoja. No se usan gradientes.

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
- Son decorativas (`aria-hidden`): el nombre de la causa va siempre en HTML.

## Componentes

- **Botón primario** (`btn btn-primary`): `plum` con texto blanco; en oscuro, `pink` con texto `plum`. Alto 44 px; 52–54 px en la home. Uno por pantalla o tarjeta.
- **Botón secundario** (`btn-secondary`): borde 2 px `foreground`, sin fondo. **Discreto** (`btn-ghost`): sin borde. **Peligro** (`btn-danger`).
- **Encabezado** (`site-header.tsx`): rosa, o celeste en `/para-organizaciones`. Los mismos enlaces en todas las páginas: Buscar, Impacto y Para organizaciones; a la derecha, el idioma y "Ingresar", o Favoritos y la cuenta, que abre un panel `plum` con lo demás. La página actual va subrayada. Bajo 1024 px, con sesión o sin ella, todo pasa a un panel `plum` tras el botón "Menú". Nada cambia de lugar al llegar la sesión. El idioma es un botón con el otro idioma.
- **Home** (`cartel-home.tsx`, `hand-picker.tsx`): título, manos, lista de la causa sobre `plum`, tres pasos y banda celeste. Abre en la causa con más voluntariados reales de todo el país; muestra hasta 6 y nunca ejemplos. Una causa vacía ofrece el resumen semanal o ver ejemplos en Buscar. Si la carga falla, lo dice: no es lo mismo que estar vacía.
- **`PageShell`**: toda página interior abre con una franja rosa y el título; el contenido se monta 72 px sobre su borde.
- **`.panel`**: la tarjeta principal de cada página interior. Sus secciones van sobre `background`.
- **Tarjeta de resultado** (`result-card.tsx`): franja `soft` con la causa y la distancia, etiquetas, título, organización y fecha, "Guardar" y la mano a la derecha. La seleccionada en el mapa lleva borde `foreground`.
- **Etiquetas:** "Ejemplo" en `yellow`; lo aprobado o verificado en `green`; "Convocatoria pública" en `foreground` con texto `background`; causas e información en `soft`, o en blanco sobre la franja.
- **Búsqueda** (`search-view.tsx`): si cambia el alto de los filtros, se ajusta también `search-skeleton.tsx`.
- **Pie** (`site-footer.tsx`): el mismo en todas las páginas, rosa, con "Una Mano" gigante.
- **Foco:** anillo de 3 px, `plum` sobre claro y `sky` sobre oscuro.
- **Íconos:** SVG de línea con trazo 2–3 y extremos redondeados. Nunca emoji.

## Movimiento

| Qué                      | Duración                | Curva                          |
| ------------------------ | ----------------------- | ------------------------------ |
| Hover de botón y tarjeta | 150–200 ms              | `ease`                         |
| Mano fija al elegirla    | 450 ms                  | `cubic-bezier(.2,.9,.25,1.15)` |
| Mano 3D al elegirla      | ~0.6 s                  | resorte                        |
| Gestos de Manito         | 1.2–1.6 s               | ver Mascota                    |
| Giro de Manito 3D        | 0.6 s, dentro del salto | `smoothstep`                   |

Todo se apaga con `prefers-reduced-motion: reduce`, dejando el estado final. En CSS solo se animan `transform` y `opacity`; lo que va en 3D se dibuja solo mientras está a la vista.

## Mascota: Manito

Una mano amarilla (`#ffd21f`) con trazo `plum` de 3.5 px, cara en la palma (ojos con reflejo, mejillas en coral al 50 %, boca según pose) y una pulsera en `link`. Es SVG en línea, y en algunos lugares 3D (ver abajo); las dos se colorean con variables CSS.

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
- **En el ícono de la app** (pestaña, iPhone, Android): la mano abierta con sonrisa sobre rosa, con trazo más grueso (5) y sin mejillas, brillos en los dedos ni costuras, para que se lea en pequeño.
- **Accesibilidad:** Manito es decorativa (`aria-hidden="true"`), también en 3D. El mensaje va en HTML al lado.
- **Pendiente:** versión final de ilustrador; el boceto del tablero es la referencia de proporciones.

## Nombre

"Una Mano" en Gabarito 900, sin punto. `plum` sobre rosa, celeste o blanco; claro sobre ciruela.

## Qué evitar

- Sombras, gradientes y bordes en las tarjetas.
- Errores en rojo sobre rosa.
- Morado, verde o amarillo de fondo en formularios y paneles.
- Más 3D que las manos de la home y Manito.
- Mayúsculas espaciadas en etiquetas.
