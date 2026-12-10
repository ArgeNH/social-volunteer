# Brand Guidelines v1.0

> Last updated: 2026-12-10
> Status: Active

## Quick Reference

| Element         | Value                                            |
| --------------- | ------------------------------------------------ |
| Name            | Una Mano                                         |
| Tagline         | Voluntariado cerca de ti · Volunteering near you |
| Primary Color   | #D52B1E                                          |
| Secondary Color | #FFD21F                                          |
| Primary Font    | Familjen Grotesk                                 |
| Voice           | Cercana, directa, concreta                       |

**Por qué "Una Mano":** "echar una mano" y "lend a hand" significan lo mismo en los dos idiomas. El nombre dice qué hace quien llega (ayudar), y el lema dice dónde lo encuentra (cerca, con la palabra "voluntariado" que la gente busca). En inglés el nombre no se traduce; solo el lema.

**Propuesta de valor:** Para quien quiere ayudar y no sabe dónde, Una Mano muestra voluntariados verificados cerca, con fecha, lugar y quién organiza.

**Qué no somos:** no recaudamos donaciones ni intermediamos dinero.

---

## 1. Color Palette

### Primary Colors

| Name       | Hex     | RGB             | Usage                                                                       |
| ---------- | ------- | --------------- | --------------------------------------------------------------------------- |
| Flag Red   | #D52B1E | rgb(213,43,30)  | Punto del wordmark, insignia "Convocatoria pública", foco, favorito marcado |
| Sun Yellow | #FFD21F | rgb(255,210,31) | Texto de botones primarios sobre tinta, avisos, insignia "Ejemplo"          |

### Neutral Palette

| Name            | Hex     | RGB              | Usage                     |
| --------------- | ------- | ---------------- | ------------------------- |
| Background      | #FBF8F1 | rgb(251,248,241) | Fondo claro               |
| Background Dark | #15120E | rgb(21,18,14)    | Fondo oscuro              |
| Ink             | #1B1712 | rgb(27,23,18)    | Texto y botones primarios |
| Paper           | #F4EFE4 | rgb(244,239,228) | Texto en modo oscuro      |

### Accessibility

- Ink sobre Background: contraste AAA.
- Sun sobre Ink en botones: contraste AAA.
- Los colores por causa del mapa (`src/lib/causes.ts`) tienen ≥ 3:1 contra el fondo del mapa (probado).

---

## 2. Typography

### Font Stack

```css
--font-heading:
  'Familjen Grotesk', system-ui, sans-serif; /* títulos y wordmark (variable CSS del proyecto: --font-display) */
--font-body: 'Atkinson Hyperlegible', system-ui, sans-serif; /* texto */
```

---

## 3. Logo Usage

### Variants

- Wordmark: "Una Mano" en Familjen Grotesk bold, seguido de un punto en Flag Red: **Una Mano.**
- Sin isotipo por ahora (una mano gráfica y el favicon quedan para una decisión aparte).

### Don'ts

- No escribir "UnaMano" junto, ni "una mano" en minúsculas, como marca.
- No traducir el nombre ("Lend a Hand" es solo una explicación, no la marca).

---

## 4. Voice & Tone

### Brand Personality

| Trait        | Description                                                                |
| ------------ | -------------------------------------------------------------------------- |
| **Cercana**  | Tutea en español; habla como un vecino que invita, no como una institución |
| **Directa**  | Dice qué hacer, dónde y cuándo                                             |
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
