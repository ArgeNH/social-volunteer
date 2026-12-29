# Brand Guidelines v3.0

> Last updated: 2026-12-28 (paleta Selva, mano de píxeles)
> Status: Active

## Quick Reference

| Element         | Value                                              |
| --------------- | -------------------------------------------------- |
| Name            | Una Mano                                           |
| Tagline         | Voluntariado cerca de ti · Volunteering near you   |
| Primary Color   | #0F6B43 (verde bosque)                             |
| Secondary Color | #FFB02E (sol), sobre #F7FAEC o #06140E             |
| Fonts           | Gabarito (títulos) + Atkinson Hyperlegible (texto) |
| Mascota         | Manito                                             |
| Voice           | Cercana, directa, concreta                         |

**Por qué "Una Mano":** "echar una mano" y "lend a hand" significan lo mismo en los dos idiomas. El nombre dice qué hace quien llega (ayudar), y el lema dice dónde lo encuentra (cerca, con la palabra "voluntariado" que la gente busca). En inglés el nombre no se traduce; solo el lema.

**Propuesta de valor:** Para quien quiere ayudar y no sabe dónde, Una Mano muestra qué hacer cerca, dónde es y quién lo organiza. No todo está verificado ni tiene fecha: eso se dice en cada ficha, nunca en general.

**Qué no somos:** no recaudamos donaciones ni intermediamos dinero.

---

## 1. Color y 2. Tipografía

Viven en [`DESIGN.md`](../DESIGN.md), junto con la cinta, formas, componentes, movimiento, las manos de las causas y la mascota Manito. Esta guía conserva el nombre, el logo y la voz.

---

## 3. Logo Usage

### Variants

- Logo: la mano de píxeles junto a "Una Mano" en Gabarito 900, sin punto. Hay versión para fondo claro, para fondo oscuro y de un solo color (ver `DESIGN.md` › Logo).
- Ícono: la mano sobre verde casi negro.
- Mascota: Manito (ver `DESIGN.md`). Acompaña, no reemplaza al logo.

### Archivos

| Archivo                                                                                     | Uso                                                                 |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `docs/brand/wordmark-sobre-claro.svg`, `wordmark-sobre-oscuro.svg`, `wordmark-un-color.svg` | Logo en curvas y sin fondo, no necesita la fuente                   |
| `docs/brand/icono.svg`                                                                      | Ícono vectorial, para perfiles y piezas grandes                     |
| `docs/brand/manito-saluda.svg`, `manito-senala.svg`, `manito-celebra.svg`                   | Poses de Manito, exportadas de `manito.tsx`. Solo sobre fondo claro |
| `src/app/favicon.ico`                                                                       | Pestaña del navegador (16, 32 y 48 px)                              |
| `src/app/apple-icon.png`                                                                    | Inicio de iPhone y iPad (180 px, sin esquinas: iOS las redondea)    |
| `public/icons/`                                                                             | Íconos de Android, enlazados desde `src/app/manifest.ts`            |

Todos se regeneran con `npx tsx scripts/brand-icons.tsx` cuando cambien `brand-mark.tsx`, `manito.tsx` o sus colores.

### Don'ts

- No escribir "UnaMano" junto, ni "una mano" en minúsculas, como marca.
- No agregarle un punto al logo, ni girarlo, estirarlo, suavizar los cuadritos o darle sombra.
- No traducir el nombre ("Lend a Hand" es solo una explicación, no la marca).

---

## 4. Voice & Tone

### Brand Personality

| Trait        | Description                                                                |
| ------------ | -------------------------------------------------------------------------- |
| **Cercana**  | Tutea en español; habla como un vecino que invita, no como una institución |
| **Directa**  | Dice qué hacer, dónde y, si se sabe, cuándo                                |
| **Concreta** | Fechas, lugares y organizadores reales; nada de promesas vagas             |

### Tone by Context

| Context             | Tone                                        |
| ------------------- | ------------------------------------------- |
| Búsqueda y fichas   | Informativo y breve                         |
| Errores             | Calmado; dice qué pasó y qué hacer          |
| Aviso de privacidad | Claro y formal, sin jerga legal innecesaria |

### Prohibited Terms

| Avoid                | Reason                         |
| -------------------- | ------------------------------ |
| ¡Ayuda a los pobres! | Culpa y dramatiza la necesidad |
| Cambia el mundo      | Exagera el impacto             |
| Dona aquí            | No recaudamos dinero           |
