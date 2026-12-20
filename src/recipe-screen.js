/* AI-assisted (OpenAI Codex, 18./19./20.12.2026): entire recipe display, design, input handling, interactivity (adapted) */
// AI-assisted (Claude, 20.12.2026): translation of all texts to English (adapted)
import 'aframe';
import { formatIngredient } from './utils/recipe-quantities.js';

// A separate presentation layer: the kitchen and its original components stay intact.
const scene = document.querySelector('a-scene');
const recipes = [
  {
    name: 'Pasta with tomato sauce',
    time: '20 min',
    ingredients: [
      { amount: 200, unit: 'g', name: 'pasta' },
      { amount: 400, unit: 'g', name: 'tomatoes' },
      { amount: 1, name: 'onion', plural: 'onions' },
      { amount: 1, name: 'garlic clove', plural: 'garlic cloves' },
      { amount: 2, unit: 'tbsp', name: 'olive oil' },
      { name: 'Salt & pepper' },
    ],
    steps: [
      'Bring water to a boil in a pot and add salt.',
      'Peel and finely dice the onion and garlic clove.',
      'Heat the olive oil. Sauté the onion and garlic in it.',
      'Add the tomatoes and let the sauce simmer for 10 minutes.',
      'Cook the pasta according to the package and drain.',
      'Mix the pasta with the sauce. Season with salt and pepper.',
    ],
  },
  {
    name: 'Vegetable stir-fry',
    time: '25 min',
    ingredients: [
      { amount: 1, name: 'zucchini', plural: 'zucchinis' },
      { amount: 2, name: 'bell peppers' },
      { amount: 2, name: 'carrot', plural: 'carrots' },
      { amount: 1, name: 'onion', plural: 'onions' },
      { amount: 2, unit: 'tbsp', name: 'olive oil' },
      { name: 'Salt & pepper' },
    ],
    steps: [
      'Wash the vegetables and cut them into small pieces.',
      'Peel and finely dice the onion.',
      'Heat the olive oil in a pan and sauté the onion.',
      'Add the carrots and bell peppers and fry for 5 minutes.',
      'Add the zucchini and cook for another 5 minutes.',
      'Season with salt and pepper and serve.',
    ],
  },
];

AFRAME.registerComponent('recipe-screen', {
  init() {
    this.view = 'cooking';
    this.hidden = false;
    this.recipeIndex = 0;
    this.servings = 2;
    this.pantryText = '';
    this.searchText = '';
    this.resultIndices = [];
    this.resultMessage = '';
    this.step = 0;
    this.ingredientsOpen = false;
    this.missing = null;
    // AI-generated (Claude, 19.12.2026): added voice simulation (adapted)
    this.heard = '';
    this.oilDone = false;
    this.voiceTimer = null;
    // End of AI-generated code
    this.substitutions = {};
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1400;
    this.canvas.height = 850;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new AFRAME.THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = AFRAME.THREE.SRGBColorSpace;
    this.mesh = new AFRAME.THREE.Mesh(
      new AFRAME.THREE.PlaneGeometry(1.4, 0.85),
      new AFRAME.THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.mesh.renderOrder = 1000;
    this.el.setObject3D('screen', this.mesh);
    this.el.setAttribute('position', '0 0 -1');
    this.el.setAttribute('aria-label', 'Kitchen-Chef XR recipe display');
    this.buttons = [];
    this.description = document.createElement('section');
    this.description.className = 'recipe-accessible';
    this.description.setAttribute('aria-label', 'Recipe controls');
    document.body.appendChild(this.description);
    this.inputDialog = document.createElement('dialog');
    this.inputDialog.className = 'recipe-input-dialog';
    this.inputDialog.innerHTML = `<form method="dialog">
      <label for="recipe-query"></label>
      <textarea id="recipe-query" maxlength="250"></textarea>
      <div><button type="button" data-cancel>Cancel</button><button type="submit">Apply</button></div>
    </form>`;
    document.body.appendChild(this.inputDialog);
    this.inputDialog
      .querySelector('[data-cancel]')
      .addEventListener('click', () => this.inputDialog.close());
    this.inputDialog.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      this[this.editingField] = this.inputDialog.querySelector('textarea').value.trim();
      this.inputDialog.close();
      this.draw();
    });
    this.inputDialog.addEventListener('close', () => {
      if (this.walker) this.walker.setAttribute('wasd-controls', 'enabled', this.walkingEnabled);
    });
    this.resize = () => {
      const camera = scene.camera;
      if (!camera) return;
      const aspect = scene.renderer.domElement.clientWidth / scene.renderer.domElement.clientHeight;
      const height = 2 * Math.tan(AFRAME.THREE.MathUtils.degToRad(camera.fov || 80) / 2);
      this.el.object3D.scale.setScalar(
        Math.min(((height * aspect) / 1.4) * 0.91, (height / 0.85) * 0.88),
      );
    };
    window.addEventListener('resize', this.resize);
    this.draw();
  },
  tick() {
    this.resize();
    scene.querySelectorAll('[raycaster]').forEach((el) => {
      if (el.getAttribute('raycaster').objects !== '.recipe-control') {
        el.setAttribute('raycaster', 'objects', '.recipe-control');
      }
    });
  },
  box(x, y, w, h, fill = null) {
    const c = this.ctx;
    c.save();
    const radius = Math.min(24, h / 2);
    const glass = c.createLinearGradient(x, y, x + w * 0.25, y + h);
    glass.addColorStop(0, 'rgba(255,255,255,.91)');
    glass.addColorStop(1, 'rgba(242,245,250,.76)');
    c.fillStyle = fill || glass;
    c.shadowColor = 'rgba(20,30,50,.13)';
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = fill === '#007aff' ? 'rgba(255,255,255,.15)' : 'rgba(255,255,255,.7)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  },
  text(text, x, y, size = 25, maxWidth, color = '#1d1d1f', weight = size >= 29 ? '600' : '400') {
    const c = this.ctx;
    c.fillStyle = color;
    c.font = `${weight} ${size}px Helvetica, Arial, sans-serif`;
    if (!maxWidth) {
      c.fillText(text, x, y);
      return;
    }
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width > maxWidth && line) {
        c.fillText(line, x, y);
        y += size * 1.55;
        line = word;
      } else line = next;
    }
    if (line) c.fillText(line, x, y);
  },
  button(label, x, y, w, h, action, accessibleLabel = label, fill = null) {
    const primary =
      /^(Next|Done|Start cooking|Select|View recipes|More recipes|Create recipe|Search recipe|Search for a new recipe)/.test(
        label,
      );
    this.box(x, y, w, h, fill || (primary ? '#007aff' : 'rgba(255,255,255,.83)'));
    const fontSize = w <= 54 ? 27 : 22;
    this.ctx.font = `500 ${fontSize}px Helvetica, Arial, sans-serif`;
    const labelX = x + (w - this.ctx.measureText(label).width) / 2;
    this.text(
      label,
      labelX,
      y + h / 2 + fontSize * 0.35,
      fontSize,
      undefined,
      primary ? '#ffffff' : '#1d1d1f',
      '500',
    );
    const el = document.createElement('a-plane');
    el.classList.add('recipe-control');
    el.setAttribute('width', w / 1000);
    el.setAttribute('height', h / 1000);
    el.setAttribute('position', `${(x + w / 2 - 700) / 1000} ${(425 - y - h / 2) / 1000} 0.005`);
    el.setAttribute(
      'material',
      'shader: flat; opacity: 0; transparent: true; depthWrite: false; depthTest: false',
    );
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      action();
      this.draw();
    });
    el.addEventListener('mouseenter', () => {
      document.body.style.cursor = 'pointer';
      el.setAttribute('material', 'color', '#007aff');
      el.setAttribute('material', 'opacity', 0.06);
    });
    el.addEventListener('mouseleave', () => {
      document.body.style.cursor = '';
      el.setAttribute('material', 'opacity', 0);
    });
    this.el.appendChild(el);
    this.buttons.push(el);
    const accessible = document.createElement('button');
    accessible.textContent = label;
    accessible.setAttribute('aria-label', accessibleLabel);
    accessible.addEventListener('click', () => {
      action();
      this.draw();
    });
    this.description.appendChild(accessible);
  },
  eyeToggle() {
    const x = 1321,
      y = 5,
      size = 44;
    this.button(
      '',
      x,
      y,
      size,
      size,
      () => {
        this.hidden = !this.hidden;
      },
      this.hidden ? 'Show display' : 'Hide display',
    );
    this.description.lastElementChild.setAttribute('aria-expanded', String(!this.hidden));
    const c = this.ctx;
    c.save();
    c.strokeStyle = this.hidden ? '#007aff' : '#1d1d1f';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x + 8, y + 22);
    c.bezierCurveTo(x + 15, y + 11, x + 29, y + 11, x + 36, y + 22);
    c.bezierCurveTo(x + 29, y + 33, x + 15, y + 33, x + 8, y + 22);
    c.stroke();
    c.beginPath();
    c.arc(x + 22, y + 22, 4, 0, Math.PI * 2);
    c.stroke();
    if (this.hidden) {
      c.beginPath();
      c.moveTo(x + 10, y + 10);
      c.lineTo(x + 34, y + 34);
      c.stroke();
    }
    c.restore();
  },
  finishDraw() {
    this.texture.needsUpdate = true;
    scene.components.raycaster?.refreshObjects();
    scene
      .querySelectorAll('[raycaster]')
      .forEach((el) => el.components.raycaster?.refreshObjects());
  },
  editField(field) {
    this.editingField = field;
    this.inputDialog.querySelector('label').textContent =
      field === 'pantryText' ? 'Enter available ingredients' : 'Search for a recipe';
    const input = this.inputDialog.querySelector('textarea');
    input.value = this[field];
    input.rows = field === 'pantryText' ? 4 : 2;
    input.placeholder =
      field === 'pantryText' ? 'e.g. pasta, tomatoes, onion' : 'e.g. pasta or vegetable stir-fry';
    this.walker = scene.querySelector('[wasd-controls]');
    this.walkingEnabled = this.walker?.getAttribute('wasd-controls').enabled ?? true;
    this.walker?.setAttribute('wasd-controls', 'enabled', false);
    this.inputDialog.showModal();
    input.focus();
  },
  searchRecipes(byIngredients) {
    const normalize = (value) =>
      value
        .toLocaleLowerCase('en-US')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
    const query = normalize(byIngredients ? this.pantryText : this.searchText).trim();
    if (!query) {
      this.discoveryMessage = byIngredients
        ? 'Please enter the ingredients you have first.'
        : 'Please enter a recipe name.';
      return;
    }
    this.discoveryMessage = '';
    const terms = query
      .split(/[,;\n]+/)
      .map((term) => term.trim())
      .filter(Boolean);
    this.resultIndices = recipes
      .map((recipe, index) => {
        const haystack = normalize(
          recipe.name + ' ' + recipe.ingredients.map((item) => item.name).join(' '),
        );
        const score = byIngredients
          ? terms.filter((term) => haystack.includes(term)).length
          : Number(normalize(recipe.name).includes(query));
        return { index, score };
      })
      .filter((result) => result.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((result) => result.index);
    this.resultMessage = byIngredients
      ? 'Suggestions from your collection. Check the full ingredient list.'
      : `Search results for “${this.searchText}”`;
    this.go('results');
  },
  inputField(field, x, y, w, placeholder, accessibleLabel) {
    this.button('', x, y, w, 80, () => this.editField(field), accessibleLabel);
    const value = this[field];
    const preview = value.length > 65 ? value.slice(0, 62) + '…' : value;
    this.text(preview || placeholder, x + 20, y + 34, 20, w - 40, value ? '#1d1d1f' : '#6e6e73');
  },
  selectRecipe(index) {
    this.recipeIndex = index;
    this.step = 0;
    this.substitutions = {};
    // AI-generated (Claude, 19.12.2026): reset voice simulation (unchanged)
    this.oilDone = false;
    // End of AI-generated code
    this.ingredientsOpen = false;
    this.go('ingredients');
  },
  ingredientLabel(ingredient, index) {
    return formatIngredient(this.substitutions[index] || ingredient, this.servings);
  },
  servingControls(x, y) {
    this.box(x, y, 330, 54);
    this.text(
      `${this.servings} ${this.servings === 1 ? 'person' : 'people'}`,
      x + 85,
      y + 35,
      22,
    );
    this.button(
      '−',
      x + 5,
      y + 5,
      44,
      44,
      () => {
        this.servings = Math.max(1, this.servings - 1);
      },
      'One person fewer',
    );
    this.button(
      '+',
      x + 281,
      y + 5,
      44,
      44,
      () => {
        this.servings = Math.min(20, this.servings + 1);
      },
      'One person more',
    );
  },
  // AI-generated (Claude, 20.12.2026): stepText() replaces ingredient names in the step text (adapted)
  stepText(recipe) {
    let text = recipe.steps[this.step];
    recipe.ingredients.forEach((ingredient, i) => {
      const alternative = this.substitutions[i];
      if (!alternative) return;
      // "2 tbsp canola oil" -> "canola oil"
      const name = alternative.replace(/^[\d½¼.,]+\s*(?:g|tbsp|tsp)?\s*/, '');
      text = text.replaceAll(ingredient.name, name);
    });
    return text;
  }, // End of AI-generated code
  go(view) {
    this.view = view;
  },
  draw() {
    const c = this.ctx;
    c.clearRect(0, 0, 1400, 850);
    this.buttons.forEach((b) => b.remove());
    this.buttons = [];
    this.description.replaceChildren();
    document.body.style.cursor = '';
    this.eyeToggle();
    if (this.hidden) {
      this.finishDraw();
      return;
    }
    const recipe = recipes[this.recipeIndex];

    if (this.view === 'cooking') {
      this.box(35, 5, 520, 44);
      this.text(recipe.name, 55, 35, 25, 480, '#1d1d1f', '600');
      this.box(35, 65, 1330, 130);
      this.text(
        `STEP ${this.step + 1} OF ${recipe.steps.length}`,
        63,
        105,
        18,
        undefined,
        '#0066cc',
        '600',
      );
      // AI-generated (Claude, 20.12.2026): step text with chosen alternative (unchanged)
      this.text(this.stepText(recipe), 63, 151, 27, 1270, '#1d1d1f', '500');
      // End of AI-generated code
      c.fillStyle = 'rgba(0,122,255,.12)';
      c.beginPath();
      c.roundRect(1160, 93, 175, 6, 3);
      c.fill();
      c.fillStyle = '#007aff';
      c.beginPath();
      c.roundRect(1160, 93, (175 * (this.step + 1)) / recipe.steps.length, 6, 3);
      c.fill();
      this.servingControls(35, 220);
      this.button(
        this.ingredientsOpen ? 'Hide ingredients  −' : 'Show ingredients  +',
        35,
        294,
        330,
        58,
        () => {
          this.ingredientsOpen = !this.ingredientsOpen;
        },
      );
      if (this.ingredientsOpen) {
        this.box(35, 354, 330, 270);
        recipe.ingredients.forEach((ingredient, i) =>
          this.text(`• ${this.ingredientLabel(ingredient, i)}`, 55, 394 + i * 40, 19),
        );
      }
      const navY = this.ingredientsOpen ? 644 : 374;
      this.button('← Back', 35, navY, 155, 58, () => {
        if (this.step > 0) this.step--;
        else this.go('ingredients');
      });
      this.button(
        this.step === recipe.steps.length - 1 ? 'Done ✓' : 'Next →',
        210,
        navY,
        155,
        58,
        () => {
          if (this.step < recipe.steps.length - 1) this.step++;
          else this.go('done');
        },
      );
      this.button('Recipes', 35, navY + 78, 330, 52, () => this.go('food'));

      // AI-generated (Claude, 19.12.2026): voice simulation for missing olive oil (adapted)
      const oil = recipe.ingredients.findIndex((item) => /olive oil/i.test(item.name));
      const wantsOil = this.step === 2 && oil >= 0 && !this.oilDone && !this.substitutions[oil];
      if (wantsOil) {
        this.box(400, 737, 600, 62, 'rgba(255,255,255,.92)');
        this.text('“I dont have any olive oil”', 430, 776, 24, undefined, '#1d1d1f', '500');
        if (!this.voiceTimer) {
          this.voiceTimer = setTimeout(() => {
            this.voiceTimer = null;
            if (this.view !== 'cooking' || this.step !== 2) return;
            this.oilDone = true;
            this.missing = oil;
            this.go('alternatives');
            this.draw();
          }, 2000);
        }
      } // End of AI-generated code (from Claude)
    } else if (this.view === 'welcome') {
      this.box(310, 170, 780, 470);
      this.text('Welcome!', 510, 270, 46);
      this.text('What would you like to cook today?', 425, 355, 30);
      this.button('View recipes →', 500, 440, 390, 75, () => this.go('food'));
    } else if (this.view === 'food') {
      this.text('What would you like to cook?', 400, 140, 38);
      recipes.forEach((r, i) => {
        const x = 100 + i * 410;
        this.box(x, 205, 380, 430);
        this.text(r.name, x + 25, 265, 26, 330);
        this.drawDish(x + 190, 400, i);
        this.text(
          `${r.time}  ·  ${this.servings} ${this.servings === 1 ? 'person' : 'people'}`,
          x + 35,
          530,
          21,
        );
        this.button('Select →', x + 35, 555, 310, 60, () => this.selectRecipe(i));
      });
      this.box(920, 205, 380, 430);
      this.text('Search for a new recipe', 945, 265, 26, 330);
      c.fillStyle = 'rgba(0,122,255,.1)';
      c.beginPath();
      c.arc(1110, 395, 62, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#007aff';
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(1088, 395);
      c.lineTo(1132, 395);
      c.moveTo(1110, 373);
      c.lineTo(1110, 417);
      c.stroke();
      this.text('With ingredients or recipe names', 955, 530, 20, 310, '#6e6e73');
      this.button('Search for a new recipe', 955, 555, 310, 60, () => this.go('discover'));
      this.button('← Start', 35, 737, 170, 62, () => this.go('welcome'));
    } else if (this.view === 'discover') {
      this.text('Find a new recipe', 400, 130, 38);
      this.box(125, 185, 550, 430);
      this.text('Enter available ingredients', 155, 244, 28, 490);
      this.text('What do you have in your kitchen right now?', 155, 282, 21, 490, '#6e6e73');
      this.inputField(
        'pantryText',
        155,
        315,
        490,
        'e.g. pasta, tomatoes, onion',
        'Enter available ingredients',
      );
      this.text('Separate ingredients with commas', 175, 430, 19, 450, '#6e6e73');
      this.button('Create recipe', 155, 515, 490, 62, () => this.searchRecipes(true));
      this.box(725, 185, 550, 430);
      this.text('Search recipe', 755, 244, 28);
      this.text('Already know what you feel like?', 755, 282, 21, 490, '#6e6e73');
      this.inputField('searchText', 755, 315, 490, 'Enter a recipe name', 'Enter a recipe name');
      this.text('Find recipes in your collection', 775, 430, 19, 450, '#6e6e73');
      this.button(
        'Search recipe',
        755,
        515,
        490,
        62,
        () => this.searchRecipes(false),
        'Search by recipe name',
      );
      if (this.discoveryMessage) this.text(this.discoveryMessage, 155, 670, 23, 1090, '#b34b00');
      this.button('← Back', 35, 737, 190, 62, () => this.go('food'));
    } else if (this.view === 'results') {
      this.text('Your recipe suggestions', 400, 130, 38);
      this.text(this.resultMessage, 185, 182, 22, 1070, '#1d1d1f');
      if (!this.resultIndices.length) {
        this.box(250, 255, 900, 260);
        this.text('No matching recipe yet', 290, 330, 32);
        this.text(
          'Nothing found in your collection. Try another name or other ingredients.',
          290,
          390,
          24,
          800,
        );
      }
      this.resultIndices.forEach((index, row) => {
        const recipe = recipes[index],
          y = 235 + row * 185;
        this.box(185, y, 1030, 155);
        this.text(recipe.name, 220, y + 52, 29, 650);
        this.text(`${recipe.time} · check ingredients and amounts`, 220, y + 100, 21, 650, '#6e6e73');
        this.button('Select →', 950, y + 50, 225, 58, () => this.selectRecipe(index));
      });
      this.button('← Back', 35, 737, 190, 62, () => this.go('discover'));
    } else if (this.view === 'ingredients' || this.view === 'missing') {
      const missing = this.view === 'missing';
      this.text(missing ? 'Which ingredient are you missing?' : recipe.name, 370, 140, 36);
      this.box(380, 185, 640, 490);
      this.text(missing ? 'Select ingredient' : 'Ingredients', 420, 239, 29);
      if (!missing) this.servingControls(1035, 185);
      recipe.ingredients.forEach((ingredient, i) => {
        if (missing)
          this.button(this.ingredientLabel(ingredient, i), 415, 260 + i * 62, 570, 53, () => {
            this.heard = '';
            this.missing = i;
            this.go('alternatives');
          });
        else this.text(`• ${this.ingredientLabel(ingredient, i)}`, 425, 300 + i * 57, 26);
      });
      this.button('← Back', 35, 650, 340, 62, () => this.go(missing ? 'cooking' : 'food'));
      this.button(missing ? 'Continue cooking →' : 'Start cooking →', 35, 737, 340, 62, () =>
        this.go('cooking'),
      );
    } else if (this.view === 'alternatives') {
      const alternatives = this.alternatives();
      this.text('Alternative ingredients', 435, 145, 38);
      if (this.heard) this.text(`“${this.heard}”`, 435, 182, 21, 600, '#6e6e73');
      this.box(325, 195, 750, 460);
      this.text(
        `Instead of: ${this.ingredientLabel(recipe.ingredients[this.missing], this.missing)}`,
        365,
        255,
        27,
      );
      // AI-generated (Claude, 20.12.2026): green marking of alternatives available at home (adapted)
            alternatives.forEach((item, i) => {
        const atHome = this.isAtHome(item);
        this.button(
          atHome ? `${item}` : item,
          365,
          300 + i * 88,
          670,
          68,
          () => {
            this.substitutions[this.missing] = item;
            this.go('cooking');
          },
          item,
          atHome ? 'rgba(52,199,89,.35)' : null,
        );
      });
       // End of AI-generated code
      this.button('← Back', 35, 737, 190, 62, () => this.go('missing'));
    } else {
      this.box(35, 155, 420, 300);
      this.text('Enjoy your meal!', 55, 218, 32);
      this.text(recipe.name, 55, 280, 25, 375);
      this.button('More recipes →', 55, 355, 380, 65, () => this.go('food'));
    }
    this.finishDraw();
  },
  // AI-generated (Claude, 20.12.2026): items that already exist in the kitchen (adapted)
    isAtHome(item) {
    return /butter/i.test(item);
  },
  // End of AI-generated code
  alternatives() {
    const ingredient = recipes[this.recipeIndex].ingredients[this.missing].name;
    if (/pasta/i.test(ingredient))
      return ['200 g whole-wheat noodles', '200 g gluten-free pasta', '200 g rice noodles'];
    if (/tomato/i.test(ingredient))
      return ['400 g passata', '400 g canned tomatoes', '400 g fresh tomatoes'];
    if (/olive oil/i.test(ingredient))
      return ['2 tbsp canola oil', '2 tbsp sunflower oil', '2 tbsp butter'];
    if (/onion/i.test(ingredient)) return ['2 shallots', '2 spring onions', '½ leek'];
    if (/garlic/i.test(ingredient))
      return ['½ tsp garlic powder', '1 small shallot', 'Leave out the garlic'];
    if (/salt/i.test(ingredient))
      return ['Herbs', 'Paprika powder', 'Season with the spices you have'];
    return ['200 g broccoli', '200 g mushrooms', '200 g green beans'];
  },
  drawDish(x, y, variant) {
    const c = this.ctx;
    c.save();
    c.shadowColor = 'rgba(25,40,60,.12)';
    c.shadowBlur = 20;
    c.shadowOffsetY = 8;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x, y, 108, 78, 0, 0, Math.PI * 2);
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#edf0f5';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y, 88, 59, 0, 0, Math.PI * 2);
    c.stroke();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let i = 0; i < 13; i++) {
      const px = x + Math.sin(i * 2.4) * 53,
        py = y + Math.cos(i * 2.4) * 30;
      c.beginPath();
      if (variant === 0) {
        c.strokeStyle = '#e9b65e';
        c.lineWidth = 7;
        c.moveTo(px - 15, py - 8);
        c.bezierCurveTo(px + 32, py - 20, px - 25, py + 18, px + 13, py + 10);
        c.stroke();
      } else {
        c.fillStyle = ['#67a973', '#f3a05a', '#db6f61'][i % 3];
        c.roundRect(px - 10, py - 8, 20, 16, 5);
        c.fill();
      }
    }
    if (variant === 0) {
      c.fillStyle = '#d87968';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(x + Math.sin(i * 2) * 40, y + Math.cos(i * 2) * 24, 7, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  },
  remove() {
    window.removeEventListener('resize', this.resize);
    this.inputDialog.close();
    this.inputDialog.remove();
    this.description.remove();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
    this.el.removeObject3D('screen');
  },
});

function mountRecipeScreen() {
  scene.addEventListener('componentinitialized', (event) => {
    if (['raycaster', 'gaze-cursor'].includes(event.detail.name)) {
      event.target.setAttribute('raycaster', 'objects', '.recipe-control');
    }
  });

  scene.setAttribute('raycaster', 'objects', '.recipe-control');
  scene
    .querySelectorAll('[raycaster]')
    .forEach((el) => el.setAttribute('raycaster', 'objects', '.recipe-control'));
  const screen = document.createElement('a-entity');
  screen.id = 'recipe-screen';
  screen.setAttribute('recipe-screen', '');
  scene.querySelector('[camera]').appendChild(screen);
  scene.querySelectorAll('[hint-card]').forEach((el) => el.components['hint-card']?.hide());
}
if (scene.hasLoaded) mountRecipeScreen();
else scene.addEventListener('loaded', mountRecipeScreen, { once: true });
/* End of AI-assisted code */