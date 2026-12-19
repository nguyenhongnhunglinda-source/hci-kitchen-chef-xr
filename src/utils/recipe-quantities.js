// Recipe quantities are defined for two people; seasoning without an amount stays unchanged.
export function formatIngredient(ingredient, servings, baseServings = 2) {
  if (typeof ingredient === 'string') {
    const match = ingredient.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
    if (!match) return ingredient;
    ingredient = { amount: Number(match[1].replace(',', '.')), name: match[2] };
  }
  if (ingredient.amount == null) return ingredient.name;
  const amount = (ingredient.amount * servings) / baseServings;
  const quantity = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(amount);
  const name = amount > 1 && ingredient.plural ? ingredient.plural : ingredient.name;
  return [quantity, ingredient.unit, name].filter(Boolean).join(' ');
}
