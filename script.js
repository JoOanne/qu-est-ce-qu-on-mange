/**
 * Assistant recettes — catalogue, suggestions, favoris, sélection courses.
 *
 * Données :
 * - localStorage (APP_DATA_KEY) = état courant de l’app, source de vérité sur cet appareil.
 * - Export / import JSON = copie portable (backup, transfert vers un autre navigateur ou machine).
 *   N’enlève pas le besoin de localStorage : l’app lit et écrit toujours la clé unifiée en local.
 */

// --- Constantes -----------------------------------------------------------------

/** @deprecated Migration uniquement — données unifiées sous APP_DATA_KEY */
const STORAGE_KEY = "ma_recette_catalog_v1";
/** @deprecated Migration uniquement */
const VEGETABLES_USER_KEY = "ma_recette_vegetables_user_v1";
/** Clé localStorage : snapshot JSON unique (recettes, légumes, préférences, courses…). */
const APP_DATA_KEY = "qu_est_ce_qu_on_mange_app_data";
const APP_DATA_FORMAT = "qu-est-ce-qu-on-mange-data";
const APP_DATA_VERSION = 1;
/** Ancienne clé — migration automatique vers VEGETABLES_USER_KEY. */
const LEGACY_BASKET_CUSTOM_VEG_KEY = "ma_recette_basket_custom_veg_v1";
const BADGE_RAPIDE_MAX_MIN = 20;
const BADGE_LONG_MIN_MIN = 45;
const BADGE_FACILE_ING_MAX = 6;
const BADGE_FACILE_STEPS_MAX = 5;
const SOLO_ING_MAX = 8;

/**
 * Poids cible du panier (~1 kg). Une légère variation est appliquée à chaque génération
 * (voir pickBasketTargetWeight). Pour un futur mode « léger / gourmand » sans slider,
 * ajuster ces constantes ou brancher pickBasketTargetWeight(mode).
 */
const DEFAULT_TARGET_WEIGHT = 1000;
/** Demi-amplitude aléatoire autour du défaut (±100 g). */
const BASKET_TARGET_WEIGHT_JITTER = 100;

function pickBasketTargetWeight() {
  const v = (Math.random() * 2 - 1) * BASKET_TARGET_WEIGHT_JITTER;
  return Math.round(DEFAULT_TARGET_WEIGHT + v);
}

/** @deprecated Migration uniquement — préférences légumes dans APP_DATA_KEY */
const VEG_PREFS_KEY = "ma_recette_veg_prefs_v1";

/**
 * Catalogue de base : fichier `vegetables.json` (fallback si chargement impossible).
 * Chaque entrée : name, family, months, category, typicalG, heavy, unitKey.
 */
const VEGETABLES_JSON_URL = "vegetables.json";

/** Données chargées depuis vegetables.json (ou fallback). */
let vegetablesBaseCatalog = [];
/** Légumes enregistrés localement (fusionnés avec la base). */
let vegetablesUser = [];

/**
 * Copie de secours alignée sur vegetables.json (hors ligne / fetch impossible).
 * @type {Array<Object>}
 */
const FALLBACK_VEGETABLES_BASE = [
  { name: "Pommes de terre", family: "pomme_terre", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 500, heavy: true, unitKey: "filet" },
  { name: "Oignons jaunes", family: "oignon", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 200, heavy: false, unitKey: "filet" },
  { name: "Échalotes", family: "oignon", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 150, heavy: false, unitKey: "filet" },
  { name: "Tomates", family: "tomate", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 280, heavy: false, unitKey: "grappe" },
  { name: "Courgettes", family: "courgette", months: [5, 6, 7, 8, 9, 10], category: "base", typicalG: 320, heavy: false, unitKey: "pi" },
  { name: "Poivrons", family: "poivron", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 280, heavy: false, unitKey: "pi" },
  { name: "Aubergines", family: "aubergine", months: [6, 7, 8, 9, 10], category: "base", typicalG: 320, heavy: false, unitKey: "pi" },
  { name: "Endives", family: "endive", months: [1, 2, 3, 10, 11, 12], category: "base", typicalG: 300, heavy: false, unitKey: "deux_tetes" },
  { name: "Céleri branche", family: "celeri", months: [1, 2, 3, 4, 5, 9, 10, 11, 12], category: "base", typicalG: 400, heavy: false, unitKey: "pi" },
  { name: "Potimarron", family: "courge", months: [9, 10, 11, 12, 1], category: "base", typicalG: 600, heavy: true, unitKey: "demi" },
  { name: "Patate douce", family: "patate_douce", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "base", typicalG: 380, heavy: false, unitKey: "pi" },
  { name: "Laitue ou batavia", family: "salade", months: [4, 5, 6, 7, 8, 9, 10], category: "leaf", typicalG: 250, heavy: false, unitKey: "tete" },
  { name: "Roquette", family: "salade", months: [4, 5, 6, 7, 8, 9, 10], category: "leaf", typicalG: 100, heavy: false, unitKey: "sachet" },
  { name: "Mâche", family: "salade", months: [1, 2, 3, 4, 10, 11, 12], category: "leaf", typicalG: 120, heavy: false, unitKey: "sachet" },
  { name: "Épinards frais", family: "epinard", months: [3, 4, 5, 9, 10, 11], category: "leaf", typicalG: 200, heavy: false, unitKey: "sachet" },
  { name: "Blettes / bettes", family: "bette", months: [5, 6, 7, 8, 9, 10], category: "leaf", typicalG: 350, heavy: false, unitKey: "botte" },
  { name: "Chou kale", family: "chou", months: [1, 2, 3, 10, 11, 12], category: "leaf", typicalG: 200, heavy: false, unitKey: "botte" },
  { name: "Brocoli", family: "chou", months: [1, 2, 3, 4, 9, 10, 11, 12], category: "crucifer", typicalG: 350, heavy: false, unitKey: "pi" },
  { name: "Chou-fleur", family: "chou", months: [1, 2, 3, 4, 9, 10, 11, 12], category: "crucifer", typicalG: 450, heavy: false, unitKey: "pi" },
  { name: "Chou blanc / vert", family: "chou", months: [1, 2, 3, 4, 5, 9, 10, 11, 12], category: "crucifer", typicalG: 500, heavy: true, unitKey: "demi_tete" },
  { name: "Chou rouge", family: "chou", months: [1, 2, 3, 9, 10, 11, 12], category: "crucifer", typicalG: 400, heavy: false, unitKey: "demi_tete" },
  { name: "Choux de Bruxelles", family: "chou", months: [1, 2, 10, 11, 12], category: "crucifer", typicalG: 350, heavy: false, unitKey: "barq" },
  { name: "Carottes", family: "carotte", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "root", typicalG: 250, heavy: false, unitKey: "botte" },
  { name: "Navets", family: "navet", months: [1, 2, 3, 4, 10, 11, 12], category: "root", typicalG: 300, heavy: false, unitKey: "botte" },
  { name: "Radis", family: "radis", months: [4, 5, 6, 7, 8, 9], category: "root", typicalG: 150, heavy: false, unitKey: "botte" },
  { name: "Betterave cuite", family: "betterave", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "root", typicalG: 250, heavy: false, unitKey: "sous_vide" },
  { name: "Céleri-rave", family: "celeri", months: [1, 2, 3, 9, 10, 11, 12], category: "root", typicalG: 400, heavy: false, unitKey: "pi" },
  { name: "Poireaux", family: "poireau", months: [1, 2, 3, 4, 10, 11, 12], category: "root", typicalG: 300, heavy: false, unitKey: "botte" },
  { name: "Asperges", family: "asperge", months: [4, 5, 6], category: "discovery", typicalG: 280, heavy: false, unitKey: "botte" },
  { name: "Artichauts", family: "artichaut", months: [5, 6, 7, 8, 9], category: "discovery", typicalG: 350, heavy: false, unitKey: "deux_pi" },
  { name: "Petits pois frais", family: "pois", months: [5, 6, 7], category: "discovery", typicalG: 250, heavy: false, unitKey: "barq" },
  { name: "Haricots verts", family: "haricot", months: [6, 7, 8, 9], category: "discovery", typicalG: 280, heavy: false, unitKey: "barq" },
  { name: "Fenouil", family: "fenouil", months: [1, 2, 3, 4, 10, 11, 12], category: "discovery", typicalG: 300, heavy: false, unitKey: "pi" },
  { name: "Courge butternut", family: "courge", months: [9, 10, 11, 12, 1], category: "discovery", typicalG: 700, heavy: true, unitKey: "demi" },
  { name: "Champignons de Paris", family: "champignon", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], category: "discovery", typicalG: 200, heavy: false, unitKey: "barq" },
  { name: "Concombre", family: "concombre", months: [5, 6, 7, 8, 9], category: "base", typicalG: 350, heavy: false, unitKey: "pi" },
  { name: "Légumes racines mélangés", family: "racines_melanges", months: [1, 2, 3, 11, 12], category: "root", typicalG: 400, heavy: false, unitKey: "sachet" },
];

const BASKET_CATEGORY_LABEL = {
  base: "polyvalent",
  leaf: "feuille",
  crucifer: "crucifère",
  root: "racine",
  discovery: "saison / découverte",
};

/** Dossier des icônes locales (chemins relatifs à la racine du site). */
const BASKET_VEG_ICON_BASE = "assets/veg-icons";

/**
 * Nom exact du légume (comme dans le catalogue) → nom de fichier (prioritaire sur le nom auto).
 * Ex. "Brocoli": "brocoli.webp" si le fichier ne suit pas le schéma {slug}.png.
 */
const VEGETABLE_ICON_FILE_BY_NAME = {
  // "Brocoli": "brocoli.webp",
};

/**
 * Si true : cherche aussi assets/veg-icons/{slug}.png sans entrée ci-dessus
 * (slug = nom en minuscules, accents retirés, espaces → tirets).
 * Ex. "Pommes de terre" → pommes-de-terre.png
 */
const BASKET_VEG_ICON_USE_AUTO_SLUG = true;

/**
 * Libellé quantité pour une vignette panier : unité d’achat seule si connue, sinon poids seul.
 */
function formatBasketHumanLine(item) {
  const g = item.grams;
  const k = item.unitKey || "net";
  switch (k) {
    case "botte":
      return "1 botte";
    case "tete":
      return "1 tête";
    case "demi_tete":
      return "½ tête";
    case "sachet":
      return "1 sachet";
    case "barq":
      return "1 barquette";
    case "pi":
      return "1 pièce";
    case "deux_pi":
      return "2 pièces";
    case "filet":
      return "1 filet";
    case "grappe":
      return "1 grappe";
    case "demi":
      return "1 demi";
    case "deux_tetes":
      return "2 têtes";
    case "sous_vide":
      return "1 barquette sous vide";
    case "net":
    default:
      return "environ " + g + " g";
  }
}

/** Photo recette : redimensionnement max (côté client), taille max stockée (localStorage) */
const RECIPE_IMAGE_MAX_DIMENSION = 800;
const RECIPE_IMAGE_MAX_DATA_URL_CHARS = 420000;

/** Photo légume personnalisé (panier) : plus petit pour limiter le quota localStorage */
const VEG_CUSTOM_IMAGE_MAX_DIMENSION = 384;
const VEG_CUSTOM_IMAGE_MAX_DATA_URL_CHARS = 200000;

/**
 * Unités d’achat (clés internes inchangées) → libellés pour le formulaire.
 */
const BASKET_UNIT_KEY_OPTIONS = [
  { key: "pi", label: "1 pièce" },
  { key: "botte", label: "1 botte" },
  { key: "sachet", label: "1 sachet" },
  { key: "filet", label: "1 filet" },
  { key: "barq", label: "1 barquette" },
  { key: "grappe", label: "1 grappe" },
  { key: "tete", label: "1 tête" },
  { key: "demi_tete", label: "½ tête" },
  { key: "demi", label: "1 demi" },
  { key: "deux_pi", label: "2 pièces" },
  { key: "deux_tetes", label: "2 têtes" },
  { key: "sous_vide", label: "1 barquette sous vide" },
  { key: "net", label: "Poids net (g)" },
];

const VALID_BASKET_UNIT_KEYS = new Set(
  BASKET_UNIT_KEY_OPTIONS.map(function (o) {
    return o.key;
  })
);

// --- État -----------------------------------------------------------------------

let recipes = [];
let nextId = 1;
let lastShoppingListText = "";
let openDetailRecipeId = null;
let searchQuery = "";
let shoppingSelectionIds = new Set();

/** Dernières lignes panier (objets) pour liste de courses */
let lastBasketItems = [];

/** Image légume personnalisé en cours d’édition (formulaire panier), avant enregistrement */
let pendingCustomVegImageDataUrl = null;

/** Dernier panier valide (remplacement ligne à ligne) */
let lastBasketSnapshot = null;

/** Lignes ajoutées depuis le panier légumes, fusionnées avec la liste « recettes » */
let shoppingManualItems = [];

/**
 * Métadonnées persistées (ex. dernière mise à jour locale, dernier export) — incluses dans APP_DATA_KEY.
 * lastExportAt / lastExportFingerprint : suivi du dernier fichier exporté sur cet appareil.
 */
let appSettings = {};

/** Indicatif UI : données alignées avec le dernier persist (localStorage). */
let isSynced = true;

/** Temporisation avant d’afficher « enregistré » après persistAppData. */
let saveSyncTimerId = null;

/** Un seul flush persist planifié par frame (après paint du statut « modifications »). */
let saveStateFlushScheduled = false;

// --- DOM ------------------------------------------------------------------------

let ingredientsContainer;
let recipesListEl;
let recipesEmptyEl;
let recipesNoResultsEl;
let shoppingResultEl;
let shoppingPlaceholderEl;
let ideaFeedbackEl;
let recipeSearchInput;
let btnCopy;
let tabRecipes;
let tabShop;
let panelRecipes;
let panelShop;
let recipeDetailDialog;
let recipeDetailBody;
let shoppingBarEl;
let shoppingCountLabelEl;
let recipeFormDialog;
let tabBasket;
let panelBasket;
let basketOutputEl;
let basketMonthHintEl;
let basketRecipesHintEl;
let basketEmptyPlaceholderEl;

/** null = nouvelle recette, sinon id en cours d’édition */
let editingRecipeId = null;

/** Nouvelle image (data URL compressée) en attente d’enregistrement */
let recipeFormImagePending = null;

/** En édition : l’utilisateur a retiré la photo existante */
let recipeFormImageRemoved = false;

/** Durée d’affichage des toasts (ms) */
const TOAST_DURATION_MS = 2800;

/** Verrouillage du scroll de la page quand une modale native est ouverte */
let bodyScrollLockDepth = 0;

function lockPageScroll() {
  if (bodyScrollLockDepth === 0) {
    document.documentElement.classList.add("modal-scroll-lock");
    document.body.classList.add("modal-scroll-lock");
  }
  bodyScrollLockDepth++;
}

function unlockPageScroll() {
  bodyScrollLockDepth = Math.max(0, bodyScrollLockDepth - 1);
  if (bodyScrollLockDepth === 0) {
    document.documentElement.classList.remove("modal-scroll-lock");
    document.body.classList.remove("modal-scroll-lock");
  }
}

function isValidIngredient(ing) {
  return (
    ing &&
    typeof ing.name === "string" &&
    typeof ing.quantity === "number" &&
    !Number.isNaN(ing.quantity) &&
    typeof ing.unit === "string"
  );
}

// =============================================================================
// Normalisation ingrédients (matching tolérant)
// =============================================================================

function stripAccents(s) {
  try {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch (e) {
    return s;
  }
}

/**
 * Clé comparable pour deux noms d’ingrédients « proches ».
 * Pas du NLP : minuscules, accents, léger pluriel.
 */
function normalizeIngredientKey(name) {
  let s = stripAccents(String(name).trim().toLowerCase());
  s = s.replace(/\s+/g, " ");
  if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) {
    s = s.slice(0, -1);
  }
  if (s.length > 3 && s.endsWith("x")) {
    s = s.slice(0, -1);
  }
  return s;
}

// =============================================================================
// Modèle recette + badges
// =============================================================================

function countInstructionSteps(r) {
  if (!r.instructions || !String(r.instructions).trim()) return 0;
  return String(r.instructions)
    .split(/\n+/)
    .map(function (s) {
      return s.trim();
    })
    .filter(Boolean).length;
}

function computeRecipeBadges(r) {
  const badges = [];
  const nIng = r.ingredients.length;
  const steps = countInstructionSteps(r);
  const prep = r.prepTimeMinutes;

  if (prep != null && prep <= BADGE_RAPIDE_MAX_MIN) {
    badges.push({ key: "rapid", label: "Rapide", className: "recipe-badge recipe-badge--rapid" });
  } else if (prep != null && prep >= BADGE_LONG_MIN_MIN) {
    badges.push({ key: "long", label: "Plus long", className: "recipe-badge recipe-badge--long" });
  }

  if (nIng <= BADGE_FACILE_ING_MAX && steps > 0 && steps <= BADGE_FACILE_STEPS_MAX) {
    badges.push({ key: "easy", label: "Facile", className: "recipe-badge recipe-badge--easy" });
  }

  const solo =
    r.portions === 1 ||
    (r.portions == null && nIng <= SOLO_ING_MAX);
  if (solo) {
    badges.push({ key: "solo", label: "Pratique solo", className: "recipe-badge recipe-badge--solo" });
  }

  return badges;
}

function normalizeRecipe(raw) {
  if (!raw || typeof raw.id !== "number" || typeof raw.name !== "string") return null;
  if (!Array.isArray(raw.ingredients)) return null;
  if (!raw.ingredients.every(isValidIngredient)) return null;

  const instructions = typeof raw.instructions === "string" ? raw.instructions : "";
  const notes = typeof raw.notes === "string" ? raw.notes : "";
  const category =
    typeof raw.category === "string" ? raw.category.trim() : "";

  let portions = null;
  if (typeof raw.portions === "number" && !Number.isNaN(raw.portions) && raw.portions > 0) {
    portions = Math.floor(raw.portions);
  }

  let prepTimeMinutes = null;
  if (
    typeof raw.prepTimeMinutes === "number" &&
    !Number.isNaN(raw.prepTimeMinutes) &&
    raw.prepTimeMinutes >= 0
  ) {
    prepTimeMinutes = Math.floor(raw.prepTimeMinutes);
  }

  const favorite = typeof raw.favorite === "boolean" ? raw.favorite : false;

  let imageDataUrl = null;
  if (typeof raw.imageDataUrl === "string" && raw.imageDataUrl.indexOf("data:image/") === 0) {
    if (raw.imageDataUrl.length <= RECIPE_IMAGE_MAX_DATA_URL_CHARS) {
      imageDataUrl = raw.imageDataUrl;
    }
  }

  return {
    id: raw.id,
    name: raw.name,
    ingredients: raw.ingredients,
    instructions: instructions,
    portions: portions,
    prepTimeMinutes: prepTimeMinutes,
    category: category,
    notes: notes,
    favorite: favorite,
    imageDataUrl: imageDataUrl,
  };
}

// =============================================================================
// Persistance — modèle unique (APP_DATA_KEY)
//
// localStorage = état courant de l’app (source de vérité sur cet appareil).
// Export / import JSON = copie portable pour sauvegarde hors navigateur ou transfert.
// =============================================================================

/**
 * Valide et normalise un objet stocké (ancien format recettes ou bloc recipes dans l’app unifiée).
 * @returns {{ recipes: object[], nextId: number, shoppingSelection: number[] } | null}
 */
function parseStateFromObject(data) {
  if (!data) return null;
  const payload = Array.isArray(data) ? { recipes: data, nextId: 1 } : data;
  if (!payload || !Array.isArray(payload.recipes)) return null;
  const list = payload.recipes.map(normalizeRecipe).filter(Boolean);
  const storedNext =
    typeof payload.nextId === "number" && payload.nextId >= 1 ? payload.nextId : 1;
  const maxId = list.reduce(function (max, recipe) {
    return Math.max(max, recipe.id);
  }, 0);
  const next = Math.max(storedNext, maxId + 1);
  let shoppingSel = [];
  if (Array.isArray(payload.shoppingSelection)) {
    const idSet = new Set(
      list.map(function (r) {
        return r.id;
      })
    );
    shoppingSel = payload.shoppingSelection.filter(function (id) {
      return typeof id === "number" && idSet.has(id);
    });
  }

  return {
    recipes: list,
    nextId: next,
    shoppingSelection: shoppingSel,
  };
}

function loadStateFromLegacyStorageKey() {
  const empty = {
    recipes: [],
    nextId: 1,
    shoppingSelection: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const data = JSON.parse(raw);
    const parsed = parseStateFromObject(data);
    return parsed || empty;
  } catch (err) {
    return empty;
  }
}

function normalizeShoppingManualItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name.length) return null;
  const quantity = typeof raw.quantity === "number" && raw.quantity >= 0 ? raw.quantity : 0;
  const unit = typeof raw.unit === "string" ? raw.unit : "";
  return { name: name, quantity: quantity, unit: unit };
}

/**
 * Valide un export JSON complet.
 * @returns {object | null} objet prêt pour applyAppDataToGlobals
 */
function parseAppDataFromObject(data) {
  if (!data || typeof data !== "object") return null;
  if (data.format !== APP_DATA_FORMAT) return null;
  if (data.version !== APP_DATA_VERSION) return null;
  const state = parseStateFromObject({
    recipes: data.recipes,
    nextId: data.nextId,
    shoppingSelection: data.shoppingSelection,
  });
  if (!state) return null;
  let veg = [];
  if (Array.isArray(data.vegetablesUser)) {
    veg = data.vegetablesUser
      .map(function (x) {
        return normalizeUserVegetableEntryFromStorage(x);
      })
      .filter(Boolean);
  }
  let prefs = {};
  if (data.vegetablePreferences && typeof data.vegetablePreferences === "object") {
    prefs = data.vegetablePreferences;
  }
  let shopManual = [];
  if (Array.isArray(data.shoppingManualItems)) {
    shopManual = data.shoppingManualItems
      .map(normalizeShoppingManualItem)
      .filter(Boolean);
  }
  const settings =
    data.settings && typeof data.settings === "object" ? data.settings : {};
  return {
    recipes: state.recipes,
    nextId: state.nextId,
    shoppingSelection: state.shoppingSelection,
    vegetablesUser: veg,
    vegetablePreferences: prefs,
    shoppingManualItems: shopManual,
    settings: settings,
  };
}

function applyAppDataToGlobals(app) {
  recipes = app.recipes;
  nextId = app.nextId;
  shoppingSelectionIds = new Set(app.shoppingSelection);
  vegetablesUser = app.vegetablesUser ? app.vegetablesUser.slice() : [];
  vegPrefsCache = Object.assign({}, app.vegetablePreferences || {});
  shoppingManualItems = Array.isArray(app.shoppingManualItems)
    ? app.shoppingManualItems.map(function (x) {
        return Object.assign({}, x);
      })
    : [];
  appSettings =
    app.settings && typeof app.settings === "object"
      ? Object.assign({}, app.settings)
      : {};
}

function removeLegacyStorageKeys() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(VEGETABLES_USER_KEY);
    localStorage.removeItem(VEG_PREFS_KEY);
    localStorage.removeItem(LEGACY_BASKET_CUSTOM_VEG_KEY);
  } catch (e) {
    /* ignore */
  }
}

/** Clés settings exclues de l’empreinte export (méta local / suivi d’export uniquement). */
function cloneSettingsForExportFingerprint() {
  const s = Object.assign({}, appSettings);
  delete s.lastLocalSaveAt;
  delete s.lastExportAt;
  delete s.lastExportFingerprint;
  delete s.lastExportedAt;
  return s;
}

/**
 * Sérialisation JSON déterministe (clés d’objets triées), pour comparer deux états exportables.
 */
function jsonStableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(jsonStableStringify).join(",") + "]";
  }
  const keys = Object.keys(value).sort();
  return (
    "{" +
    keys
      .map(function (k) {
        return JSON.stringify(k) + ":" + jsonStableStringify(value[k]);
      })
      .join(",") +
    "}"
  );
}

function fnv1aHex(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function buildExportSnapshotForFingerprint() {
  const selection = Array.from(shoppingSelectionIds);
  selection.sort(function (a, b) {
    return String(a).localeCompare(String(b), "fr", { numeric: true });
  });
  return {
    recipes: recipes,
    nextId: nextId,
    shoppingSelection: selection,
    vegetablesUser: vegetablesUser,
    vegetablePreferences: vegPrefsCache || {},
    shoppingManualItems: shoppingManualItems,
    manualPantry: [],
    settings: cloneSettingsForExportFingerprint(),
  };
}

/** Empreinte de l’état courant comparable au dernier export (hors méta localStorage / export). */
function computeExportFingerprint() {
  return fnv1aHex(jsonStableStringify(buildExportSnapshotForFingerprint()));
}

function isExportSnapshotUpToDate() {
  const prev = appSettings.lastExportFingerprint;
  if (prev == null || prev === "") return false;
  return computeExportFingerprint() === prev;
}

/** Date/heure discrète sous les blocs « Sur cet appareil » / « Export » (sans préfixe). */
function formatPanelDateLine(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    const now = new Date();
    const opts = {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    };
    if (d.getFullYear() !== now.getFullYear()) opts.year = "numeric";
    return new Intl.DateTimeFormat("fr-FR", opts).format(d);
  } catch (e) {
    return "—";
  }
}

function formatLastExportLine(iso) {
  if (!iso) return "Aucun export encore";
  return formatPanelDateLine(iso);
}

function updateExportUi() {
  const statusEl = document.getElementById("export-status");
  const metaEl = document.getElementById("export-meta");
  if (!statusEl || !metaEl) return;
  const upToDate = isExportSnapshotUpToDate();
  statusEl.classList.toggle("data-status--synced", upToDate);
  statusEl.classList.toggle("data-status--pending", !upToDate);
  statusEl.textContent = upToDate ? "✔ export à jour" : "• modifications non exportées";
  metaEl.textContent = formatLastExportLine(appSettings.lastExportAt);
}

function markSaveDirty() {
  window.clearTimeout(saveSyncTimerId);
  isSynced = false;
  updateSaveIndicator();
  updateExportUi();
}

function updateSaveIndicator() {
  const el = document.getElementById("save-status");
  if (!el) return;
  el.classList.toggle("data-status--synced", isSynced);
  el.classList.toggle("data-status--pending", !isSynced);
  el.textContent = isSynced ? "✔ à jour" : "• modifications en cours";
}

function updateSaveMeta() {
  const el = document.getElementById("save-meta");
  if (!el) return;
  const saved = appSettings && appSettings.lastLocalSaveAt;
  if (!saved) {
    el.textContent = "—";
    return;
  }
  el.textContent = formatPanelDateLine(saved);
}

function updateSavePanelUi() {
  updateSaveMeta();
  updateSaveIndicator();
  updateExportUi();
}

/**
 * Écrit tout l’état applicatif dans localStorage (APP_DATA_KEY).
 * C’est la source de vérité : rien d’autre n’est « la » base hors de ce navigateur.
 */
function persistAppData() {
  try {
    appSettings = Object.assign({}, appSettings, {
      lastLocalSaveAt: new Date().toISOString(),
    });
    const blob = {
      format: APP_DATA_FORMAT,
      version: APP_DATA_VERSION,
      recipes: recipes,
      nextId: nextId,
      shoppingSelection: Array.from(shoppingSelectionIds),
      vegetablesUser: vegetablesUser,
      vegetablePreferences: vegPrefsCache || {},
      shoppingManualItems: shoppingManualItems,
      manualPantry: [],
      settings: appSettings,
    };
    localStorage.setItem(APP_DATA_KEY, JSON.stringify(blob));
    updateSaveMeta();
    updateExportUi();
    window.clearTimeout(saveSyncTimerId);
    saveSyncTimerId = window.setTimeout(function () {
      isSynced = true;
      updateSaveIndicator();
    }, 260);
  } catch (err) {
    showToast("Impossible d’enregistrer.");
  }
}

function migrateLegacyDataIfNeeded() {
  try {
    const unified = localStorage.getItem(APP_DATA_KEY);
    if (unified) {
      const data = JSON.parse(unified);
      const parsed = parseAppDataFromObject(data);
      if (parsed) {
        applyAppDataToGlobals(parsed);
        removeLegacyStorageKeys();
        return;
      }
    }
  } catch (e) {
    /* fichier corrompu : tenter fusion legacy */
  }

  migrateLegacyVegetableStorage();
  const state = loadStateFromLegacyStorageKey();
  let veg = [];
  try {
    const raw = localStorage.getItem(VEGETABLES_USER_KEY);
    if (raw) {
      const a = JSON.parse(raw);
      if (Array.isArray(a)) {
        veg = a.map(normalizeUserVegetableEntryFromStorage).filter(Boolean);
      }
    }
  } catch (e) {
    /* ignore */
  }
  let prefs = {};
  try {
    const pr = localStorage.getItem(VEG_PREFS_KEY);
    prefs = pr ? JSON.parse(pr) : {};
    if (typeof prefs !== "object" || prefs === null) prefs = {};
  } catch (e) {
    prefs = {};
  }
  applyAppDataToGlobals({
    recipes: state.recipes,
    nextId: state.nextId,
    shoppingSelection: state.shoppingSelection,
    vegetablesUser: veg,
    vegetablePreferences: prefs,
    shoppingManualItems: [],
    settings: {},
  });
  persistAppData();
  removeLegacyStorageKeys();
}

/**
 * Produit un fichier JSON téléchargeable : copie exportable des données (backup / autre appareil).
 * Met à jour lastExportAt / lastExportFingerprint puis persistAppData (localStorage).
 */
function exportAppDataFile() {
  const now = new Date().toISOString();
  const fp = computeExportFingerprint();
  appSettings = Object.assign({}, appSettings);
  delete appSettings.lastExportedAt;
  appSettings.lastExportAt = now;
  appSettings.lastExportFingerprint = fp;
  persistAppData();
  const payload = {
    format: APP_DATA_FORMAT,
    version: APP_DATA_VERSION,
    exportedAt: now,
    recipes: recipes,
    nextId: nextId,
    shoppingSelection: Array.from(shoppingSelectionIds),
    vegetablesUser: vegetablesUser,
    vegetablePreferences: vegPrefsCache || {},
    shoppingManualItems: shoppingManualItems,
    manualPantry: [],
    settings: Object.assign({}, appSettings),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "qu-est-ce-qu-on-mange-data.json";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Fichier exporté.");
}

/**
 * Remplace l’état en mémoire + localStorage par le contenu d’un fichier importé
 * (même format que l’export). À utiliser pour restaurer ou fusionner depuis une copie.
 */
function importAppDataFromJsonText(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    showToast("Fichier JSON invalide ou illisible.");
    return;
  }
  const parsed = parseAppDataFromObject(data);
  if (!parsed) {
    showToast("Format attendu : fichier « qu-est-ce-qu-on-mange-data » (version 1).");
    return;
  }
  if (
    !window.confirm(
      "Remplacer toutes les données locales sur cet appareil (recettes, légumes, préférences, courses) par le contenu de ce fichier ?"
    )
  ) {
    return;
  }
  applyAppDataToGlobals(parsed);
  delete appSettings.lastExportedAt;
  const importedAt =
    typeof data.exportedAt === "string"
      ? data.exportedAt
      : appSettings.lastExportAt || null;
  appSettings.lastExportFingerprint = computeExportFingerprint();
  appSettings.lastExportAt = importedAt;
  persistAppData();
  removeLegacyStorageKeys();
  renderCatalog();
  renderShoppingBar();
  refreshShoppingDisplay();
  refreshOpenDetailIfNeeded();
  syncShopPanelUi();
  renderVegetableUserList();
  populateBasketFamilySelect();
  closeRecipeFormDialog();
  closeRecipeDetailDialog();
  showToast("Données importées.");
}

/**
 * À appeler après chaque modification métier : enregistrement automatique
 * vers localStorage via persistAppData (différé d’un frame pour l’UI).
 */
function saveState() {
  markSaveDirty();
  if (saveStateFlushScheduled) return;
  saveStateFlushScheduled = true;
  window.requestAnimationFrame(function () {
    saveStateFlushScheduled = false;
    persistAppData();
  });
}

function handleAppDataImportFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    importAppDataFromJsonText(String(reader.result || ""));
    const input = document.getElementById("app-data-import-file");
    if (input) input.value = "";
  };
  reader.onerror = function () {
    showToast("Impossible de lire le fichier.");
    const input = document.getElementById("app-data-import-file");
    if (input) input.value = "";
  };
  reader.readAsText(file, "UTF-8");
}

// =============================================================================
// Texte
// =============================================================================

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function escapeHtml(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

function formatQty(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1000) / 1000);
}

function formatPrepMinutes(min) {
  if (min == null || min < 0) return "";
  if (min < 60) return min + " min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? h + " h " + m + " min" : h + " h";
}

// =============================================================================
// Sélection courses
// =============================================================================

function isInShoppingSelection(id) {
  return shoppingSelectionIds.has(id);
}

function toggleShoppingRecipe(id) {
  const wasIn = shoppingSelectionIds.has(id);
  if (wasIn) {
    shoppingSelectionIds.delete(id);
  } else {
    shoppingSelectionIds.add(id);
  }
  saveState();
  renderCatalog();
  renderShoppingBar();
  refreshOpenDetailIfNeeded();
  showToast(
    wasIn ? "Recette retirée de la sélection" : "+1 recette ajoutée aux courses"
  );
}

function clearShoppingSelection() {
  shoppingSelectionIds.clear();
  saveState();
  renderCatalog();
  renderShoppingBar();
  refreshOpenDetailIfNeeded();
}

/** Notification discrète, non bloquante */
function showToast(message) {
  const region = document.getElementById("toast-region");
  if (!region) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = message;
  region.appendChild(el);
  requestAnimationFrame(function () {
    el.classList.add("toast--visible");
  });
  window.setTimeout(function () {
    el.classList.remove("toast--visible");
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 320);
  }, TOAST_DURATION_MS);
}

function renderShoppingBar() {
  const n = shoppingSelectionIds.size;
  if (shoppingCountLabelEl) {
    shoppingCountLabelEl.textContent =
      n === 0
        ? "Aucune recette sélectionnée"
        : n === 1
        ? "1 recette sélectionnée"
        : n + " recettes sélectionnées";
  }
  if (shoppingBarEl) {
    shoppingBarEl.hidden = recipes.length === 0;
  }
}

function refreshShoppingDisplay() {
  const selected = [];
  shoppingSelectionIds.forEach(function (id) {
    const recipe = recipes.find(function (r) {
      return r.id === id;
    });
    if (recipe) selected.push(recipe);
  });

  const fromRecipes = selected.length ? mergeShoppingIngredients(selected) : [];
  const combined = mergeTwoShoppingLists(fromRecipes, shoppingManualItems);

  if (combined.length === 0) {
    shoppingPlaceholderEl.textContent =
      "Ajoute au moins une recette avec « Ajouter aux courses » sur une carte ou dans le détail.";
    shoppingPlaceholderEl.classList.remove("ok");
    shoppingResultEl.hidden = true;
    btnCopy.disabled = true;
    lastShoppingListText = "";
    syncShopPanelUi();
    return;
  }

  let intro = "";
  if (selected.length > 0 && shoppingManualItems.length > 0) {
    intro =
      "<p><strong>" +
      selected.length +
      " recette(s)</strong> + <strong>panier légumes</strong> :</p>";
  } else if (selected.length > 0) {
    intro =
      "<p><strong>" +
      selected.length +
      " recette(s)</strong> — ingrédients fusionnés :</p>";
  } else {
    intro = "<p><strong>Panier légumes</strong> ajouté à la liste :</p>";
  }
  showShoppingResult(intro, combined);
}

function generateListFromSelection() {
  const selected = [];
  shoppingSelectionIds.forEach(function (id) {
    const recipe = recipes.find(function (r) {
      return r.id === id;
    });
    if (recipe) selected.push(recipe);
  });

  if (selected.length === 0 && shoppingManualItems.length === 0) {
    shoppingPlaceholderEl.textContent =
      "Ajoute au moins une recette avec « Ajouter aux courses » sur une carte ou dans le détail.";
    shoppingPlaceholderEl.classList.remove("ok");
    shoppingResultEl.hidden = true;
    btnCopy.disabled = true;
    lastShoppingListText = "";
    syncShopPanelUi();
    return;
  }

  refreshShoppingDisplay();
  setTab("shop");
}

// =============================================================================
// Recherche catalogue
// =============================================================================

function getFilteredRecipes() {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return recipes.slice();
  return recipes.filter(function (r) {
    if (r.name.toLowerCase().includes(q)) return true;
    if (r.category && r.category.toLowerCase().includes(q)) return true;
    return false;
  });
}

// =============================================================================
// Favoris
// =============================================================================

function toggleFavorite(id) {
  const r = recipes.find(function (x) {
    return x.id === id;
  });
  if (!r) return;
  r.favorite = !r.favorite;
  saveState();
}

function getFavoriteRecipes() {
  return recipes.filter(function (r) {
    return r.favorite;
  });
}

// =============================================================================
// Suggestions aléatoires
// =============================================================================

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function setIdeaFeedback(msg, isError) {
  ideaFeedbackEl.textContent = msg || "";
  ideaFeedbackEl.classList.toggle("idea-feedback--error", Boolean(isError));
}

function openRandomRecipeFrom(list, options) {
  options = options || {};
  const r = pickRandom(list);
  if (!r) {
    setIdeaFeedback(options.emptyMessage || "Aucune recette disponible.", true);
    return;
  }
  setIdeaFeedback("");
  if (options.surprise) {
    recipeDetailDialog.classList.add("recipe-dialog--surprise");
  } else {
    recipeDetailDialog.classList.remove("recipe-dialog--surprise");
  }
  openRecipeDetailDialog(r.id);
}

// =============================================================================
// Formulaire
// =============================================================================

/**
 * Redimensionne et compresse une image locale en JPEG (data URL).
 * @param {File} file
 * @param {function(string|null)} done data URL ou null si échec
 * @param {{ maxDim?: number, maxChars?: number }|undefined} options
 */
function compressImageFile(file, done, options) {
  options = options || {};
  const maxDim = options.maxDim != null ? options.maxDim : RECIPE_IMAGE_MAX_DIMENSION;
  const maxChars = options.maxChars != null ? options.maxChars : RECIPE_IMAGE_MAX_DATA_URL_CHARS;
  if (!file || !file.type || file.type.indexOf("image/") !== 0) {
    done(null);
    return;
  }
  const reader = new FileReader();
  reader.onload = function () {
    const img = new Image();
    img.onload = function () {
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        done(null);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let quality = 0.88;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length > maxChars && quality > 0.45) {
        quality -= 0.07;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      if (dataUrl.length > maxChars) {
        done(null);
        return;
      }
      done(dataUrl);
    };
    img.onerror = function () {
      done(null);
    };
    img.src = reader.result;
  };
  reader.onerror = function () {
    done(null);
  };
  reader.readAsDataURL(file);
}

function getRecipePhotoPreviewEls() {
  return {
    wrap: document.getElementById("recipe-photo-preview-wrap"),
    img: document.getElementById("recipe-photo-preview"),
    input: document.getElementById("recipe-photo-input"),
  };
}

function showRecipePhotoPreview(dataUrl) {
  const els = getRecipePhotoPreviewEls();
  if (!els.wrap || !els.img) return;
  els.img.src = dataUrl;
  els.img.alt = "";
  els.wrap.hidden = false;
}

function hideRecipePhotoPreview() {
  const els = getRecipePhotoPreviewEls();
  if (!els.wrap || !els.img) return;
  els.img.removeAttribute("src");
  els.wrap.hidden = true;
}

function addIngredientRow(name = "", quantity = "", unit = "") {
  const row = document.createElement("div");
  row.className = "ingredient-row";
  row.innerHTML = `
    <div>
      <label>Ingrédient</label>
      <input type="text" class="ing-name" placeholder="Ex. Farine" value="${escapeAttr(name)}" />
    </div>
    <div>
      <label>Quantité</label>
      <input type="number" class="ing-qty" min="0" step="any" placeholder="0" value="${escapeAttr(quantity)}" />
    </div>
    <div>
      <label>Unité</label>
      <input type="text" class="ing-unit" placeholder="g, ml…" value="${escapeAttr(unit)}" />
    </div>
    <button type="button" class="btn btn-icon remove-ing" title="Retirer">×</button>
  `;
  row.querySelector(".remove-ing").addEventListener("click", function () {
    if (ingredientsContainer.querySelectorAll(".ingredient-row").length > 1) {
      row.remove();
    }
  });
  ingredientsContainer.appendChild(row);
}

function readIngredientsFromForm() {
  const rows = ingredientsContainer.querySelectorAll(".ingredient-row");
  const list = [];
  rows.forEach(function (row) {
    const name = row.querySelector(".ing-name").value.trim();
    const qtyRaw = row.querySelector(".ing-qty").value;
    const unit = row.querySelector(".ing-unit").value.trim();
    if (!name) return;
    const quantity = qtyRaw === "" ? 0 : Number(qtyRaw);
    if (Number.isNaN(quantity)) return;
    list.push({ name: name, quantity: quantity, unit: unit });
  });
  return list;
}

function readRecipeFromForm() {
  const name = document.getElementById("recipe-name").value.trim();
  const category = document.getElementById("recipe-category").value.trim();
  const portionsRaw = document.getElementById("recipe-portions").value;
  const prepRaw = document.getElementById("recipe-prep-time").value;
  const instructions = document.getElementById("recipe-instructions").value;
  const notes = document.getElementById("recipe-notes").value;

  let portions = null;
  if (portionsRaw !== "") {
    const p = Number(portionsRaw);
    if (!Number.isNaN(p) && p > 0) portions = Math.floor(p);
  }

  let prepTimeMinutes = null;
  if (prepRaw !== "") {
    const t = Number(prepRaw);
    if (!Number.isNaN(t) && t >= 0) prepTimeMinutes = Math.floor(t);
  }

  return {
    name: name,
    ingredients: readIngredientsFromForm(),
    category: category,
    portions: portions,
    prepTimeMinutes: prepTimeMinutes,
    instructions: instructions,
    notes: notes,
  };
}

function resetRecipeForm() {
  editingRecipeId = null;
  recipeFormImagePending = null;
  recipeFormImageRemoved = false;
  const titleEl = document.getElementById("add-title");
  if (titleEl) titleEl.textContent = "Nouvelle recette";

  document.getElementById("recipe-name").value = "";
  document.getElementById("recipe-category").value = "";
  document.getElementById("recipe-portions").value = "";
  document.getElementById("recipe-prep-time").value = "";
  document.getElementById("recipe-instructions").value = "";
  document.getElementById("recipe-notes").value = "";
  ingredientsContainer.innerHTML = "";
  addIngredientRow();
  addIngredientRow();

  const els = getRecipePhotoPreviewEls();
  if (els.input) els.input.value = "";
  hideRecipePhotoPreview();
}

function fillRecipeFormFromRecipe(r) {
  document.getElementById("recipe-name").value = r.name;
  document.getElementById("recipe-category").value = r.category || "";
  document.getElementById("recipe-portions").value = r.portions != null ? String(r.portions) : "";
  document.getElementById("recipe-prep-time").value =
    r.prepTimeMinutes != null ? String(r.prepTimeMinutes) : "";
  document.getElementById("recipe-instructions").value = r.instructions || "";
  document.getElementById("recipe-notes").value = r.notes || "";

  ingredientsContainer.innerHTML = "";
  r.ingredients.forEach(function (ing) {
    addIngredientRow(ing.name, String(ing.quantity), ing.unit);
  });
  if (r.ingredients.length === 0) {
    addIngredientRow();
    addIngredientRow();
  }

  const els = getRecipePhotoPreviewEls();
  if (els.input) els.input.value = "";
  recipeFormImagePending = null;
  recipeFormImageRemoved = false;
  if (r.imageDataUrl) {
    showRecipePhotoPreview(r.imageDataUrl);
  } else {
    hideRecipePhotoPreview();
  }
}

/**
 * Modale formulaire recette (nouvelle recette ou édition si editId fourni).
 * @param {number|undefined} editId — id recette à éditer ; sinon nouvelle recette.
 */
function openRecipeFormDialog(editId) {
  if (editId != null && typeof editId === "number") {
    const r = recipes.find(function (x) {
      return x.id === editId;
    });
    if (!r) return;
    editingRecipeId = editId;
    const titleEl = document.getElementById("add-title");
    if (titleEl) titleEl.textContent = "Modifier la recette";
    fillRecipeFormFromRecipe(r);
  } else {
    resetRecipeForm();
  }
  if (!recipeFormDialog) return;
  lockPageScroll();
  recipeFormDialog.showModal();
  requestAnimationFrame(function () {
    const nameInput = document.getElementById("recipe-name");
    if (nameInput) nameInput.focus();
  });
}

function closeRecipeFormDialog() {
  if (recipeFormDialog) {
    recipeFormDialog.close();
  }
}

function openRecipeEditForm(id) {
  const r = recipes.find(function (x) {
    return x.id === id;
  });
  if (!r) return;
  closeRecipeDetailDialog();
  openRecipeFormDialog(id);
}

// =============================================================================
// Badges HTML
// =============================================================================

function buildBadgesHtml(r) {
  const badges = computeRecipeBadges(r);
  if (badges.length === 0) return "";
  return (
    '<div class="recipe-tile__badges">' +
    badges
      .map(function (b) {
        return '<span class="' + b.className + '">' + escapeHtml(b.label) + "</span>";
      })
      .join("") +
    "</div>"
  );
}

function buildDetailBadgesHtml(r) {
  const badges = computeRecipeBadges(r);
  if (badges.length === 0) return "";
  return (
    '<p class="detail-badge-row">' +
    badges
      .map(function (b) {
        return '<span class="' + b.className + ' detail-badge">' + escapeHtml(b.label) + "</span>";
      })
      .join("") +
    "</p>"
  );
}

function buildTileMetaHtml(r) {
  const n = r.ingredients.length;
  const parts = [];
  parts.push(n + " ingrédient" + (n > 1 ? "s" : ""));
  if (r.prepTimeMinutes != null) {
    parts.push(escapeHtml(formatPrepMinutes(r.prepTimeMinutes)));
  }
  if (r.category) {
    parts.push('<span class="recipe-tile__cat">' + escapeHtml(r.category) + "</span>");
  }
  return parts.join(' <span class="recipe-tile__sep">·</span> ');
}

// =============================================================================
// Catalogue
// =============================================================================

function renderCatalog() {
  if (recipes.length === 0) {
    recipesEmptyEl.hidden = false;
    recipesNoResultsEl.hidden = true;
    recipesListEl.hidden = true;
    recipesListEl.innerHTML = "";
    return;
  }

  recipesEmptyEl.hidden = true;
  const filtered = getFilteredRecipes();

  if (filtered.length === 0) {
    recipesNoResultsEl.hidden = false;
    recipesListEl.hidden = true;
    recipesListEl.innerHTML = "";
    return;
  }

  recipesNoResultsEl.hidden = true;
  recipesListEl.hidden = false;

  recipesListEl.innerHTML = filtered
    .map(function (r) {
      const favClass = r.favorite ? "btn-favorite is-fav" : "btn-favorite";
      const favLabel = r.favorite ? "Retirer des favoris" : "Ajouter aux favoris";
      const favPressed = r.favorite ? "true" : "false";
      const inShop = isInShoppingSelection(r.id);
      const shopClass = inShop ? "btn btn-quiet btn-shop-tile is-in-shop" : "btn btn-quiet btn-shop-tile";
      const shopLabel = inShop ? "Retirer" : "Ajouter à ma liste";
      const shopAriaLabel = inShop ? "Retirer de ma liste" : "Ajouter à ma liste";
      const titleId = "recipe-tile-title-" + r.id;
      const letter =
        r.name && r.name.length > 0 ? r.name.charAt(0).toUpperCase() : "?";
      const mediaInner = r.imageDataUrl
        ? '<img class="recipe-tile__img" src="' +
          escapeAttr(r.imageDataUrl) +
          '" alt="' +
          escapeAttr(r.name) +
          '" />'
        : '<div class="recipe-tile__placeholder" aria-hidden="true"><span class="recipe-tile__placeholder-letter">' +
          escapeHtml(letter) +
          "</span></div>";
      return (
        '<article class="recipe-tile' +
        (inShop ? " recipe-tile--in-shop" : "") +
        '" data-id="' +
        r.id +
        '">' +
        '<div class="recipe-tile__media">' +
        mediaInner +
        "</div>" +
        '<div class="recipe-tile__toolbar">' +
        '<button type="button" class="' +
        favClass +
        '" data-fav-id="' +
        r.id +
        '" aria-label="' +
        escapeAttr(favLabel) +
        '" aria-pressed="' +
        favPressed +
        '">' +
        (r.favorite ? "★" : "☆") +
        "</button>" +
        '<div class="recipe-tile__toolbar-actions">' +
        '<button type="button" class="' +
        shopClass +
        '" data-shop-toggle="' +
        r.id +
        '" aria-label="' +
        escapeAttr(shopAriaLabel) +
        '">' +
        escapeHtml(shopLabel) +
        "</button>" +
        '<button type="button" class="btn btn-quiet btn-delete-recipe" data-id="' +
        r.id +
        '" title="Supprimer cette recette" aria-label="Supprimer cette recette">Suppr.</button>' +
        "</div>" +
        "</div>" +
        '<div class="recipe-tile__body">' +
        '<div class="recipe-tile__content">' +
        '<h3 class="recipe-tile__name" id="' +
        titleId +
        '">' +
        escapeHtml(r.name) +
        "</h3>" +
        '<p class="recipe-tile__meta">' +
        buildTileMetaHtml(r) +
        "</p>" +
        buildBadgesHtml(r) +
        "</div>" +
        '<button type="button" class="recipe-tile__open" data-open-id="' +
        r.id +
        '" aria-labelledby="' +
        titleId +
        '"></button>' +
        "</div>" +
        "</article>"
      );
    })
    .join("");
}

// =============================================================================
// Détail modale
// =============================================================================

function buildDetailHtml(r) {
  const ingList = r.ingredients
    .map(function (ing) {
      const u = ing.unit ? " " + escapeHtml(ing.unit) : "";
      return (
        "<li>" +
        escapeHtml(ing.name) +
        " — " +
        formatQty(ing.quantity) +
        u +
        "</li>"
      );
    })
    .join("");

  const metaChips = [];
  if (r.category) {
    metaChips.push(
      '<span class="detail-chip">' + escapeHtml(r.category) + "</span>"
    );
  }
  if (r.portions != null) {
    metaChips.push(
      '<span class="detail-chip">' +
        r.portions +
        " portion" +
        (r.portions > 1 ? "s" : "") +
        "</span>"
    );
  }
  if (r.prepTimeMinutes != null) {
    metaChips.push(
      '<span class="detail-chip">' +
        escapeHtml(formatPrepMinutes(r.prepTimeMinutes)) +
        "</span>"
    );
  }

  const favClass = r.favorite ? "btn-favorite btn-favorite--large is-fav" : "btn-favorite btn-favorite--large";
  const favLabel = r.favorite ? "Retirer des favoris" : "Mettre en favori";

  const inShop = isInShoppingSelection(r.id);
  const shopPrimaryClass = inShop ? "btn btn-quiet btn-add-shopping" : "btn btn-primary btn-add-shopping";
  const shopLabel = inShop ? "Retirer" : "Ajouter aux courses";

  let instructionsBlock = "";
  if (r.instructions && r.instructions.trim()) {
    instructionsBlock =
      '<h3 class="detail-block-title">Étapes</h3>' +
      '<div class="detail-text">' +
      escapeHtml(r.instructions).replace(/\n/g, "<br />") +
      "</div>";
  }

  let notesBlock = "";
  if (r.notes && r.notes.trim()) {
    notesBlock =
      '<h3 class="detail-block-title">Notes</h3>' +
      '<div class="detail-text detail-text--notes">' +
      escapeHtml(r.notes).replace(/\n/g, "<br />") +
      "</div>";
  }

  const letter =
    r.name && r.name.length > 0 ? r.name.charAt(0).toUpperCase() : "?";
  const photoBlock = r.imageDataUrl
    ? '<div class="detail-photo"><img src="' +
      escapeAttr(r.imageDataUrl) +
      '" alt="' +
      escapeAttr(r.name) +
      '" /></div>'
    : '<div class="detail-photo detail-photo--placeholder" aria-hidden="true"><span class="detail-photo__letter">' +
      escapeHtml(letter) +
      "</span></div>";

  return (
    photoBlock +
    '<header class="detail-header">' +
    '<div class="detail-header__row">' +
    "<h2 id=\"recipe-detail-title\" class=\"detail-title\">" +
    escapeHtml(r.name) +
    "</h2>" +
    '<button type="button" class="' +
    favClass +
    '" data-fav-detail-id="' +
    r.id +
    '" aria-label="' +
    escapeAttr(favLabel) +
    '">' +
    (r.favorite ? "★" : "☆") +
    "</button>" +
    "</div>" +
    buildDetailBadgesHtml(r) +
    (metaChips.length
      ? '<p class="detail-chips">' + metaChips.join(" ") + "</p>"
      : "") +
    "</header>" +
    '<h3 class="detail-block-title">Ingrédients</h3>' +
    '<ul class="detail-ingredients">' +
    ingList +
    "</ul>" +
    instructionsBlock +
    notesBlock +
    '<div class="detail-actions detail-actions--split">' +
    '<button type="button" class="btn btn-secondary btn-edit-recipe" data-edit-id="' +
    r.id +
    '">Modifier</button>' +
    '<button type="button" class="' +
    shopPrimaryClass +
    '" data-add-shop-id="' +
    r.id +
    '">' +
    shopLabel +
    "</button>" +
    '<button type="button" class="btn btn-quiet btn-delete-recipe-detail" data-id="' +
    r.id +
    '">Supprimer cette recette</button>' +
    "</div>"
  );
}

function openRecipeDetailDialog(id) {
  const recipe = recipes.find(function (r) {
    return r.id === id;
  });
  if (!recipe) return;
  openDetailRecipeId = id;
  recipeDetailBody.innerHTML = buildDetailHtml(recipe);
  if (!recipeDetailDialog) return;
  lockPageScroll();
  recipeDetailDialog.showModal();
}

function closeRecipeDetailDialog() {
  if (!recipeDetailDialog) return;
  recipeDetailDialog.classList.remove("recipe-dialog--surprise");
  recipeDetailDialog.close();
}

function refreshOpenDetailIfNeeded() {
  if (openDetailRecipeId == null) return;
  const r = recipes.find(function (x) {
    return x.id === openDetailRecipeId;
  });
  if (r) recipeDetailBody.innerHTML = buildDetailHtml(r);
}

// =============================================================================
// Liste de courses — fusion
// =============================================================================

function mergeKey(ingredientName, unit) {
  return (
    ingredientName.trim().toLowerCase() + "\u0000" + unit.trim().toLowerCase()
  );
}

function mergeShoppingIngredients(selectedRecipes) {
  const map = new Map();
  selectedRecipes.forEach(function (recipe) {
    recipe.ingredients.forEach(function (ing) {
      const key = mergeKey(ing.name, ing.unit);
      const prev = map.get(key);
      const displayName = ing.name.trim();
      const displayUnit = ing.unit.trim();
      if (prev) {
        prev.quantity += ing.quantity;
      } else {
        map.set(key, {
          name: displayName,
          unit: displayUnit,
          quantity: ing.quantity,
        });
      }
    });
  });
  return Array.from(map.values()).sort(function (a, b) {
    return a.name.localeCompare(b.name, "fr");
  });
}

/** Fusionne deux listes d’ingrédients (même logique que les recettes) — ex. courses + panier légumes */
function mergeTwoShoppingLists(a, b) {
  const map = new Map();
  function add(item) {
    const key = mergeKey(item.name, item.unit);
    const prev = map.get(key);
    const displayName = item.name.trim();
    const displayUnit = String(item.unit || "").trim();
    if (prev) {
      prev.quantity += item.quantity;
    } else {
      map.set(key, {
        name: displayName,
        unit: displayUnit,
        quantity: item.quantity,
      });
    }
  }
  (a || []).forEach(add);
  (b || []).forEach(add);
  return Array.from(map.values()).sort(function (x, y) {
    return x.name.localeCompare(y.name, "fr");
  });
}

function buildShoppingListHtml(items, introHtml) {
  if (items.length === 0) {
    return "<p>Aucun ingrédient à afficher.</p>";
  }
  const lis = items
    .map(function (item) {
      const u = item.unit ? " " + escapeHtml(item.unit) : "";
      return (
        "<li><strong>" +
        escapeHtml(item.name) +
        "</strong> — " +
        formatQty(item.quantity) +
        u +
        "</li>"
      );
    })
    .join("");
  return (introHtml || "") + "<ul>" + lis + "</ul>";
}

function buildShoppingListPlainText(items) {
  return items
    .map(function (item) {
      const u = item.unit ? " " + item.unit : "";
      return item.name + " — " + formatQty(item.quantity) + u;
    })
    .join("\n");
}

function showShoppingResult(introParagraph, merged) {
  lastShoppingListText = buildShoppingListPlainText(merged);
  shoppingResultEl.innerHTML = buildShoppingListHtml(merged, introParagraph);
  shoppingResultEl.hidden = false;
  shoppingPlaceholderEl.textContent = "";
  btnCopy.disabled = merged.length === 0;
  syncShopPanelUi();
}

function clearShoppingUi() {
  shoppingManualItems = [];
  shoppingResultEl.hidden = true;
  shoppingResultEl.innerHTML = "";
  shoppingPlaceholderEl.textContent = "";
  btnCopy.disabled = true;
  lastShoppingListText = "";
  syncShopPanelUi();
  saveState();
}

/** Efface uniquement la liste générée (onglet Liste de courses), sans toucher à la sélection de recettes. */
function clearDisplayedShoppingList() {
  clearShoppingUi();
  showToast("Liste affichée effacée");
}

/** Indications visuelles de l’onglet Liste de courses (aide, boutons selon contenu) */
function syncShopPanelUi() {
  const hint = document.getElementById("shop-empty-hint");
  const btnClear = document.getElementById("btn-clear-shopping-display");
  if (!shoppingResultEl) return;
  const hasList =
    !shoppingResultEl.hidden && String(shoppingResultEl.innerHTML || "").trim() !== "";
  if (hint) hint.hidden = hasList;
  if (btnClear) btnClear.disabled = !hasList;
}

// =============================================================================
// Panier légumes (générateur local)
// =============================================================================

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

function pickWeightedIndex(weights) {
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    total += weights[i];
  }
  if (total <= 0) {
    return Math.floor(Math.random() * weights.length);
  }
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

/** Poids pour tirage : favori ↑, éviter ↓ */
function getVegWeightForBasket(name) {
  const like = getVegLike(name);
  if (like === 1) return 3;
  if (like === -1) return 0.08;
  return 1;
}

function shuffleWeightedInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const weights = [];
    for (let j = 0; j <= i; j++) {
      weights.push(getVegWeightForBasket(arr[j].name));
    }
    const k = pickWeightedIndex(weights);
    const t = arr[i];
    arr[i] = arr[k];
    arr[k] = t;
  }
  return arr;
}

let vegPrefsCache = null;

function loadVegPrefs() {
  if (vegPrefsCache !== null && vegPrefsCache !== undefined) return vegPrefsCache;
  vegPrefsCache = {};
  return vegPrefsCache;
}

function saveVegPrefs() {
  saveState();
}

function getVegLike(name) {
  const k = String(name || "").trim();
  if (!k.length) return 0;
  const v = loadVegPrefs()[k];
  if (v === 1 || v === -1) return v;
  return 0;
}

function setVegLike(name, like) {
  const k = String(name || "").trim();
  if (!k.length) return;
  loadVegPrefs();
  if (like === 0) {
    delete vegPrefsCache[k];
  } else {
    vegPrefsCache[k] = like;
  }
  saveVegPrefs();
}

/** Cycle : 0 → 1 → -1 → 0 */
function cycleVegLike(name) {
  const cur = getVegLike(name);
  const next = cur === 0 ? 1 : cur === 1 ? -1 : 0;
  setVegLike(name, next);
  return next;
}

function basketItemFromVeg(v) {
  return {
    name: v.name,
    category: v.category,
    grams: v.typicalG,
    heavy: !!v.heavy,
    unitKey: v.unitKey || "net",
    imageDataUrl: v.imageDataUrl || null,
  };
}

/**
 * Applique mise à l’échelle + ajustement feuilles (même logique que generateVegetableBasket).
 * @param {Array<Object>} picked lignes brutes (typicalG dans grams)
 */
function applyBasketScalingToPicked(picked, target) {
  let rawSum = picked.reduce(function (s, x) {
    return s + x.grams;
  }, 0);
  if (rawSum <= 0) {
    return { ok: false, items: [], totalGrams: 0 };
  }
  let scale = target / rawSum;
  picked.forEach(function (x) {
    x.grams = Math.round((x.grams * scale) / 25) * 25;
    if (x.grams < 75) x.grams = 75;
    if (x.grams > 650) x.grams = 650;
  });
  let totalGrams = picked.reduce(function (s, x) {
    return s + x.grams;
  }, 0);
  const leafish = picked.filter(function (x) {
    return x.category === "leaf";
  }).length;
  if (leafish >= 3 && picked.length >= 4) {
    const leafItem = picked.find(function (x) {
      return x.category === "leaf";
    });
    if (leafItem) leafItem.grams = Math.max(75, leafItem.grams - 100);
    totalGrams = picked.reduce(function (s, x) {
      return s + x.grams;
    }, 0);
  }
  return { ok: true, items: picked, totalGrams: totalGrams };
}

/** Nombre max de légumes « lourds » pour un panier (comportement équivalent à l’ancien réglage « classique »). */
function getMaxHeavyForBasket() {
  return Math.random() < 0.5 ? 1 : 2;
}

function vegBasketFamily(v) {
  return (v && v.family) || v.name;
}

function getBasketCurrentMonth() {
  return new Date().getMonth() + 1;
}

function updateBasketMonthHint() {
  if (!basketMonthHintEl) return;
  const month = getBasketCurrentMonth();
  const monthNames = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ];
  basketMonthHintEl.textContent =
    "🌱 Des légumes de saison pour varier ton panier (" + monthNames[month - 1] + ")";
}

function normalizeFamilyKey(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function formatFamilyOptionLabel(slug) {
  if (!slug) return "";
  return slug
    .split("_")
    .map(function (w) {
      return w.length ? w.charAt(0).toUpperCase() + w.slice(1) : "";
    })
    .join(" ");
}

function migrateLegacyVegetableStorage() {
  if (localStorage.getItem(VEGETABLES_USER_KEY)) return;
  const old = localStorage.getItem(LEGACY_BASKET_CUSTOM_VEG_KEY);
  if (!old) return;
  try {
    const arr = JSON.parse(old);
    if (!Array.isArray(arr)) return;
    const mapped = arr.map(function (x) {
      return normalizeUserVegetableEntryFromStorage(
        Object.assign({}, x, {
          months: x.months || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
          custom: true,
        })
      );
    });
    localStorage.setItem(VEGETABLES_USER_KEY, JSON.stringify(mapped));
  } catch (e) {
    /* ignore */
  }
}

function normalizeBaseVegetableEntry(raw) {
  const cats = ["base", "leaf", "crucifer", "root", "discovery"];
  const cat =
    raw.category && cats.indexOf(raw.category) !== -1 ? raw.category : "base";
  const g = typeof raw.typicalG === "number" ? raw.typicalG : 250;
  return {
    name: String(raw.name).trim(),
    family: normalizeFamilyKey(raw.family || raw.name),
    months: Array.isArray(raw.months) ? raw.months.slice() : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    category: cat,
    typicalG: g,
    heavy: !!raw.heavy || g >= 500,
    unitKey: raw.unitKey || "net",
    custom: false,
  };
}

function normalizeUserVegetableEntryFromStorage(raw) {
  const cats = ["base", "leaf", "crucifer", "root", "discovery"];
  const cat =
    raw.category && cats.indexOf(raw.category) !== -1 ? raw.category : "base";
  const g =
    typeof raw.typicalG === "number" && raw.typicalG > 0 ? Math.round(raw.typicalG) : 250;
  let months = [];
  if (Array.isArray(raw.months) && raw.months.length > 0) {
    months = raw.months
      .map(function (m) {
        return parseInt(m, 10);
      })
      .filter(function (m) {
        return m >= 1 && m <= 12;
      });
    months = Array.from(new Set(months)).sort(function (a, b) {
      return a - b;
    });
  }
  if (months.length === 0) {
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }
  const unitKey =
    raw.unitKey && VALID_BASKET_UNIT_KEYS.has(raw.unitKey) ? raw.unitKey : "net";
  const out = {
    id: raw.id != null ? raw.id : Date.now(),
    name: String(raw.name).trim(),
    family: normalizeFamilyKey(raw.family || raw.name),
    category: cat,
    typicalG: g,
    heavy: g >= 500,
    unitKey: unitKey,
    months: months,
    custom: true,
  };
  if (
    typeof raw.imageDataUrl === "string" &&
    raw.imageDataUrl.indexOf("data:image") === 0 &&
    raw.imageDataUrl.length <= VEG_CUSTOM_IMAGE_MAX_DATA_URL_CHARS
  ) {
    out.imageDataUrl = raw.imageDataUrl;
  }
  return out;
}

function mergeVegetableCatalogs(base, user) {
  const baseNames = new Set(
    base.map(function (v) {
      return v.name;
    })
  );
  const out = base.map(function (v) {
    return Object.assign({}, v);
  });
  user.forEach(function (u) {
    if (!u || !u.name) return;
    if (baseNames.has(u.name)) return;
    out.push(Object.assign({}, u));
  });
  return out;
}

function getVegetableCatalog() {
  return mergeVegetableCatalogs(vegetablesBaseCatalog, vegetablesUser);
}

function getBaseVegetableNamesSet() {
  return new Set(
    vegetablesBaseCatalog.map(function (v) {
      return v.name;
    })
  );
}

async function fetchVegetablesBaseCatalog() {
  try {
    const r = await fetch(VEGETABLES_JSON_URL, { cache: "no-cache" });
    if (!r.ok) throw new Error();
    const data = await r.json();
    const arr = data.vegetables != null ? data.vegetables : data;
    if (!Array.isArray(arr)) throw new Error();
    return arr.map(normalizeBaseVegetableEntry);
  } catch (e) {
    return FALLBACK_VEGETABLES_BASE.map(normalizeBaseVegetableEntry);
  }
}

async function bootstrapVegetableCatalog() {
  vegetablesBaseCatalog = await fetchVegetablesBaseCatalog();
}

function saveVegetablesUserToStorage() {
  saveState();
}

function getAllBasketFamilySlugs() {
  const set = new Set();
  getVegetableCatalog().forEach(function (v) {
    if (v.family) set.add(normalizeFamilyKey(v.family));
  });
  return Array.from(set)
    .filter(Boolean)
    .sort(function (a, b) {
      return a.localeCompare(b, "fr");
    });
}

function populateBasketFamilySelect() {
  const sel = document.getElementById("custom-veg-family");
  if (!sel || sel.tagName !== "SELECT") return;
  const slugs = getAllBasketFamilySlugs();
  sel.innerHTML = "";
  const opt0 = document.createElement("option");
  opt0.value = "";
  opt0.textContent = "— Choisir une famille —";
  opt0.disabled = true;
  opt0.selected = true;
  sel.appendChild(opt0);
  slugs.forEach(function (slug) {
    const opt = document.createElement("option");
    opt.value = slug;
    opt.textContent = formatFamilyOptionLabel(slug);
    sel.appendChild(opt);
  });
  const optNew = document.createElement("option");
  optNew.value = "__new__";
  optNew.textContent = "+ Nouvelle famille";
  sel.appendChild(optNew);
}

function syncBasketFamilyNewFieldVisibility() {
  const sel = document.getElementById("custom-veg-family");
  const wrap = document.getElementById("custom-veg-family-new-wrap");
  const input = document.getElementById("custom-veg-family-new");
  if (!sel || !wrap) return;
  const isNew = sel.value === "__new__";
  wrap.hidden = !isNew;
  if (input) {
    if (!isNew) {
      input.value = "";
    } else {
      setTimeout(function () {
        input.focus();
      }, 0);
    }
  }
}

function collectCustomVegMonthsFromForm() {
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const el = document.getElementById("custom-veg-month-" + m);
    if (el && el.checked) out.push(m);
  }
  return out.sort(function (a, b) {
    return a - b;
  });
}

function resetCustomVegMonthCheckboxes() {
  for (let m = 1; m <= 12; m++) {
    const el = document.getElementById("custom-veg-month-" + m);
    if (el) {
      el.checked = false;
      const lab = el.closest(".veg-month-chip");
      if (lab) lab.classList.remove("veg-month-chip--on");
    }
  }
}

function showCustomVegImagePreview(dataUrl) {
  const wrap = document.getElementById("custom-veg-image-preview-wrap");
  const img = document.getElementById("custom-veg-image-preview");
  if (!wrap || !img) return;
  img.src = dataUrl;
  img.alt = "";
  wrap.hidden = false;
}

function clearCustomVegImagePreview() {
  const wrap = document.getElementById("custom-veg-image-preview-wrap");
  const img = document.getElementById("custom-veg-image-preview");
  const input = document.getElementById("custom-veg-image-input");
  if (img) {
    img.removeAttribute("src");
    img.alt = "";
  }
  if (wrap) wrap.hidden = true;
  if (input) input.value = "";
  pendingCustomVegImageDataUrl = null;
}

function getVegetablesForMonth(month) {
  return getVegetableCatalog().filter(function (v) {
    return v.months.indexOf(month) !== -1;
  });
}

function renderVegetableUserList() {
  const wrap = document.getElementById("vegetable-catalog-local-wrap");
  const ul = document.getElementById("vegetable-catalog-local-list");
  const sectionTitleEl = document.getElementById("vegetable-section-title");
  if (!wrap || !ul) return;
  const arr = vegetablesUser;
  if (sectionTitleEl) {
    sectionTitleEl.textContent =
      arr.length > 0 ? "Mes légumes (" + arr.length + ")" : "Mes légumes";
  }
  ul.innerHTML = arr
    .map(function (item) {
      const catToken = basketCategoryClass(item.category);
      const initial = basketVegetableInitial(item.name);
      const avatarHtml = buildBasketAvatarHtml(
        { name: item.name, imageDataUrl: item.imageDataUrl },
        initial,
        catToken
      );
      return (
        '<li class="vegetable-catalog-local-chip" title="' +
        escapeAttr(item.name) +
        '">' +
        '<div class="vegetable-catalog-local-chip__inner">' +
        '<div class="vegetable-catalog-local-chip__slot">' +
        avatarHtml +
        "</div>" +
        '<div class="vegetable-catalog-local-chip__actions">' +
        buildBasketLikeButtonHtml(item.name, {
          dataAttr: "data-veg-catalog-like",
          extraClass: "vegetable-catalog-like",
        }) +
        '<button type="button" class="vegetable-catalog-local-remove" data-veg-user-id="' +
        String(item.id) +
        '" aria-label="Retirer ' +
        escapeAttr(item.name) +
        '">' +
        '<span class="vegetable-catalog-local-remove__x" aria-hidden="true">×</span></button>' +
        "</div></div></li>"
      );
    })
    .join("");
  wrap.hidden = arr.length === 0;
}

function openBasketCustomVegDialog() {
  const d = document.getElementById("basket-custom-veg-dialog");
  const nameEl = document.getElementById("custom-veg-name");
  const catEl = document.getElementById("custom-veg-category");
  const gEl = document.getElementById("custom-veg-grams");
  const unitEl = document.getElementById("custom-veg-unit");
  if (!d || !nameEl) return;
  nameEl.value = "";
  populateBasketFamilySelect();
  syncBasketFamilyNewFieldVisibility();
  if (catEl) catEl.value = "base";
  if (gEl) gEl.value = "";
  if (unitEl) unitEl.value = "net";
  resetCustomVegMonthCheckboxes();
  clearCustomVegImagePreview();
  if (typeof d.showModal === "function") {
    d.showModal();
  }
  setTimeout(function () {
    nameEl.focus();
  }, 0);
}

function closeBasketCustomVegDialog() {
  const d = document.getElementById("basket-custom-veg-dialog");
  if (d && typeof d.close === "function") d.close();
}

function submitBasketCustomVegetable() {
  const nameEl = document.getElementById("custom-veg-name");
  const famSel = document.getElementById("custom-veg-family");
  const famNewEl = document.getElementById("custom-veg-family-new");
  const catEl = document.getElementById("custom-veg-category");
  const gEl = document.getElementById("custom-veg-grams");
  const unitEl = document.getElementById("custom-veg-unit");
  if (!nameEl || !famSel) return;
  const name = nameEl.value.trim();
  if (!name) {
    showToast("Indique un nom.");
    return;
  }
  let familySlug = "";
  if (famSel.value === "__new__") {
    const rawNew = famNewEl && famNewEl.value ? famNewEl.value.trim() : "";
    if (!rawNew) {
      showToast("Indique le nom de la nouvelle famille.");
      return;
    }
    familySlug = normalizeFamilyKey(rawNew);
    if (!familySlug) {
      showToast("Nom de famille invalide.");
      return;
    }
  } else {
    familySlug = normalizeFamilyKey(famSel.value);
  }
  if (!familySlug) {
    showToast("Choisis une famille.");
    return;
  }
  if (!catEl || !catEl.value) {
    showToast("Choisis une catégorie.");
    return;
  }
  const baseNames = getBaseVegetableNamesSet();
  if (baseNames.has(name)) {
    showToast("Ce nom existe déjà dans le catalogue.");
    return;
  }
  if (
    vegetablesUser.some(function (x) {
      return x.name === name;
    })
  ) {
    showToast("Tu as déjà ce légume.");
    return;
  }
  const gramsStr = gEl && gEl.value ? String(gEl.value).trim() : "";
  let typicalG = 250;
  if (gramsStr) {
    const gramsNum = Number(gramsStr);
    if (Number.isNaN(gramsNum) || gramsNum <= 0) {
      showToast("Poids moyen invalide (nombre positif attendu).");
      return;
    }
    typicalG = Math.round(gramsNum);
  }
  let months = collectCustomVegMonthsFromForm();
  if (months.length === 0) {
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }
  const unitKey =
    unitEl && unitEl.value && VALID_BASKET_UNIT_KEYS.has(unitEl.value)
      ? unitEl.value
      : "net";
  const raw = {
    id: Date.now(),
    name: name,
    family: familySlug,
    category: catEl.value,
    typicalG: typicalG,
    months: months,
    unitKey: unitKey,
  };
  if (pendingCustomVegImageDataUrl) {
    raw.imageDataUrl = pendingCustomVegImageDataUrl;
  }
  const item = normalizeUserVegetableEntryFromStorage(raw);
  vegetablesUser.push(item);
  saveVegetablesUserToStorage();
  renderVegetableUserList();
  showToast("Légume ajouté.");
  closeBasketCustomVegDialog();
}

function removeVegetableUserById(id) {
  vegetablesUser = vegetablesUser.filter(function (x) {
    return String(x.id) !== String(id);
  });
  saveVegetablesUserToStorage();
  renderVegetableUserList();
  showToast("Légume retiré du catalogue local.");
}

function pickBasketCount() {
  return 3 + Math.floor(Math.random() * 3);
}

/**
 * Génère un panier cohérent : diversité de catégories, une famille par légume,
 * limite de « lourds », poids total ~cible.
 */
function generateVegetableBasket(month) {
  const target = pickBasketTargetWeight();
  const maxHeavy = getMaxHeavyForBasket();

  const pool = getVegetablesForMonth(month).slice();
  if (pool.length < 3) {
    return { ok: false, reason: "empty", items: [], totalGrams: 0 };
  }

  const count = Math.min(pickBasketCount(), pool.length);
  const byCat = { base: [], leaf: [], crucifer: [], root: [], discovery: [] };
  pool.forEach(function (v) {
    if (byCat[v.category]) byCat[v.category].push(v);
  });
  Object.keys(byCat).forEach(function (k) {
    shuffleWeightedInPlace(byCat[k]);
  });

  const picked = [];
  const usedNames = new Set();
  const usedFamilies = new Set();
  let heavyCount = 0;

  function tryPush(v) {
    if (!v || usedNames.has(v.name)) return false;
    const fam = vegBasketFamily(v);
    if (usedFamilies.has(fam)) return false;
    if (v.heavy && heavyCount >= maxHeavy) {
      return false;
    }
    picked.push({
      name: v.name,
      category: v.category,
      grams: v.typicalG,
      heavy: v.heavy,
      unitKey: v.unitKey || "net",
      imageDataUrl: v.imageDataUrl || null,
    });
    usedNames.add(v.name);
    usedFamilies.add(fam);
    if (v.heavy) heavyCount++;
    return true;
  }

  const priorityOrder = ["base", "leaf", "crucifer", "root", "discovery"];

  for (let i = 0; i < priorityOrder.length && picked.length < count; i++) {
    const cat = priorityOrder[i];
    const list = byCat[cat];
    for (let j = 0; j < list.length && picked.length < count; j++) {
      if (tryPush(list[j])) break;
    }
  }

  shuffleWeightedInPlace(pool);
  while (picked.length < count) {
    let added = false;
    for (let i = 0; i < pool.length; i++) {
      const v = pool[i];
      if (usedNames.has(v.name)) continue;
      if (usedFamilies.has(vegBasketFamily(v))) continue;
      if (v.heavy && heavyCount >= maxHeavy) continue;
      tryPush(v);
      added = true;
      break;
    }
    if (!added) break;
  }

  if (picked.length < 3) {
    return { ok: false, reason: "sparse", items: [], totalGrams: 0 };
  }

  const scaled = applyBasketScalingToPicked(picked, target);
  if (!scaled.ok) {
    return { ok: false, reason: "sparse", items: [], totalGrams: 0 };
  }
  return {
    ok: true,
    items: scaled.items,
    totalGrams: scaled.totalGrams,
    target: target,
    maxHeavy: maxHeavy,
  };
}

/** Première lettre affichée dans la pastille (fallback icône). */
function basketVegetableInitial(name) {
  const t = String(name).trim();
  if (!t.length) return "?";
  return t.charAt(0).toUpperCase();
}

/** Classe de couleur pour la pastille (catégories du générateur). */
function basketCategoryClass(category) {
  const c = String(category || "");
  if (c === "base" || c === "leaf" || c === "crucifer" || c === "root" || c === "discovery") {
    return c;
  }
  return "base";
}

/** Slug fichier : "Pommes de terre" → "pommes-de-terre" (pour pommes-de-terre.png). */
function basketVegetableIconSlug(name) {
  let s = stripAccents(String(name).trim().toLowerCase());
  s = s.replace(/[''`´]/g, "");
  s = s.replace(/\s+/g, "-");
  s = s.replace(/[^a-z0-9-]/g, "");
  return s;
}

/**
 * URL d’icône : entrée explicite dans VEGETABLE_ICON_FILE_BY_NAME, sinon {slug}.png si activé.
 */
function getBasketVegetableIconUrl(name) {
  const mapped = VEGETABLE_ICON_FILE_BY_NAME[name];
  if (mapped && typeof mapped === "string" && String(mapped).trim()) {
    return BASKET_VEG_ICON_BASE + "/" + String(mapped).trim();
  }
  if (BASKET_VEG_ICON_USE_AUTO_SLUG) {
    const slug = basketVegetableIconSlug(name);
    if (slug) {
      return BASKET_VEG_ICON_BASE + "/" + slug + ".png";
    }
  }
  return null;
}

/**
 * Pastille : image locale si configurée, sinon initiale seule.
 */
function buildBasketAvatarHtml(x, initial, catToken) {
  const baseClass = "basket-item__avatar basket-item__avatar--" + catToken;
  const customImg =
    x.imageDataUrl &&
    typeof x.imageDataUrl === "string" &&
    x.imageDataUrl.indexOf("data:image") === 0
      ? x.imageDataUrl
      : null;
  if (customImg) {
    return (
      '<span class="' +
      baseClass +
      ' basket-item__avatar--with-img basket-item__avatar--custom-img" aria-hidden="true">' +
      '<img class="basket-item__avatar-img" src="' +
      escapeAttr(customImg) +
      '" alt="" loading="lazy" width="32" height="32" decoding="async" ' +
      "onload=\"this.parentElement.classList.add('basket-item__avatar--img-ready');\" " +
      "onerror=\"this.parentElement.classList.add('basket-item__avatar--img-broken');\" />" +
      '<span class="basket-item__avatar-fallback">' +
      escapeHtml(initial) +
      "</span></span>"
    );
  }
  const iconUrl = getBasketVegetableIconUrl(x.name);
  if (!iconUrl) {
    return '<span class="' + baseClass + '" aria-hidden="true">' + escapeHtml(initial) + "</span>";
  }
  return (
    '<span class="' +
    baseClass +
    ' basket-item__avatar--with-img" aria-hidden="true">' +
    '<img class="basket-item__avatar-img" src="' +
    escapeAttr(iconUrl) +
    '" alt="" loading="lazy" width="32" height="32" decoding="async" ' +
    "onload=\"this.parentElement.classList.add('basket-item__avatar--img-ready');\" " +
    "onerror=\"this.parentElement.classList.add('basket-item__avatar--img-broken');\" />" +
    '<span class="basket-item__avatar-fallback">' +
    escapeHtml(initial) +
    "</span></span>"
  );
}

function buildBasketLikeButtonHtml(name, opts) {
  opts = opts || {};
  const dataAttr = opts.dataAttr || "data-basket-like-name";
  const extraClass = opts.extraClass ? " " + opts.extraClass : "";
  const like = getVegLike(name);
  const label =
    like === 1
      ? "Favori — cliquer pour marquer à éviter"
      : like === -1
        ? "À éviter — cliquer pour neutre"
        : "Neutre — cliquer pour favori";
  const icon = like === 1 ? "★" : like === -1 ? "🚫" : "☆";
  const cls =
    (like === 1
      ? "basket-item__like basket-item__like--fav"
      : like === -1
        ? "basket-item__like basket-item__like--avoid"
        : "basket-item__like basket-item__like--neutral") + extraClass;
  return (
    '<button type="button" class="' +
    cls +
    '" ' +
    dataAttr +
    '="' +
    escapeAttr(name) +
    '" aria-label="' +
    escapeAttr(label) +
    '" title="' +
    escapeAttr(label) +
    '">' +
    icon +
    "</button>"
  );
}

function buildBasketHtml(result) {
  if (!result.ok || !result.items.length) {
    return (
      '<p class="basket-msg basket-msg--warn">Pas assez de variété pour ce mois avec les règles actuelles. Réessaie ou change de mois (hors ligne : mois du système).</p>'
    );
  }
  const highlightIndex =
    typeof result.highlightIndex === "number" ? result.highlightIndex : -1;
  const lis = result.items
    .map(function (x, index) {
      const catLabel = BASKET_CATEGORY_LABEL[x.category] || x.category;
      const catToken = basketCategoryClass(x.category);
      const initial = basketVegetableInitial(x.name);
      const itemClass =
        "basket-item" +
        (index === highlightIndex ? " basket-item--swap-in" : "");
      return (
        '<li class="' +
        itemClass +
        '" data-category="' +
        escapeAttr(catToken) +
        '">' +
        '<div class="basket-item__actions" aria-hidden="false">' +
        buildBasketLikeButtonHtml(x.name) +
        '<button type="button" class="basket-item__replace replace-btn" data-basket-replace-index="' +
        index +
        '" aria-label="Échanger ce légume — autre légume de saison, sans doublon" title="Échanger">' +
        "↻" +
        "</button></div>" +
        buildBasketAvatarHtml(x, initial, catToken) +
        '<div class="basket-item__body">' +
        '<div class="basket-item__row">' +
        '<div class="basket-item__text">' +
        '<span class="basket-item__name" title="' +
        escapeAttr(x.name) +
        '">' +
        escapeHtml(x.name) +
        "</span>" +
        '<span class="basket-item__cat">' +
        escapeHtml(catLabel) +
        "</span>" +
        "</div>" +
        '<span class="basket-item__unit">' +
        escapeHtml(formatBasketHumanLine(x)) +
        "</span></div>" +
        "</div>" +
        "</li>"
      );
    })
    .join("");
  return (
    '<div class="basket-result">' +
    '<p class="basket-total basket-total--animated">Total estimé : <strong>environ ' +
    result.totalGrams +
    " g</strong> (cible ~" +
    result.target +
    " g)</p>" +
    '<ul class="basket-list">' +
    lis +
    "</ul>" +
    "</div>"
  );
}

function replaceBasketItemAt(index) {
  if (!lastBasketSnapshot || !lastBasketSnapshot.items[index]) return;
  const snap = lastBasketSnapshot;
  const month = snap.month;
  const target = snap.target;
  const maxHeavy =
    typeof snap.maxHeavy === "number" ? snap.maxHeavy : getMaxHeavyForBasket();
  const oldItems = snap.items;
  const catalog = getVegetableCatalog();
  const usedNames = new Set();
  const usedFamilies = new Set();
  oldItems.forEach(function (it, i) {
    if (i === index) return;
    usedNames.add(it.name);
    const v = catalog.find(function (c) {
      return c.name === it.name;
    });
    usedFamilies.add(vegBasketFamily(v || { name: it.name }));
  });
  let currentHeavyWithoutRemoved = 0;
  oldItems.forEach(function (it, i) {
    if (i !== index && it.heavy) currentHeavyWithoutRemoved++;
  });
  let pool = getVegetablesForMonth(month).filter(function (v) {
    if (usedNames.has(v.name)) return false;
    if (usedFamilies.has(vegBasketFamily(v))) return false;
    return true;
  });
  pool = pool.filter(function (v) {
    if (!v.heavy) return true;
    return currentHeavyWithoutRemoved < maxHeavy;
  });
  if (pool.length === 0) {
    showToast(
      "Pas d'autre légume disponible pour la saison (familles et légumes déjà présents)."
    );
    return;
  }
  const weights = pool.map(function (v) {
    return getVegWeightForBasket(v.name);
  });
  const pickIdx = pickWeightedIndex(weights);
  const next = pool[pickIdx];
  const newItems = oldItems.map(function (x, i) {
    if (i === index) return basketItemFromVeg(next);
    return Object.assign({}, x);
  });
  const scaled = applyBasketScalingToPicked(newItems, target);
  if (!scaled.ok) return;
  lastBasketSnapshot.items = scaled.items.map(function (x) {
    return Object.assign({}, x);
  });
  lastBasketSnapshot.totalGrams = scaled.totalGrams;
  lastBasketItems = scaled.items.map(function (x) {
    return {
      name: x.name,
      grams: x.grams,
      unitKey: x.unitKey,
      category: x.category,
    };
  });
  if (basketOutputEl) {
    basketOutputEl.innerHTML = buildBasketHtml({
      ok: true,
      items: scaled.items,
      totalGrams: scaled.totalGrams,
      target: target,
      highlightIndex: index,
    });
    const swapped = basketOutputEl.querySelector(".basket-item--swap-in");
    if (swapped) {
      swapped.addEventListener(
        "animationend",
        function onSwapAnimEnd() {
          swapped.removeEventListener("animationend", onSwapAnimEnd);
          swapped.classList.remove("basket-item--swap-in");
        },
        false
      );
    }
  }
  renderBasketRecipesHint(scaled.items.map(function (x) {
    return x.name;
  }));
  showToast("Légume remplacé.");
}

/** Affiche le placeholder à droite seulement quand aucun panier ni suggestion n’est visible. */
function syncBasketEmptyPlaceholder() {
  if (!basketEmptyPlaceholderEl) return;
  const hasOutput = basketOutputEl && !basketOutputEl.hidden;
  const hasHint = basketRecipesHintEl && !basketRecipesHintEl.hidden;
  const show = !hasOutput && !hasHint;
  basketEmptyPlaceholderEl.hidden = !show;
  basketEmptyPlaceholderEl.setAttribute("aria-hidden", show ? "false" : "true");
}

function ingredientMightMatch(ingName, vegName) {
  const a = normalizeIngredientKey(ingName);
  const b = normalizeIngredientKey(vegName);
  if (a.length < 3 || b.length < 3) return false;
  return a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
}

function recipesTouchingBasketVegetables(vegNames) {
  const out = [];
  vegNames.forEach(function (veg) {
    recipes.forEach(function (r) {
      const hit = r.ingredients.some(function (ing) {
        return ingredientMightMatch(ing.name, veg);
      });
      if (hit) out.push({ recipe: r, veg: veg });
    });
  });
  const seen = new Set();
  const uniq = [];
  out.forEach(function (x) {
    const k = x.recipe.id;
    if (seen.has(k)) return;
    seen.add(k);
    uniq.push(x.recipe);
  });
  return uniq.slice(0, 8);
}

function renderBasketRecipesHint(vegNames) {
  if (!basketRecipesHintEl) return;
  const list = recipesTouchingBasketVegetables(vegNames);
  if (list.length === 0) {
    basketRecipesHintEl.innerHTML =
      '<p class="basket-recipes-hint__text">Aucune recette du catalogue ne repose clairement sur ces noms (tu peux toujours t’inspirer librement).</p>';
    basketRecipesHintEl.hidden = false;
    return;
  }
  const links = list
    .map(function (r) {
      return (
        '<button type="button" class="basket-recipe-link" data-open-id="' +
        r.id +
        '">' +
        escapeHtml(r.name) +
        "</button>"
      );
    })
    .join("");
  basketRecipesHintEl.innerHTML =
    '<p class="basket-recipes-hint__title">Idées dans ton catalogue</p><div class="basket-recipes-hint__links">' +
    links +
    "</div>";
  basketRecipesHintEl.hidden = false;
}

function runBasketGeneration(options) {
  options = options || {};
  const animate = !!options.animate;
  const month = getBasketCurrentMonth();

  function finishBasketGeneration(result) {
    updateBasketMonthHint();
    if (result.ok) {
      lastBasketSnapshot = {
        items: result.items.map(function (x) {
          return Object.assign({}, x);
        }),
        target: result.target,
        totalGrams: result.totalGrams,
        month: month,
        maxHeavy: result.maxHeavy,
      };
    } else {
      lastBasketSnapshot = null;
    }
    if (basketOutputEl) {
      basketOutputEl.innerHTML = buildBasketHtml(result);
      basketOutputEl.hidden = false;
      basketOutputEl.classList.remove("basket-output--fade-out");
      if (animate) {
        basketOutputEl.classList.add("basket-output--fade-in");
        setTimeout(function () {
          if (basketOutputEl) basketOutputEl.classList.remove("basket-output--fade-in");
        }, 280);
      }
    }
    lastBasketItems = result.ok
      ? result.items.map(function (x) {
          return {
            name: x.name,
            grams: x.grams,
            unitKey: x.unitKey,
            category: x.category,
          };
        })
      : [];

    const btnReg = document.getElementById("btn-regenerate-basket");
    const btnAddShop = document.getElementById("btn-add-basket-to-shop");
    if (btnReg) btnReg.disabled = !result.ok;
    if (btnAddShop) btnAddShop.disabled = !result.ok;

    if (result.ok && result.items.length) {
      renderBasketRecipesHint(result.items.map(function (x) {
        return x.name;
      }));
    } else if (basketRecipesHintEl) {
      basketRecipesHintEl.innerHTML = "";
      basketRecipesHintEl.hidden = true;
    }

    if (result.ok) {
      showToast("Panier généré");
    } else {
      showToast("Impossible de composer un panier — réessaie.");
    }

    syncBasketEmptyPlaceholder();
  }

  if (
    animate &&
    basketOutputEl &&
    !basketOutputEl.hidden &&
    basketOutputEl.querySelector(".basket-list")
  ) {
    basketOutputEl.classList.add("basket-output--fade-out");
    setTimeout(function () {
      const result = generateVegetableBasket(month);
      finishBasketGeneration(result);
    }, 220);
  } else {
    const result = generateVegetableBasket(month);
    finishBasketGeneration(result);
  }
}

function appendBasketToShoppingList() {
  if (!lastBasketItems.length) return;
  const n = lastBasketItems.length;
  const lines = lastBasketItems.map(function (it) {
    return { name: it.name, quantity: it.grams, unit: "g" };
  });
  shoppingManualItems = mergeTwoShoppingLists(shoppingManualItems, lines);
  saveState();
  refreshShoppingDisplay();
  setTab("shop");
  showToast(
    n === 1 ? "+1 ingrédient ajouté" : "+" + n + " ingrédients ajoutés"
  );
}

// =============================================================================
// Onglets
// =============================================================================

function setTab(which) {
  const isRecipes = which === "recipes";
  const isShop = which === "shop";
  const isBasket = which === "basket";

  tabRecipes.setAttribute("aria-selected", isRecipes);
  tabShop.setAttribute("aria-selected", isShop);
  tabBasket.setAttribute("aria-selected", isBasket);

  panelRecipes.hidden = !isRecipes;
  panelShop.hidden = !isShop;
  panelBasket.hidden = !isBasket;
}

// =============================================================================
// Copie
// =============================================================================

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    shoppingPlaceholderEl.textContent = "";
    showToast("Liste copiée");
  } catch (e) {
    shoppingPlaceholderEl.textContent = "Copie impossible sur ce navigateur.";
    shoppingPlaceholderEl.classList.remove("ok");
    showToast("Copie impossible");
  }
  document.body.removeChild(ta);
}

// =============================================================================
// Suppression
// =============================================================================

function deleteRecipeById(id) {
  shoppingSelectionIds.delete(id);
  recipes = recipes.filter(function (r) {
    return r.id !== id;
  });
  saveState();
  renderCatalog();
  renderShoppingBar();
  clearShoppingUi();
  if (openDetailRecipeId === id) {
    closeRecipeDetailDialog();
  } else {
    refreshOpenDetailIfNeeded();
  }
  showToast("Recette supprimée");
}

// =============================================================================
// Événements
// =============================================================================

function bindEvents() {
  tabRecipes.addEventListener("click", function () {
    setTab("recipes");
  });

  tabShop.addEventListener("click", function () {
    setTab("shop");
  });

  tabBasket.addEventListener("click", function () {
    setTab("basket");
  });

  document.getElementById("btn-generate-basket").addEventListener("click", function () {
    runBasketGeneration({ animate: false });
  });

  document.getElementById("btn-regenerate-basket").addEventListener("click", function () {
    runBasketGeneration({ animate: true });
  });

  if (basketOutputEl) {
    basketOutputEl.addEventListener("click", function (e) {
      const rep = e.target.closest("[data-basket-replace-index]");
      if (rep) {
        e.preventDefault();
        replaceBasketItemAt(Number(rep.getAttribute("data-basket-replace-index")));
        return;
      }
      const like = e.target.closest("[data-basket-like-name]");
      if (like) {
        e.preventDefault();
        const name = like.getAttribute("data-basket-like-name");
        if (name) {
          cycleVegLike(name);
          if (lastBasketSnapshot && lastBasketSnapshot.items.length) {
            basketOutputEl.innerHTML = buildBasketHtml({
              ok: true,
              items: lastBasketSnapshot.items,
              totalGrams: lastBasketSnapshot.totalGrams,
              target: lastBasketSnapshot.target,
            });
          }
          renderVegetableUserList();
        }
      }
    });
  }

  document.getElementById("btn-add-basket-to-shop").addEventListener("click", function () {
    appendBasketToShoppingList();
  });

  const btnBasketAddCustomVeg = document.getElementById("btn-basket-add-custom-veg");
  if (btnBasketAddCustomVeg) {
    btnBasketAddCustomVeg.addEventListener("click", function () {
      openBasketCustomVegDialog();
    });
  }
  const btnBasketCustomCancel = document.getElementById("btn-basket-custom-cancel");
  if (btnBasketCustomCancel) {
    btnBasketCustomCancel.addEventListener("click", function () {
      closeBasketCustomVegDialog();
    });
  }
  const basketCustomVegForm = document.getElementById("basket-custom-veg-form");
  if (basketCustomVegForm) {
    basketCustomVegForm.addEventListener("submit", function (e) {
      e.preventDefault();
      submitBasketCustomVegetable();
    });
  }
  const customVegFamilySel = document.getElementById("custom-veg-family");
  if (customVegFamilySel) {
    customVegFamilySel.addEventListener("change", syncBasketFamilyNewFieldVisibility);
  }
  const vegMonthsGrid = document.querySelector(".veg-months-grid");
  if (vegMonthsGrid) {
    vegMonthsGrid.addEventListener("change", function (e) {
      const t = e.target;
      if (!t || t.type !== "checkbox" || !t.id || t.id.indexOf("custom-veg-month-") !== 0) {
        return;
      }
      const lab = t.closest(".veg-month-chip");
      if (lab) lab.classList.toggle("veg-month-chip--on", t.checked);
    });
  }
  const customVegImageInput = document.getElementById("custom-veg-image-input");
  if (customVegImageInput) {
    customVegImageInput.addEventListener("change", function () {
      const f = customVegImageInput.files && customVegImageInput.files[0];
      if (!f) return;
      compressImageFile(
        f,
        function (url) {
          if (!url) {
            showToast("Image trop lourde ou invalide.");
            clearCustomVegImagePreview();
            return;
          }
          pendingCustomVegImageDataUrl = url;
          showCustomVegImagePreview(url);
        },
        {
          maxDim: VEG_CUSTOM_IMAGE_MAX_DIMENSION,
          maxChars: VEG_CUSTOM_IMAGE_MAX_DATA_URL_CHARS,
        }
      );
    });
  }
  const btnBasketCustomVegRemoveImage = document.getElementById("btn-basket-custom-veg-remove-image");
  if (btnBasketCustomVegRemoveImage) {
    btnBasketCustomVegRemoveImage.addEventListener("click", function () {
      clearCustomVegImagePreview();
    });
  }
  const vegetableCatalogLocalWrap = document.getElementById("vegetable-catalog-local-wrap");
  if (vegetableCatalogLocalWrap) {
    vegetableCatalogLocalWrap.addEventListener("click", function (e) {
      const likeBtn = e.target.closest("[data-veg-catalog-like]");
      if (likeBtn) {
        e.preventDefault();
        e.stopPropagation();
        const n = likeBtn.getAttribute("data-veg-catalog-like");
        if (n) {
          cycleVegLike(n);
          renderVegetableUserList();
          if (lastBasketSnapshot && lastBasketSnapshot.items.length && basketOutputEl) {
            basketOutputEl.innerHTML = buildBasketHtml({
              ok: true,
              items: lastBasketSnapshot.items,
              totalGrams: lastBasketSnapshot.totalGrams,
              target: lastBasketSnapshot.target,
            });
          }
        }
        return;
      }
      const btn = e.target.closest(".vegetable-catalog-local-remove");
      if (!btn) return;
      const id = btn.getAttribute("data-veg-user-id");
      if (id == null) return;
      removeVegetableUserById(id);
    });
  }

  if (basketRecipesHintEl) {
    basketRecipesHintEl.addEventListener("click", function (e) {
      const btn = e.target.closest(".basket-recipe-link");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-open-id"));
      if (Number.isNaN(id)) return;
      openRecipeDetailDialog(id);
    });
  }

  recipeSearchInput.addEventListener("input", function () {
    searchQuery = recipeSearchInput.value;
    renderCatalog();
  });

  document.getElementById("btn-clear-shopping-selection").addEventListener("click", function () {
    if (shoppingSelectionIds.size === 0) return;
    clearShoppingSelection();
    showToast("Sélection vidée");
  });

  document.getElementById("btn-clear-shopping-display").addEventListener("click", function () {
    if (document.getElementById("btn-clear-shopping-display").disabled) return;
    clearDisplayedShoppingList();
  });

  document.getElementById("btn-generate-from-bar").addEventListener("click", generateListFromSelection);

  document.getElementById("btn-idea-fav").addEventListener("click", function () {
    recipeDetailDialog.classList.remove("recipe-dialog--surprise");
    const favs = getFavoriteRecipes();
    if (favs.length === 0) {
      setIdeaFeedback(
        "Tu n’as pas encore de favoris.",
        true
      );
      return;
    }
    setIdeaFeedback("");
    openRandomRecipeFrom(favs, {});
  });

  document.getElementById("btn-idea-surprise").addEventListener("click", function () {
    if (recipes.length === 0) {
      setIdeaFeedback("Il me faut au moins une recette pour te surprendre.", true);
      return;
    }
    setIdeaFeedback("");
    openRandomRecipeFrom(recipes, { surprise: true });
  });

  document.getElementById("btn-new-recipe").addEventListener("click", function () {
    openRecipeFormDialog();
  });

  const btnExportAppData = document.getElementById("btn-export-app-data");
  if (btnExportAppData) {
    btnExportAppData.addEventListener("click", function (e) {
      e.preventDefault();
      exportAppDataFile();
    });
  }
  const btnImportAppData = document.getElementById("btn-import-app-data");
  const appDataImportFileEl = document.getElementById("app-data-import-file");
  if (btnImportAppData && appDataImportFileEl) {
    btnImportAppData.addEventListener("click", function (e) {
      e.preventDefault();
      appDataImportFileEl.click();
    });
  }
  if (appDataImportFileEl) {
    appDataImportFileEl.addEventListener("change", function (e) {
      const f = e.target.files && e.target.files[0];
      if (f) handleAppDataImportFile(f);
    });
  }

  document.getElementById("btn-close-recipe-form").addEventListener("click", function () {
    closeRecipeFormDialog();
  });

  document.getElementById("btn-add-ingredient").addEventListener("click", function () {
    addIngredientRow();
  });

  document.getElementById("btn-save-recipe").addEventListener("click", function () {
    const data = readRecipeFromForm();
    if (!data.name) {
      alert("Indique un nom de recette.");
      return;
    }
    if (data.ingredients.length === 0) {
      alert("Ajoute au moins un ingrédient avec un nom.");
      return;
    }

    let imageDataUrl = null;
    if (editingRecipeId != null) {
      const existing = recipes.find(function (x) {
        return x.id === editingRecipeId;
      });
      if (!existing) return;
      if (recipeFormImageRemoved) {
        imageDataUrl = null;
      } else if (recipeFormImagePending) {
        imageDataUrl = recipeFormImagePending;
      } else {
        imageDataUrl = existing.imageDataUrl || null;
      }
    } else {
      imageDataUrl = recipeFormImagePending || null;
    }

    const wasEditing = editingRecipeId != null;

    if (wasEditing) {
      const r = recipes.find(function (x) {
        return x.id === editingRecipeId;
      });
      if (!r) return;
      r.name = data.name;
      r.ingredients = data.ingredients;
      r.instructions = data.instructions;
      r.portions = data.portions;
      r.prepTimeMinutes = data.prepTimeMinutes;
      r.category = data.category;
      r.notes = data.notes;
      r.imageDataUrl = imageDataUrl;
    } else {
      recipes.push({
        id: nextId++,
        name: data.name,
        ingredients: data.ingredients,
        instructions: data.instructions,
        portions: data.portions,
        prepTimeMinutes: data.prepTimeMinutes,
        category: data.category,
        notes: data.notes,
        favorite: false,
        imageDataUrl: imageDataUrl,
      });
    }

    saveState();
    closeRecipeFormDialog();
    renderCatalog();
    renderShoppingBar();
    clearShoppingUi();
    refreshOpenDetailIfNeeded();
    showToast(wasEditing ? "Recette mise à jour" : "Recette enregistrée");
  });

  document.getElementById("recipe-photo-input").addEventListener("change", function (e) {
    const t = e.target;
    const f = t.files && t.files[0];
    if (!f) return;
    compressImageFile(f, function (url) {
      if (url) {
        recipeFormImagePending = url;
        recipeFormImageRemoved = false;
        showRecipePhotoPreview(url);
      } else {
        showToast("Image non prise en charge ou trop lourde.");
        t.value = "";
      }
    });
  });

  document.getElementById("btn-remove-recipe-photo").addEventListener("click", function () {
    recipeFormImagePending = null;
    recipeFormImageRemoved = true;
    const els = getRecipePhotoPreviewEls();
    if (els.input) els.input.value = "";
    hideRecipePhotoPreview();
  });

  recipesListEl.addEventListener("click", function (e) {
    const shopBtn = e.target.closest("[data-shop-toggle]");
    if (shopBtn && recipesListEl.contains(shopBtn)) {
      e.preventDefault();
      e.stopPropagation();
      const id = Number(shopBtn.getAttribute("data-shop-toggle"));
      if (Number.isNaN(id)) return;
      toggleShoppingRecipe(id);
      return;
    }

    const favBtn = e.target.closest("[data-fav-id]");
    if (favBtn && recipesListEl.contains(favBtn)) {
      e.preventDefault();
      e.stopPropagation();
      const id = Number(favBtn.getAttribute("data-fav-id"));
      if (Number.isNaN(id)) return;
      toggleFavorite(id);
      renderCatalog();
      refreshOpenDetailIfNeeded();
      return;
    }

    const del = e.target.closest(".btn-delete-recipe");
    if (del && recipesListEl.contains(del)) {
      e.preventDefault();
      const id = Number(del.getAttribute("data-id"));
      if (Number.isNaN(id)) return;
      if (!confirm("Supprimer cette recette ?")) return;
      deleteRecipeById(id);
      return;
    }

    const openBtn = e.target.closest(".recipe-tile__open");
    if (openBtn && recipesListEl.contains(openBtn)) {
      recipeDetailDialog.classList.remove("recipe-dialog--surprise");
      const id = Number(openBtn.getAttribute("data-open-id"));
      if (!Number.isNaN(id)) openRecipeDetailDialog(id);
    }
  });

  recipeDetailBody.addEventListener("click", function (e) {
    const editBtn = e.target.closest(".btn-edit-recipe");
    if (editBtn) {
      const id = Number(editBtn.getAttribute("data-edit-id"));
      if (Number.isNaN(id)) return;
      openRecipeEditForm(id);
      return;
    }

    const addShop = e.target.closest(".btn-add-shopping");
    if (addShop) {
      const id = Number(addShop.getAttribute("data-add-shop-id"));
      if (Number.isNaN(id)) return;
      toggleShoppingRecipe(id);
      return;
    }

    const favDetail = e.target.closest("[data-fav-detail-id]");
    if (favDetail) {
      const id = Number(favDetail.getAttribute("data-fav-detail-id"));
      if (Number.isNaN(id)) return;
      toggleFavorite(id);
      renderCatalog();
      refreshOpenDetailIfNeeded();
      return;
    }

    const del = e.target.closest(".btn-delete-recipe-detail");
    if (!del) return;
    const id = Number(del.getAttribute("data-id"));
    if (Number.isNaN(id)) return;
    if (!confirm("Supprimer cette recette ?")) return;
    deleteRecipeById(id);
  });

  recipeDetailDialog.addEventListener("click", function (e) {
    if (e.target === recipeDetailDialog) {
      closeRecipeDetailDialog();
    }
  });

  recipeDetailDialog.addEventListener("close", function () {
    unlockPageScroll();
    openDetailRecipeId = null;
  });

  document.getElementById("recipe-detail-close").addEventListener("click", function () {
    closeRecipeDetailDialog();
  });

  btnCopy.addEventListener("click", function () {
    if (!lastShoppingListText) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastShoppingListText).then(
        function () {
          shoppingPlaceholderEl.textContent = "";
          showToast("Liste copiée");
        },
        function () {
          fallbackCopy(lastShoppingListText);
        }
      );
    } else {
      fallbackCopy(lastShoppingListText);
    }
  });

  if (recipeFormDialog) {
    recipeFormDialog.addEventListener("click", function (e) {
      if (e.target === recipeFormDialog) closeRecipeFormDialog();
    });
    recipeFormDialog.addEventListener("close", function () {
      unlockPageScroll();
      resetRecipeForm();
      const btn = document.getElementById("btn-new-recipe");
      if (btn) btn.focus();
    });
  }
}

function initDom() {
  ingredientsContainer = document.getElementById("ingredients-container");
  recipesListEl = document.getElementById("recipes-list");
  recipesEmptyEl = document.getElementById("recipes-empty");
  recipesNoResultsEl = document.getElementById("recipes-no-results");
  recipeFormDialog = document.getElementById("recipe-form-dialog");
  shoppingResultEl = document.getElementById("shopping-result");
  shoppingPlaceholderEl = document.getElementById("shopping-placeholder");
  ideaFeedbackEl = document.getElementById("idea-feedback");
  recipeSearchInput = document.getElementById("recipe-search");
  btnCopy = document.getElementById("btn-copy");
  tabRecipes = document.getElementById("tab-recipes");
  tabShop = document.getElementById("tab-shop");
  tabBasket = document.getElementById("tab-basket");
  panelRecipes = document.getElementById("panel-recipes");
  panelShop = document.getElementById("panel-shop");
  panelBasket = document.getElementById("panel-basket");
  basketOutputEl = document.getElementById("basket-output");
  basketMonthHintEl = document.getElementById("basket-month-hint");
  basketRecipesHintEl = document.getElementById("basket-recipes-hint");
  basketEmptyPlaceholderEl = document.getElementById("basket-empty-placeholder");
  recipeDetailDialog = document.getElementById("recipe-detail-dialog");
  recipeDetailBody = document.getElementById("recipe-detail-body");
  shoppingBarEl = document.getElementById("shopping-selection-bar");
  shoppingCountLabelEl = document.getElementById("shopping-count-label");
  updateBasketMonthHint();
  syncBasketEmptyPlaceholder();
}

async function init() {
  initDom();
  migrateLegacyDataIfNeeded();
  await bootstrapVegetableCatalog();
  bindEvents();

  renderCatalog();
  renderShoppingBar();
  renderVegetableUserList();
  setTab("recipes");
  closeRecipeFormDialog();
  syncShopPanelUi();
  updateSavePanelUi();
}

/**
 * PWA : enregistre le service worker (cache statique, hors ligne pour l’UI).
 * N’affecte pas localStorage. Nécessite HTTPS ou localhost (pas file://).
 */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("service-worker.js").catch(function () {
      /* échec silencieux : file://, navigateur ancien, etc. */
    });
  });
}

init().catch(function () {
  showToast("Erreur au chargement du catalogue légumes.");
});
registerServiceWorker();
