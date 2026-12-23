# DESIGN.md — Una Mano

> Sistema visual de Una Mano: paleta Noche andina, tipografía Outfit + Work Sans y la mascota Manito.
> Fuente de verdad para color, tipo, formas, movimiento y mascota. El nombre, el lema y la voz siguen en [`docs/brand-guidelines.md`](docs/brand-guidelines.md).
> Tablero de referencia (benchmark, paletas descartadas, Manito animada): https://claude.ai/artifact/63DVSqS7m9TJTCEsg9DSNg
> Decidido: 2026-12-10.

## Idea

Fresco, cercano y nocturno: un índigo profundo como cielo de los Andes y un amarillo sol encendido encima. Las piezas se sienten como stickers: borde de tinta, esquinas redondas y una sombra plana desplazada. Manito, una mano amarilla, pone la calidez.

## Color

Los tokens viven en `src/app/globals.css` (`@theme inline`). En componentes se usan siempre los tokens, nunca el hex.

| Token    | Claro     | Oscuro    | Uso                                                       |
| -------- | --------- | --------- | --------------------------------------------------------- |
| `indigo` | `#1e2a78` | `#1e2a78` | Color dominante: bandas, botón primario, encabezado hero  |
| `sun`    | `#ffd21f` | `#ffd21f` | Acento: Manito, punto del wordmark sobre índigo, resaltes |
| `link`   | `#3346c9` | `#9aa8ff` | Enlaces y anillo de foco                                  |
| `danger` | `#d52b1e` | `#ff8a80` | Errores, insignia "Convocatoria pública"                  |
| `ink`    | `#141833` | `#eef0fa` | Texto (`foreground`)                                      |
| `paper`  | `#f7f7fb` | `#0e1230` | Fondo (`background`)                                      |
| `card`   | `#ffffff` | `#171c45` | Superficie de tarjetas y paneles                          |
| `muted`  | `#4b5079` | `#a9aecb` | Texto secundario (en lugar de `opacity-80`)               |
| `soft`   | `#e9ebf7` | `#1a2050` | Fondo de etiquetas, estados vacíos, chips                 |

Los colores por causa (`CAUSE_COLORS` en `src/lib/causes.ts`) no cambian.

### Pares permitidos (contraste WCAG medido)

| Texto sobre fondo                         | Ratio  | Nivel |
| ----------------------------------------- | ------ | ----- |
| `ink` / `paper`                           | 16.3:1 | AAA   |
| blanco / `indigo`                         | 12.7:1 | AAA   |
| `sun` / `indigo`                          | 8.7:1  | AAA   |
| `ink` / `sun`                             | 12.0:1 | AAA   |
| `link` / `paper`                          | 6.9:1  | AA    |
| `danger` / `paper`                        | 4.7:1  | AA    |
| blanco / `danger`                         | 5.0:1  | AA    |
| `muted` / `paper`                         | 7.2:1  | AAA   |
| Oscuro: `ink` / `paper`                   | 16.1:1 | AAA   |
| Oscuro: `link` / `paper`                  | 8.2:1  | AAA   |
| Oscuro: `danger` / `paper`                | 8.0:1  | AAA   |
| Oscuro: `ink` fijo / `danger` (insignias) | 7.6:1  | AAA   |

**Nunca:** `sun` como texto o ícono sobre `paper` (1.4:1). El amarillo es siempre fondo con `ink` encima, o color sobre `indigo`.

## Tipografía

| Rol         | Fuente    | Peso | Tamaño / interlínea     | Tracking |
| ----------- | --------- | ---- | ----------------------- | -------- |
| Título hero | Outfit    | 700  | 48 (clamp 32–48) / 1.05 | -0.02em  |
| Sección     | Outfit    | 700  | 32 / 1.1                | -0.02em  |
| Tarjeta     | Outfit    | 700  | 22 / 1.15               | -0.01em  |
| Texto       | Work Sans | 400  | 16 / 1.6                | 0        |
| Etiqueta    | Work Sans | 600  | 14 / 1.4                | 0        |
| Botón       | Work Sans | 600  | 16                      | 0        |

- Cargar con `next/font/google` en `src/app/[locale]/layout.tsx`: `Outfit` como `--font-display` y `Work_Sans` como `--font-body`, ambas variables (sin `weight`: un archivo cubre todos los pesos, y el código ya usa 500, 600 y 700). Los nombres de las variables no cambian.
- Outfit solo en títulos y en el wordmark; nunca en párrafos.
- Excepción: `src/app/global-error.tsx` usa `system-ui`, porque sustituye al layout que carga las fuentes.
- Etiquetas en minúscula normal (sentence case), sin mayúsculas espaciadas.
- Texto mínimo de 14 px; 13 px solo en notas al pie.

## Formas

| Token          | Valor                              | Uso                                                                                                                  |
| -------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Radio pequeño  | 12 px                              | Inputs, selects                                                                                                      |
| Radio medio    | 16 px                              | Paneles, tarjetas pequeñas                                                                                           |
| Radio grande   | 20–22 px                           | Tarjetas de resultado, stickers                                                                                      |
| Píldora        | 9999 px                            | Botones, etiquetas, pestañas                                                                                         |
| Borde          | 2 px `ink`                         | Tarjetas destacadas, inputs, botones                                                                                 |
| Borde suave    | 1 px `ink` al 13 %                 | Tarjetas de lista, divisores                                                                                         |
| Sombra sticker | `5px 5px 0 ink` (3 px en teléfono) | La pieza principal de la pantalla; en la home, las tarjetas de la fila (6 px), y la banda y el panel del mapa (8 px) |

No se usan sombras difusas ni gradientes.

## Componentes

- **Botón primario** (`btn btn-primary`): píldora, alto 44 px, fondo `indigo`, texto blanco, borde 2 px `ink`. Al pasar el mouse sube 1 px; al presionar baja con `scale(.98)`.
- **Botón sol** (`btn-sun`): píldora con fondo `sun`, texto y borde `ink`. Es la acción principal sobre superficies índigo: el CTA de la navbar de la home, los buscadores del hero y del mapa, el CTA del pie, "Cerca de mí", "+ Nueva oportunidad", "Ver la convocatoria oficial" y el envío de ingresar o crear cuenta. Fuera del índigo, o de una tarjeta sobre la página índigo de ingresar, no se usa.
- **Botón secundario:** píldora, fondo `card`, borde 2 px `ink`, texto `ink`.
- **Tarjeta de resultado** (`result-card.tsx`), en este orden:
  1. Franja superior con la causa (tinte de `CAUSE_COLORS`) y la distancia.
  2. Insignias "Ejemplo" o "Convocatoria pública", si aplican.
  3. Título Outfit 22.
  4. Organización y próxima fecha en `muted`.
  5. Botón "Guardar" (favorito) en píldora.
  6. La tarjeta seleccionada en el mapa recibe borde `foreground` y la sombra sticker.
  - Pendiente, necesita datos que hoy no existen: una línea de "para quién" y etiquetas de condiciones ("Apto para familias", "Incluye refrigerio").
- **Etiquetas:** píldora con fondo `soft`, texto 13–14 px en 600. "Ejemplo" usa fondo `sun` con texto `ink`; "Convocatoria pública" usa fondo `danger` con texto blanco en claro y `text-ink` en oscuro (blanco sobre el rojo claro da 2.3:1).
- **Navbar de la home** (`site-header.tsx`): sobre el hero, en `bg-indigo`, sin borde y no fija. En el centro va el selector Voluntarios / Organizaciones: dos enlaces a `/` y `/para-organizaciones`, con `aria-current` en el activo (píldora blanca, texto `ink`). El CTA sol cambia con el modo: "Buscar voluntariados" o "Registrar organización". En teléfono el selector va en una segunda fila, nunca oculto.
- **Navbar interior** (`site-header.tsx`, fuera de la home): `bg-indigo`, logo con punto sol, enlaces Buscar / Favoritos / Mis postulaciones / Mi organización (el activo con `aria-current` y subrayado), idioma, iniciales en un círculo sol con borde `ink` y el nombre, y "Salir". En teléfono los enlaces de usuario van en el menú `<details>`.
- **Pie interior** (`site-footer.tsx`): `bg-indigo`, "Una Mano." en Outfit 800 de 28 px con punto sol, y los enlaces Buscar voluntariados, Aviso de privacidad y Créditos.
- **`PageShell`** (`page-shell.tsx`): toda página interior abre con una banda `bg-indigo` (enlace de vuelta, una línea sobre el título, `h1` Outfit 800 de `clamp(40px, 6vw, 72px)`, o de hasta 104 px con `big`, acciones a la derecha). El contenido se monta 72 px sobre el borde de la banda. Todo lo que queda sobre la banda va en blanco o dentro de una tarjeta.
- **`.sticker`** (`globals.css`): tarjeta con fondo `card`, borde 2 px `foreground`, radio 24 y sombra `6px 6px 0 foreground` (3 px en teléfono). Es la tarjeta principal de cada página interior.
- **Encabezado de búsqueda** (`search-view.tsx`):
  - Pregunta de entrada como `h1` ("¿Qué quieres hacer este fin de semana?").
  - Pestañas por causa: píldoras en una fila con scroll horizontal; reemplazan el select de causa.
  - Filtros existentes (radio, lugar, modalidad, fechas) y el conteo "N voluntariados". En teléfono empiezan plegados tras un botón que dice cuántos hay activos; si cambia su alto, se ajusta también `search-skeleton.tsx`.
  - Pendiente: búsqueda por texto, "Todo el país" como radio, paginación "1–20 de N" y "Guardar búsqueda".
- **Inputs** (pendiente; hoy tienen borde de 1 px y radio de 4 px): 48 px de alto, texto de 16 px, borde 2 px `ink`, radio 12 px. El error va debajo del campo en `danger`, con `aria-describedby`.
- **Foco:** anillo `outline-2 outline-link` con separación de 2 px en todo elemento interactivo; reemplazó al `outline-flag`. Dentro de una banda `bg-indigo` el anillo pasa a `sun` (el azul de enlace da 1.7:1 sobre índigo).
- **Íconos:** SVG de línea con trazo 2–2.2 y extremos redondeados. Nunca emoji.

## Movimiento

| Qué                      | Duración                 | Curva                      |
| ------------------------ | ------------------------ | -------------------------- |
| Hover de botón y tarjeta | 150–200 ms               | `ease`                     |
| Entrada del hero         | 600 ms, escalonada 80 ms | `cubic-bezier(.2,.7,.2,1)` |
| Gestos de Manito         | 1.2–1.6 s                | ver Mascota                |
| Giro de Manito 3D        | 0.6 s, dentro del salto  | `smoothstep`               |

Todo se apaga con `prefers-reduced-motion: reduce`, dejando el estado final. En CSS solo se animan `transform` y `opacity`; Manito 3D se dibuja en un canvas, solo mientras está a la vista.

## Mascota: Manito

Una mano amarilla (`sun`) con trazo `ink` de 3.5 px, cara en la palma (ojos con reflejo, mejillas en coral al 50 %, boca según pose) y una pulsera en `link`. Es SVG en línea, y en algunos lugares 3D (ver abajo); las dos se colorean con variables CSS.

| Pose      | Boca    | Gesto (al aparecer)          | Pantallas                                     |
| --------- | ------- | ---------------------------- | --------------------------------------------- |
| `saluda`  | Sonrisa | Saludo, 1.6 s                | Bienvenida, registro, búsqueda sin resultados |
| `senala`  | Pícara  | Toque hacia la acción, 1.4 s | Junto a "Buscar cerca", completar perfil      |
| `celebra` | Abierta | Salto con estrellas, 1.2 s   | Postulación enviada, organización aprobada    |

- **Siempre:** respira (escala 1.5 %, 3.2 s) y parpadea (4.6 s).
- **Dónde aparece:** estados vacíos (búsqueda, favoritos, mis postulaciones), confirmaciones, la página 404 y la bienvenida.
- **Dónde nunca:**
  - Sobre formularios, sobre el mapa o junto a errores de datos, salvo en la home.
  - Más de una vez por pantalla, salvo en la home.
- **En la home** aparece tres veces: en el hero (`saluda`, grande: 340 px a la derecha del título, o 230 px encima en teléfono; acompaña la palabra "mano", ya no la reemplaza), en la esquina del panel del mapa sin tapar pines (`senala`) y en la banda de organizaciones (`celebra`).
  - Como ícono de botón.
- **En 3D** (`manito-3d.tsx`, con three.js): en los tres lugares de la home y al enviar una postulación (170 px, 120 px en teléfono). En el resto del sitio sigue plana.
  - Usa las medidas de `POSES` (`manito.tsx`) y los mismos tokens de color. El sombreado va en tres tonos planos, sin gradientes.
  - La plana hace su gesto una vez; la 3D, cada vez que entra en pantalla. Al celebrar da una vuelta completa.
  - Responde al puntero: mira hacia el cursor, se gira al arrastrarla y salta al tocarla.
  - Primero se ve la plana. La 3D la reemplaza con la página ya cargada, y solo se dibuja mientras está a la vista.
  - Sin WebGL, con `prefers-reduced-motion: reduce` o si falla la descarga, se queda la plana.
- **En el ícono de la app** (pestaña, iPhone, Android): la mano abierta con sonrisa sobre índigo, con trazo más grueso (5) y sin mejillas, brillos en los dedos ni costuras, para que se lea en pequeño.
- **Accesibilidad:** Manito es decorativa (`aria-hidden="true"`), también en 3D. El mensaje va en HTML al lado.
- **Pendiente:** versión final de ilustrador; el boceto del tablero es la referencia de proporciones.

## Wordmark

"Una Mano." en Outfit 700. El punto va en `sun` sobre `indigo` o en modo oscuro, y en `indigo` sobre `paper`. Reemplaza el punto rojo bandera.

## Qué evitar

- Gradientes morados, sombras difusas y bordes de colores por tarjeta.
- Amarillo como texto sobre claro.
- Mayúsculas espaciadas en etiquetas (el `uppercase tracking-wide` actual de las tarjetas se va).
- Más de un color de acento por pantalla, aparte de las causas.
