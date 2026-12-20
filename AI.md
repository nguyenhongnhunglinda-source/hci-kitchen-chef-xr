# Use of AI and Development Tools

This file documents the use of AI in the prototype.

## Tools Used

| Tool | Use in the Project |
| --- | --- |
| OpenAI Codex (version unknown) December 2026| Assistance with implementing the recipe display and refining its design. An initial recipe display was created manually, then adjusted and given a more modern design with Codex. Codex also added `recipe-quantities.js` to implement the recipe quantity adjustment logic. |
| Claude Sonnet 5.5 (Anthropic) December 2026| Added the voice command simulation, the translation of the interface to English (we accidentally implemented the interface in German), and GitHub guidance |
| A-Frame / Three.js | Rendering the existing 3D kitchen and the recipe display attached to the camera. |
| HTML / CSS | Styling the display, controls, and input dialogs. |
| Vite / npm | Local HTTPS development server and dependency installation. |

## Scope of AI Assistance

- A collapsible recipe display.
- A more modern appearance with transparent surfaces, rounded corners, Helvetica with Arial as a fallback font, and blue accents.
- An adjustable serving count from 1 to 20 people, with proportional ingredient quantities.
- An eye button to hide and show the display while preserving the recipe state.
- Inputs for available ingredients and recipe names, along with local suggestions from the included example recipes.
- A simulated voice command in step 3 that opens the alternatives after 2 seconds.
- An alternatives screen that marks ingredients already in the kitchen in green.
- The step text that updates automatically with the chosen alternative.
- Translation of all texts and recipes to English.

The base kitchen scene come from the provided course project (this repository is a fork of hci-intro-a-frame). Additional kitchen objects were designed and added by us. 

## Our approach to building the prototype with AI

**Overall workflow**
1. We defined the concept and core interaction ourselves (persona, hands-free cooking, alternatives for missing ingredients).
2. We built a first version of the recipe display manually. We then refined its design and added input handling and quantity logic with OpenAI Codex.
3. We used Claude for the voice-command simulation, the alternatives screen with green marking, the English translation.

**Scope of our prompts**
- Short, task-focused requests, e.g. "show alternatives for olive oil two seconds after the voice command" or "mark ingredients we have at home in green".
- We pasted our code into the chat and asked for exact places to change.

**Problems we ran into and how we solved them**
- The interface was first implemented in German -> we had it translated to English.
- Merge conflicts between our two branches -> we resolved them manually.
  
## What we changed, tested, and checked ourselves
- We tested the full flow in the browser: home screen, recipe selection, step navigation, the simulated voice command, marking an alternative, selecting an alternative and the updated step text.
- We reviewed all the English texts ourselves.

## Source Code Labeling

AI-generated files include an `AI-ASSISTED` comment at the beginning, with a reference to this file.

| File | Scope of AI Assistance |
| --- | --- |
| `src/recipe-screen.js`, `src/recipe-screen.css` | (Codex) More modern design, input handling, and interactivity. |
| `src/recipe-screen.js`| (Claude) voice simulation, alternative screen with green marking, English translation, stepText() and isAtHome were added |
| `src/utils/recipe-quantities.js` | Scaling and formatting ingredient quantities. |

Temporary browser verification scripts were also generated, executed, and subsequently removed by Codex. They are not permanently included in the project.
