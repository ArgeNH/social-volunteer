# Brand Guidelines v1.0

> Last updated: 2026-12-22 (ícono con Manito y archivos de logo)
> Status: Active

## Quick Reference

| Element         | Value                                            |
| --------------- | ------------------------------------------------ |
| Name            | Una Mano                                         |
| Tagline         | Voluntariado cerca de ti · Volunteering near you |
| Primary Color   | #1E2A78 (índigo, paleta Noche andina)            |
| Secondary Color | #FFD21F                                          |
| Fonts           | Outfit (títulos) + Work Sans (texto)             |
| Mascota         | Manito                                           |
| Voice           | Cercana, directa, concreta                       |

**Por qué "Una Mano":** "echar una mano" y "lend a hand" significan lo mismo en los dos idiomas. El nombre dice qué hace quien llega (ayudar), y el lema dice dónde lo encuentra (cerca, con la palabra "voluntariado" que la gente busca). En inglés el nombre no se traduce; solo el lema.

**Propuesta de valor:** Para quien quiere ayudar y no sabe dónde, Una Mano muestra qué hacer cerca, dónde es y quién lo organiza. No todo está verificado ni tiene fecha: eso se dice en cada ficha, nunca en general.

**Qué no somos:** no recaudamos donaciones ni intermediamos dinero.

---

## 1. Color y 2. Tipografía

Viven en [`DESIGN.md`](../DESIGN.md), junto con formas, componentes, movimiento y la mascota Manito. Esta guía conserva el nombre, el logo y la voz.

---

## 3. Logo Usage

### Variants

- Wordmark: "Una Mano" en Outfit 700, seguido de un punto en sol sobre índigo, o en índigo sobre fondo claro: **Una Mano.**
- Mascota: Manito (ver `DESIGN.md`).
- Ícono: la mano abierta de Manito sobre un cuadro índigo, simplificada (ver `DESIGN.md` › Mascota). En `favicon.ico`, el de 16 px es un dibujo aparte, ajustado a la cuadrícula de píxeles, y el de 32 px va sin boca.

### Archivos

| Archivo                                                                                         | Uso                                                                                                |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `docs/brand/wordmark-sobre-indigo.svg`, `wordmark-sobre-oscuro.svg`, `wordmark-sobre-claro.svg` | Wordmark en curvas, no necesita la fuente. El de índigo trae su fondo; los otros son transparentes |
| `docs/brand/manito-saluda.svg`, `manito-senala.svg`, `manito-celebra.svg`                       | Poses de Manito, exportadas de `manito.tsx`. Solo sobre fondo claro                                |
| `docs/brand/icono.svg`                                                                          | Ícono vectorial, para perfiles y piezas grandes                                                    |
| `src/app/favicon.ico`                                                                           | Pestaña del navegador (16, 32 y 48 px)                                                             |
| `src/app/apple-icon.png`                                                                        | Inicio de iPhone y iPad (180 px, sin esquinas: iOS las redondea)                                   |
| `public/icons/`                                                                                 | Íconos de Android, enlazados desde `src/app/manifest.ts`                                           |

Los íconos y las poses se regeneran con `npx tsx scripts/brand-icons.tsx` cuando cambie `manito.tsx`. Los wordmarks son archivos fijos.

### Don'ts

- No escribir "UnaMano" junto, ni "una mano" en minúsculas, como marca.
- No poner el wordmark con punto sol sobre fondo claro (1.4:1), ni girarlo, estirarlo o darle sombra difusa.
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
