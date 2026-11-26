// Category identity: a fixed-order categorical palette (validated for colour-blind separation;
// see styles.css --cat-*) and an icon picked from the budget's name.

const SLOTS = 8;
export function categoryColor(index) {
  return index < SLOTS ? `var(--cat-${index + 1})` : "var(--cat-other)";
}

const ICONS = [
  [["emergency", "rainy", "safety net"], "shield"],
  [["hajj", "umrah"], "plane"],
  [["wedding", "marriage"], "gift"],
  [["laptop", "computer", "macbook"], "laptop"],
  [["grocer", "supermarket", "market"], "cart"],
  [["eat", "food", "dining", "restaurant", "lunch", "dinner", "meal"], "utensils"],
  [["coffee", "cafe"], "coffee"],
  [["commute", "transport", "taxi", "grab", "uber", "bus", "train", "mrt"], "bus"],
  [["car", "fuel", "gas", "petrol", "parking"], "car"],
  [["bill", "utilit", "electric", "water"], "bolt"],
  [["rent", "home", "house", "housing", "mortgage"], "home"],
  [["health", "medic", "doctor", "pharma", "dental"], "heart"],
  [["gym", "fitness", "sport"], "dumbbell"],
  [["shop", "cloth", "fashion"], "bag"],
  [["entertain", "movie", "fun", "game", "hobby"], "sparkles"],
  [["travel", "trip", "holiday", "flight", "vacation"], "plane"],
  [["subscri", "netflix", "spotify", "stream"], "repeat"],
  [["internet", "wifi", "phone", "mobile"], "wifi"],
  [["educat", "school", "course", "book", "learn"], "book"],
  [["gift", "donat", "charity", "sadaqah", "zakat"], "gift"],
  [["pet", "dog", "cat"], "paw"],
  [["saving", "invest"], "piggy"],
  [["kid", "baby", "child", "family"], "users"],
  [["exception", "misc", "other", "extra"], "spark"],
];

export function categoryIcon(title = "") {
  const t = title.toLowerCase();
  for (const [words, icon] of ICONS) {
    if (words.some((w) => t.includes(w))) return icon;
  }
  return "receipt";
}
