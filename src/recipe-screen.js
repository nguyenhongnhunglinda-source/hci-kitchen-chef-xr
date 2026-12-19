// AI-Assisted 
import 'aframe';
import { formatIngredient } from './utils/recipe-quantities.js';

// A separate presentation layer: the kitchen and its original components stay intact.
const scene = document.querySelector('a-scene');
const recipes = [
  {
    name: 'Pasta mit Tomatensauce',
    time: '20 Min.',
    ingredients: [
      { amount: 200, unit: 'g', name: 'Pasta' },
      { amount: 400, unit: 'g', name: 'Tomaten' },
      { amount: 1, name: 'Zwiebel', plural: 'Zwiebeln' },
      { amount: 1, name: 'Knoblauchzehe', plural: 'Knoblauchzehen' },
      { amount: 2, unit: 'EL', name: 'Olivenöl' },
      { name: 'Salz & Pfeffer nach Geschmack' },
    ],
    steps: [
      'Wasser in einem Topf zum Kochen bringen und salzen.',
      'Zwiebel und Knoblauch schälen und fein würfeln.',
      'Olivenöl erhitzen. Zwiebel und Knoblauch darin andünsten.',
      'Tomaten dazugeben und die Sauce 10 Minuten köcheln lassen.',
      'Pasta nach Packungsangabe kochen und abgießen.',
      'Pasta mit der Sauce mischen. Mit Salz und Pfeffer abschmecken.',
    ],
  },
  {
    name: 'Gemüsepfanne',
    time: '25 Min.',
    ingredients: [
      { amount: 1, name: 'Zucchini' },
      { amount: 2, name: 'Paprika' },
      { amount: 2, name: 'Karotte', plural: 'Karotten' },
      { amount: 1, name: 'Zwiebel', plural: 'Zwiebeln' },
      { amount: 2, unit: 'EL', name: 'Olivenöl' },
      { name: 'Salz & Pfeffer nach Geschmack' },
    ],
    steps: [
      'Gemüse waschen und in kleine Stücke schneiden.',
      'Zwiebel schälen und fein würfeln.',
      'Öl in einer Pfanne erhitzen und die Zwiebel andünsten.',
      'Karotten und Paprika dazugeben und 5 Minuten anbraten.',
      'Zucchini dazugeben und weitere 5 Minuten garen.',
      'Mit Salz und Pfeffer abschmecken und servieren.',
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
    this.el.setAttribute('aria-label', 'Kitchen-Chef XR Rezeptanzeige');
    this.buttons = [];
    this.description = document.createElement('section');
    this.description.className = 'recipe-accessible';
    this.description.setAttribute('aria-label', 'Rezeptsteuerung');
    document.body.appendChild(this.description);
    this.inputDialog = document.createElement('dialog');
    this.inputDialog.className = 'recipe-input-dialog';
    this.inputDialog.innerHTML = `<form method="dialog">
      <label for="recipe-query"></label>
      <textarea id="recipe-query" maxlength="250"></textarea>
      <div><button type="button" data-cancel>Abbrechen</button><button type="submit">Übernehmen</button></div>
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
    // Input-mode creates the gaze cursor asynchronously after scene initialization.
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
  button(label, x, y, w, h, action, accessibleLabel = label) {
    const primary =
      /^(Weiter|Fertig|Kochen starten|Auswählen|Rezepte ansehen|Weitere Rezepte|Rezept erstellen|Rezept suchen|Neues Rezept suchen)/.test(
        label,
      );
    this.box(x, y, w, h, primary ? '#007aff' : 'rgba(255,255,255,.83)');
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
      this.hidden ? 'Anzeige einblenden' : 'Anzeige ausblenden',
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
      field === 'pantryText' ? 'Vorhandene Zutaten angeben' : 'Rezept suchen';
    const input = this.inputDialog.querySelector('textarea');
    input.value = this[field];
    input.rows = field === 'pantryText' ? 4 : 2;
    input.placeholder =
      field === 'pantryText' ? 'z. B. Pasta, Tomaten, Zwiebel' : 'z. B. Pasta oder Gemüsepfanne';
    this.walker = scene.querySelector('[wasd-controls]');
    this.walkingEnabled = this.walker?.getAttribute('wasd-controls').enabled ?? true;
    this.walker?.setAttribute('wasd-controls', 'enabled', false);
    this.inputDialog.showModal();
    input.focus();
  },
  searchRecipes(byIngredients) {
    const normalize = (value) =>
      value
        .toLocaleLowerCase('de-DE')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
    const query = normalize(byIngredients ? this.pantryText : this.searchText).trim();
    if (!query) {
      this.discoveryMessage = byIngredients
        ? 'Bitte gib zuerst deine vorhandenen Zutaten an.'
        : 'Bitte gib einen Rezeptnamen ein.';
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
      ? 'Vorschläge aus deiner Sammlung. Prüfe die vollständige Zutatenliste.'
      : `Suchergebnisse für „${this.searchText}“`;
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
    this.ingredientsOpen = false;
    this.go('ingredients');
  },
  ingredientLabel(ingredient, index) {
    return formatIngredient(this.substitutions[index] || ingredient, this.servings);
  },
  servingControls(x, y) {
    this.box(x, y, 330, 54);
    this.text(
      `${this.servings} ${this.servings === 1 ? 'Person' : 'Personen'}`,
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
      'Eine Person weniger',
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
      'Eine Person mehr',
    );
  },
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
        `SCHRITT ${this.step + 1} VON ${recipe.steps.length}`,
        63,
        105,
        18,
        undefined,
        '#0066cc',
        '600',
      );
      this.text(recipe.steps[this.step], 63, 151, 27, 1270, '#1d1d1f', '500');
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
        this.ingredientsOpen ? 'Zutaten ausblenden  −' : 'Zutaten anzeigen  +',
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
      this.button('← Zurück', 35, navY, 155, 58, () => {
        if (this.step > 0) this.step--;
        else this.go('ingredients');
      });
      this.button(
        this.step === recipe.steps.length - 1 ? 'Fertig ✓' : 'Weiter →',
        210,
        navY,
        155,
        58,
        () => {
          if (this.step < recipe.steps.length - 1) this.step++;
          else this.go('done');
        },
      );
      this.button('Rezepte', 35, navY + 78, 330, 52, () => this.go('food'));
    } else if (this.view === 'welcome') {
      this.box(310, 170, 780, 470);
      this.text('Willkommen!', 510, 270, 46);
      this.text('Was möchtest du heute kochen?', 425, 355, 30);
      this.button('Rezepte ansehen →', 500, 440, 390, 75, () => this.go('food'));
    } else if (this.view === 'food') {
      this.text('Was möchtest du kochen?', 400, 140, 38);
      recipes.forEach((r, i) => {
        const x = 100 + i * 410;
        this.box(x, 205, 380, 430);
        this.text(r.name, x + 25, 265, 26, 330);
        this.drawDish(x + 190, 400, i);
        this.text(
          `${r.time}  ·  ${this.servings} ${this.servings === 1 ? 'Person' : 'Personen'}`,
          x + 35,
          530,
          21,
        );
        this.button('Auswählen →', x + 35, 555, 310, 60, () => this.selectRecipe(i));
      });
      this.box(920, 205, 380, 430);
      this.text('Neues Rezept suchen', 945, 265, 26, 330);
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
      this.text('Mit Zutaten oder Rezeptnamen', 955, 530, 20, 310, '#6e6e73');
      this.button('Neues Rezept suchen', 955, 555, 310, 60, () => this.go('discover'));
      this.button('← Start', 35, 737, 170, 62, () => this.go('welcome'));
    } else if (this.view === 'discover') {
      this.text('Ein neues Rezept finden', 400, 130, 38);
      this.box(125, 185, 550, 430);
      this.text('Vorhandene Zutaten angeben', 155, 244, 28, 490);
      this.text('Was hast du gerade in deiner Küche?', 155, 282, 21, 490, '#6e6e73');
      this.inputField(
        'pantryText',
        155,
        315,
        490,
        'z. B. Pasta, Tomaten, Zwiebel',
        'Vorhandene Zutaten angeben',
      );
      this.text('Zutaten mit Kommas trennen', 175, 430, 19, 450, '#6e6e73');
      this.button('Rezept erstellen', 155, 515, 490, 62, () => this.searchRecipes(true));
      this.box(725, 185, 550, 430);
      this.text('Rezept suchen', 755, 244, 28);
      this.text('Du weißt schon, worauf du Lust hast?', 755, 282, 21, 490, '#6e6e73');
      this.inputField('searchText', 755, 315, 490, 'Rezeptnamen eingeben', 'Rezeptnamen eingeben');
      this.text('Rezepte in deiner Sammlung finden', 775, 430, 19, 450, '#6e6e73');
      this.button(
        'Rezept suchen',
        755,
        515,
        490,
        62,
        () => this.searchRecipes(false),
        'Nach Rezept suchen',
      );
      if (this.discoveryMessage) this.text(this.discoveryMessage, 155, 670, 23, 1090, '#b34b00');
      this.button('← Zurück', 35, 737, 190, 62, () => this.go('food'));
    } else if (this.view === 'results') {
      this.text('Deine Rezeptvorschläge', 400, 130, 38);
      this.text(this.resultMessage, 185, 182, 22, 1070, '#1d1d1f');
      if (!this.resultIndices.length) {
        this.box(250, 255, 900, 260);
        this.text('Noch kein passendes Rezept', 290, 330, 32);
        this.text(
          'In deiner Sammlung wurde nichts gefunden. Probiere einen anderen Namen oder andere Zutaten.',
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
        this.text(`${recipe.time} · Zutaten und Mengen prüfen`, 220, y + 100, 21, 650, '#6e6e73');
        this.button('Auswählen →', 950, y + 50, 225, 58, () => this.selectRecipe(index));
      });
      this.button('← Zurück', 35, 737, 190, 62, () => this.go('discover'));
    } else if (this.view === 'ingredients' || this.view === 'missing') {
      const missing = this.view === 'missing';
      this.text(missing ? 'Welche Zutat fehlt dir?' : recipe.name, 370, 140, 36);
      this.box(380, 185, 640, 490);
      this.text(missing ? 'Zutat auswählen' : 'Zutaten', 420, 239, 29);
      if (!missing) this.servingControls(1035, 185);
      recipe.ingredients.forEach((ingredient, i) => {
        if (missing)
          this.button(this.ingredientLabel(ingredient, i), 415, 260 + i * 62, 570, 53, () => {
            this.missing = i;
            this.go('alternatives');
          });
        else this.text(`• ${this.ingredientLabel(ingredient, i)}`, 425, 300 + i * 57, 26);
      });
      this.button('← Zurück', 35, 650, 340, 62, () => this.go(missing ? 'cooking' : 'food'));
      this.button(missing ? 'Weiterkochen →' : 'Kochen starten →', 35, 737, 340, 62, () =>
        this.go('cooking'),
      );
    } else if (this.view === 'alternatives') {
      const alternatives = this.alternatives();
      this.text('Alternative Zutaten', 435, 145, 38);
      this.box(325, 195, 750, 460);
      this.text(
        `Statt: ${this.ingredientLabel(recipe.ingredients[this.missing], this.missing)}`,
        365,
        255,
        27,
      );
      alternatives.forEach((item, i) =>
        this.button(item, 365, 300 + i * 88, 670, 68, () => {
          this.substitutions[this.missing] = item;
          this.go('cooking');
        }),
      );
      this.text('Vorschläge · Verfügbarkeit bitte selbst prüfen', 370, 622, 19);
      this.button('← Zurück', 35, 737, 190, 62, () => this.go('missing'));
    } else {
      this.box(35, 155, 420, 300);
      this.text('Guten Appetit!', 55, 218, 32);
      this.text(recipe.name, 55, 280, 25, 375);
      this.button('Weitere Rezepte →', 55, 355, 380, 65, () => this.go('food'));
    }
    this.finishDraw();
  },
  alternatives() {
    const ingredient = recipes[this.recipeIndex].ingredients[this.missing].name;
    if (/Pasta/.test(ingredient))
      return ['200 g Vollkornnudeln', '200 g glutenfreie Pasta', '200 g Reisnudeln'];
    if (/Tomaten/.test(ingredient))
      return ['400 g passierte Tomaten', '400 g Dosentomaten', '400 g frische Tomaten'];
    if (/Olivenöl/.test(ingredient)) return ['2 EL Rapsöl', '2 EL Sonnenblumenöl', '2 EL Butter'];
    if (/Zwiebel/.test(ingredient))
      return ['2 Schalotten', '2 Frühlingszwiebeln', '½ Stange Lauch'];
    if (/Knoblauch/.test(ingredient))
      return ['½ TL Knoblauchpulver', '1 kleine Schalotte', 'Knoblauch weglassen'];
    if (/Salz/.test(ingredient))
      return ['Kräuter nach Geschmack', 'Paprikapulver', 'Mit vorhandenen Gewürzen abschmecken'];
    return ['200 g Brokkoli', '200 g Champignons', '200 g grüne Bohnen'];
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
  // Gaze input may initialize after the scene's loaded event.
  scene.addEventListener('componentinitialized', (event) => {
    if (['raycaster', 'gaze-cursor'].includes(event.detail.name)) {
      event.target.setAttribute('raycaster', 'objects', '.recipe-control');
    }
  });
  // Restrict all input devices to the new screen. Kitchen objects keep their original code.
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
