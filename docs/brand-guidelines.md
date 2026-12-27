# Brand Guidelines v2.0

> Last updated: 2026-12-25 (rosa y ciruela, nombre sin punto)
> Status: Active

## Quick Reference

| Element         | Value                                              |
| --------------- | -------------------------------------------------- |
| Name            | Una Mano                                           |
| Tagline         | Voluntariado cerca de ti · Volunteering near you   |
| Primary Color   | #FFB7D5 (rosa)                                     |
| Secondary Color | #2A0A22 (ciruela)                                  |
| Fonts           | Gabarito (títulos) + Atkinson Hyperlegible (texto) |
| Mascota         | Manito                                             |
| Voice           | Cercana, directa, concreta                         |

**Por qué "Una Mano":** "echar una mano" y "lend a hand" significan lo mismo en los dos idiomas. El nombre dice qué hace quien llega (ayudar), y el lema dice dónde lo encuentra (cerca, con la palabra "voluntariado" que la gente busca). En inglés el nombre no se traduce; solo el lema.

**Propuesta de valor:** Para quien quiere ayudar y no sabe dónde, Una Mano muestra qué hacer cerca, dónde es y quién lo organiza. No todo está verificado ni tiene fecha: eso se dice en cada ficha, nunca en general.

**Qué no somos:** no recaudamos donaciones ni intermediamos dinero.

---

## 1. Color y 2. Tipografía

Viven en [`DESIGN.md`](../DESIGN.md), junto con formas, componentes, movimiento, las manos de las causas y la mascota Manito. Esta guía conserva el nombre, el logo y la voz.

---

## 3. Logo Usage

### Variants

- Wordmark: "Una Mano" en Gabarito 900, sin punto: ciruela sobre rosa o fondo claro, y claro sobre fondo oscuro.
- Mascota: Manito (ver `DESIGN.md`).
- Ícono: la mano abierta de Manito sobre un cuadro rosa, simplificada (ver `DESIGN.md` › Mascota). En `favicon.ico`, el de 16 px es un dibujo aparte, ajustado a la cuadrícula de píxeles, y el de 32 px va sin boca.

### Archivos

| Archivo                                                                                       | Uso                                                                                              |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `docs/brand/wordmark-sobre-rosa.svg`, `wordmark-sobre-oscuro.svg`, `wordmark-sobre-claro.svg` | Wordmark en curvas, no necesita la fuente. El de rosa trae su fondo; los otros son transparentes |
| `docs/brand/manito-saluda.svg`, `manito-senala.svg`, `manito-celebra.svg`                     | Poses de Manito, exportadas de `manito.tsx`. Solo sobre fondo claro                              |
| `docs/brand/icono.svg`                                                                        | Ícono vectorial, para perfiles y piezas grandes                                                  |
| `src/app/favicon.ico`                                                                         | Pestaña del navegador (16, 32 y 48 px)                                                           |
| `src/app/apple-icon.png`                                                                      | Inicio de iPhone y iPad (180 px, sin esquinas: iOS las redondea)                                 |
| `public/icons/`                                                                               | Íconos de Android, enlazados desde `src/app/manifest.ts`                                         |

Los íconos y las poses se regeneran con `npx tsx scripts/brand-icons.tsx` cuando cambie `manito.tsx`. Los wordmarks son archivos fijos.

### Don'ts

- No escribir "UnaMano" junto, ni "una mano" en minúsculas, como marca.
- No agregarle un punto al wordmark, ni girarlo, estirarlo o darle sombra.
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
