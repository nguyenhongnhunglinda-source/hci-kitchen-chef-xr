# Kitchen-Chef XR

## The Idea
Kitchen-Chef XR is an augmented reality application for smart glasses that supports the entire cooking process by combining visual assistance with problem-solving capabilities. 
As the user cooks, the recipe is displayed as an interactive hologram, anchored in space next to the workspace. Since a cook’s hands are often dirty or occupied, navigation is entirely hands-free, utilizing the glasses’ gaze and voice recognition features.
The application offers particular value when ingredients are missing. In such cases, the AI ​​accesses the glasses’ camera, if an ingredient is out of stock, the app displays a list of suitable culinary alternatives. Because the AI ​​agent continuously scans the environment via the camera, it keeps track of the kitchen inventory. It highlights, from the list of alternatives, any substitute ingredient that is already on hand. The user can then simply ask where that specific ingredient is located.

## Base project
This repository is a fork of the course starter project
https://github.com/HCI-TUB/hci-intro-a-frame. The base kitchen scene was taken from it.
Additional kitchen objects were added by us.
An initial recipe display was created manually, then adjusted and given a more modern design with Codex. (OpenAI Codex, plus later additions by Claude). We specified the requirements and design, reviewed the results, and iterated on them.

## Use of AI
We used OpenAI Codex and Claude (Anthropic) for parts of the code.
Which files or parts were AI-generated or modified, what we changed and tested ourselves and how we worked with the tools
see [AI.md](AI.md).
AI-generated code is marked with comments in the source files.

## Run it
```bash
npm install
npm run dev
```

Open the printed `https://localhost:5173` URL and accept the certificate warning. The landing page links to both scenes.

**Desktop controls:** WASD to walk, drag the mouse to look, click to interact (Stage 2).

## URL parameters

| Parameter      | Effect                                                                              |
| -------------- | ----------------------------------------------------------------------------------- |
| `?debug=1`/`0` | Debug helpers on/off (grid, axes, position labels in Stage 1; event log in Stage 2) |
| `?input=gaze`  | Stage 2: head-gaze ring with 1.2 s dwell selection instead of mouse / controllers   |


## Control

| Input | Function |
| --- | --- |
| Mouse click | Select controls on the recipe display. |
| Click and drag | Look around the 3D kitchen. |
| WASD | Move through the scene. Movement is disabled while entering text. |
| Eye button | Hide or show the recipe display. |
