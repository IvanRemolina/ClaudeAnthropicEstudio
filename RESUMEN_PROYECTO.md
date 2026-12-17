# Resumen del proyecto ClaudeAnthropicEstudio

## Propósito

`ClaudeAnthropicEstudio` es una aplicación web estática de tarjetas de estudio
para **Claude Certified Developer – Foundations**. Permite seleccionar módulos,
cambiar entre español e inglés, buscar tarjetas, mezclar el mazo y marcar
tarjetas como aprendidas.

No necesita servidor, Node.js ni paquetes externos. Se abre directamente
con `index.html`, aunque también puede servirse desde cualquier servidor
estático.

## Estructura del proyecto

```text
ClaudeAnthropicEstudio/
├── index.html
├── app.js
├── data.js
├── styles.css
└── data/
    └── claudeDeveloperFoundations.json
```

### Archivos

- `index.html`: documento principal. Carga `data.js` y después `app.js`.
- `data.js`: contiene el objeto `window.STUDY_DATA`, generado a partir del
  JSON fuente.
- `app.js`: construye la interfaz, filtra tarjetas, controla el idioma y
  guarda preferencias en `localStorage`.
- `styles.css`: estilos de la aplicación.
- `data/claudeDeveloperFoundations.json`: fuente estructurada del contenido
  de estudio.

## Flujo de datos

1. `index.html` carga `data.js`.
2. `data.js` asigna el contenido a `window.STUDY_DATA`.
3. `app.js` lee `window.STUDY_DATA`.
4. El usuario selecciona una asignatura y submódulos.
5. `app.js` crea un mazo con las tarjetas seleccionadas.
6. La selección, el idioma y las tarjetas aprendidas se guardan en
   `localStorage`.

No se usa `fetch`: el navegador recibe el contenido porque `data.js` contiene
el JSON convertido a una asignación JavaScript.

## Estructura del JSON

El archivo `data/claudeDeveloperFoundations.json` tiene esta forma:

```json
{
  "title": "Study Cards",
  "version": 1,
  "subjects": [
    {
      "id": "claude-developer-foundations",
      "title": {
        "en": "Claude Certified Developer – Foundations",
        "es": "Fundamentos para desarrolladores certificados de Claude"
      },
      "modules": [
        {
          "id": "m1-mso-foundations",
          "title": {
            "en": "M1 · MSO Foundations",
            "es": "M1 · Fundamentos de MSO"
          },
          "submodules": [
            {
              "id": "m1-mso-foundations-02-how-llms-behave-tokens",
              "title": {
                "en": "02 How LLMs Behave · Tokens",
                "es": "02 Comportamiento de los LLM · Tokens"
              },
              "cards": [
                {
                  "id": "card-001",
                  "concept": {
                    "en": "Tokens and the context window as a fixed budget",
                    "es": "Los tokens y la ventana de contexto como presupuesto fijo"
                  },
                  "explanation": {
                    "en": "Explanation in English",
                    "es": "Explicación en español"
                  },
                  "source": "https://example.com/source",
                  "highlights": {
                    "en": ["fixed budget"],
                    "es": ["presupuesto fijo"]
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### Jerarquía

```text
root
└── subjects[]
    └── subject
        └── modules[]
            └── module
                └── submodules[]
                    └── submodule
                        └── cards[]
                            └── card
```

## Campos por nivel

### Raíz

- `title`: nombre general del conjunto de tarjetas.
- `version`: versión del formato de datos.
- `subjects`: lista de asignaturas.

### Subject

- `id`: identificador estable de la asignatura.
- `title`: texto bilingüe con claves `en` y `es`.
- `modules`: lista de módulos.

### Module

- `id`: identificador estable del módulo.
- `title`: texto bilingüe con claves `en` y `es`.
- `submodules`: lista de submódulos.

### Submodule

- `id`: identificador estable del submódulo.
- `title`: texto bilingüe con claves `en` y `es`.
- `cards`: lista de tarjetas.

### Card

- `id`: identificador estable de la tarjeta.
- `concept`: concepto o pregunta de la cara frontal, bilingüe.
- `explanation`: explicación de la cara posterior, bilingüe.
- `source`: URL de la fuente.
- `highlights`: términos que se resaltan en la explicación, separados por
  idioma.

## Contenido actual

El archivo contiene:

- 1 asignatura;
- 5 módulos;
- 35 submódulos;
- 127 tarjetas;
- 127 identificadores de tarjeta únicos;
- 127 tarjetas con `source`;
- 127 tarjetas con `highlights`;
- 127 tarjetas con `concept` y `explanation` en inglés y español.

Los módulos tienen 11, 8, 5, 5 y 6 submódulos respectivamente.

## Uso en `app.js`

- `text(value)` selecciona `es` o `en`.
- `allSubmodules(subject)` obtiene todos los submódulos de una asignatura.
- `buildDeck()` crea el mazo con las tarjetas seleccionadas.
- `renderModuleSelection()` crea los controles de módulos y submódulos.
- `renderCard()` muestra concepto, explicación, fuente y términos destacados.
- `savePreferences()` guarda selección y progreso en `localStorage`.
- `state.known` contiene los `id` de las tarjetas aprendidas.

Claves principales de `localStorage`:

- `study-language`: idioma activo.
- `study-subject`: asignatura activa.
- `study-selection:<subjectId>`: submódulos seleccionados.
- `study-known:<subjectId>`: tarjetas aprendidas.

## Reglas para modificar el JSON

1. Mantener los identificadores únicos.
2. Mantener las claves `en` y `es` en todos los textos bilingües.
3. No cambiar un `id` existente: se usa para recordar el progreso.
4. Mantener `cards`, `modules` y `submodules` como arrays.
5. Mantener `highlights` como arrays de cadenas.
6. Conservar `source` como una URL completa.
7. Validar el JSON con un parser antes de regenerar `data.js`.

## Relación entre JSON y `data.js`

`data/claudeDeveloperFoundations.json` es la fuente legible y editable.
`data.js` contiene una versión incrustada para que la página funcione sin
solicitudes de red.

El contenido de ambos debe coincidir. Si se modifica el JSON, se debe
regenerar `data.js` de modo que comience con:

```js
window.STUDY_DATA = { ... };
```

No conviene mantener el JSON y `data.js` como fuentes independientes, porque
pueden quedar desincronizados.
