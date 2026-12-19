# Use of AI and Development Tools

This file documents the use of AI in the prototype.

## Tools Used

| Tool | Use in the Project |
| --- | --- |
| OpenAI Codex | Assistance with implementing the recipe display and refining its design. An initial recipe display was created manually, then adjusted and given a more modern design with Codex. Codex also added `recipe-quantities.js` to implement the recipe quantity adjustment logic. |
| A-Frame / Three.js | Rendering the existing 3D kitchen and the recipe display attached to the camera. |
| HTML / CSS | Styling the display, controls, and input dialogs. |
| Vite / npm | Local HTTPS development server and dependency installation. |

## Scope of AI Assistance

- A collapsible recipe display.
- A more modern appearance with transparent surfaces, rounded corners, Helvetica with Arial as a fallback font, and blue accents.
- An adjustable serving count from 1 to 20 people, with proportional ingredient quantities.
- An eye button to hide and show the display while preserving the recipe state.
- Inputs for available ingredients and recipe names, along with local suggestions from the included example recipes.

The existing kitchen scene and its original components come from the provided project.

## Source Code Labeling

AI-generated files include an `AI-ASSISTED` comment at the beginning, with a reference to this file.

| File | Scope of AI Assistance |
| --- | --- |
| `src/recipe-screen.js`, `src/recipe-screen.css` | More modern design, input handling, and interactivity. |
| `src/utils/recipe-quantities.js` | Scaling and formatting ingredient quantities. |

Temporary browser verification scripts were also generated, executed, and subsequently removed by Codex. They are not permanently included in the project.
