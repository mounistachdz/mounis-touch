// Mouni's Touch 2.7.6 — R49 Smart Experience & Product Management.
// Google Sheets, panier commun, thèmes Jour/Nuit, identité visuelle et QR interne Admin.
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz62MovUC4iSmK3GQuQhjxeVxWp3Vm6nnAH4ofek8gFkDyUvylTCIBUkDnQXztXlIuO/exec";
const MIN_ORDER_QTY = 15;
const CART_STORAGE_KEY = "mounis_touch_cart_v5";
const LEGACY_CART_STORAGE_KEY = "mounis_touch_cart_v4";
const CART_VARIANT_SEPARATOR = "::variant::";
const CART_ADDON_SEPARATOR = "::supplements::";
const FAVORITES_STORAGE_KEY = "mounis_touch_favorites_v1";
const STOREFRONT_THEME_STORAGE_KEY = "mounis_touch_theme_v1";
const STOREFRONT_CACHE_KEY = "mounis_touch_public_catalog_cache_r49";
const STOREFRONT_CACHE_TTL = 60 * 1000; // render a recent session snapshot immediately, then always refresh from Apps Script

let products = [];
let formulas = [];
let publicReviews = [];
let promotions = [];
let storefrontCategories = [];
let appliedPromotionId = "";
let activePromotionProductFilter = null;
let digitalMenus = [];
let socialLinks = {instagram:"", tiktok:"", facebook:""};
let storefrontConfig = {deliveryFee:null};
let confirmedReceiptOrder = null;
let branding = {logoUrl:"", faviconUrl:"", heroImage:"", categoryImages:{savory:"",sweet:"",events:""}};
let catalogLoaded = false;
let lang = "fr";
let cart = loadStoredObject(CART_STORAGE_KEY, {});
let favorites = new Set(loadStoredArray(FAVORITES_STORAGE_KEY));
let activeFormulaCat = "all";
let selectedDigitalMenuId = "";
let activeStorefrontPage = "products";
let activeProductBrowseCategory = "savory";
let productBrowseDataVersion = 0;
let productBrowseRenderSignature = "";
let productBrowseRenderItems = [];
let productBrowseRenderedCount = 0;
let productBrowseObserver = null;
let productBrowseLastBatchSize = 0;
let favoritesOnly = false;
let sortMode = "featured";
let modalQty = MIN_ORDER_QTY;
let selectedProduct = null;
let selectedVariantId = "";
let selectedSupplementIds = [];
let pendingOrderDraft = null;
let pendingQuoteRequest = null;
let submittingQuoteRequest = false;
let submittingOrder = false;
let pendingDigitalPackQueue = null;
let pendingDigitalPackWaitingId = "";
const LOCAL_PREVIEW = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

const translations = {
  fr: {
    shop:"Catalogue", catalogue:"Catalogue", custom:"Devis personnalisé", basket:"Panier",
    eyebrow:"FAIT AVEC AMOUR • PENSÉ AVEC CRÉATIVITÉ",
    heroTitle:"La gourmandise<br><em>pour vos plus beaux moments.</em>",
    heroText:"Des créations salées et sucrées préparées avec soin.",
    discover:"Découvrir nos produits", browseCategories:"PARCOURIR PAR CATÉGORIE", chooseUniverse:"Choisissez votre univers gourmand", ourSelection:"NOTRE SÉLECTION", shopTitle:"Catalogue",
    shopSub:"Une touche de douceur pour chaque envie.", all:"Tout", sweet:"Sucré", savory:"Salé",
    events:"Gâteaux", madeForYou:"IMAGINÉ POUR VOUS", customTitle:"Une envie particulière ?",
    customText:"Décrivez-nous votre idée, la date et l'occasion. Nous prendrons contact avec vous pour en discuter.",
    personalize:"Demander un devis personnalisé", yourProject:"VOTRE PROJET", orderTitle:"Demander un devis personnalisé",
    yourName:"Votre nom", phone:"Téléphone", date:"Date souhaitée", occasion:"Occasion",
    details:"Votre idée / détails", sendRequest:"Continuer", waNote:"Votre commande sera enregistrée directement sur le site.",
    yourBasket:"Votre panier", estimatedTotal:"Total estimé", notes:"Remarques", checkoutLabel:"Passer la commande",
    priceNote:"Prix et disponibilité à confirmer.", detailsBtn:"Voir détails", add:"Ajouter au panier",
    priceOnQuote:"Sur devis", empty:"Votre panier est vide pour le moment.", quantity:"Quantité",
    remove:"Retirer", description:"Description", selectPack:"Sélectionner le pack", packContains:"Articles inclus dans ce pack",
    availabilityChecking:"Vérification de la disponibilité…", availabilityLimited:"Limité — Dernières places.",
    availabilityFull:"Complet — Merci de choisir une autre date.", availabilityBlocked:"Indisponible — Merci de choisir une autre date.",
    availabilityError:"Disponibilité momentanément indisponible. Réessayez."
  },
  ar: {
    shop:"الكتالوج", catalogue:"الكتالوج", custom:"طلب مخصص", basket:"السلة", eyebrow:"صُنع بحب • بإبداع",
    heroTitle:"متعة المذاق<br><em>لأجمل لحظاتكم.</em>",
    heroText:"إبداعات مالحة وحلوة محضّرة بعناية.",
    discover:"اكتشفوا منتجاتنا", browseCategories:"تصفح حسب الفئة", chooseUniverse:"اختر مجموعتك المفضلة", ourSelection:"اختياراتنا", shopTitle:"الكتالوج",
    shopSub:"لمسة من الحلاوة لكل رغبة.", all:"الكل", sweet:"حلو", savory:"مالح", events:"كعكات",
    madeForYou:"صُمّم لكم", customTitle:"لديكم فكرة خاصة؟",
    customText:"أخبرونا عن فكرتكم والتاريخ والمناسبة، وسنتواصل معكم للتفاصيل.",
    personalize:"طلب عرض سعر مخصص", yourProject:"مشروعكم", orderTitle:"طلب عرض سعر مخصص",
    yourName:"الاسم", phone:"الهاتف", date:"التاريخ المطلوب", occasion:"المناسبة",
    details:"الفكرة والتفاصيل", sendRequest:"متابعة", waNote:"سيتم تسجيل طلبكم مباشرة على الموقع.",
    yourBasket:"سلتكم", estimatedTotal:"المجموع التقديري", notes:"ملاحظات", checkoutLabel:"إتمام الطلب",
    priceNote:"السعر والتوفر يحتاجان إلى تأكيد.", detailsBtn:"التفاصيل", add:"أضف إلى السلة",
    priceOnQuote:"حسب الطلب", empty:"سلتكم فارغة حاليا.", quantity:"الكمية", remove:"حذف", description:"الوصف",
    selectPack:"اختيار الباقة", packContains:"المنتجات الموجودة في هذه الباقة",
    availabilityChecking:"جارٍ التحقق من التوفر…", availabilityLimited:"أماكن محدودة — بقيت أماكن قليلة.",
    availabilityFull:"مكتمل — يرجى اختيار تاريخ آخر.", availabilityBlocked:"غير متاح — يرجى اختيار تاريخ آخر.",
    availabilityError:"تعذر التحقق من التوفر مؤقتًا. يرجى المحاولة مجددًا."
  }
};

const $ = selector => document.querySelector(selector);
const money = value => value === null || value === undefined || value === "" ? "Sur devis" : Number(value || 0).toLocaleString("fr-FR") + " DA";
function minOrderQuantity(product) {
  const value = Number(product?.minQty);
  return Number.isInteger(value) && value > 0 ? value : (product?.isFormula ? 1 : MIN_ORDER_QTY);
}
function orderQuantityStep(product) {
  const value = Number(product?.quantityStep);
  return Number.isInteger(value) && value > 0 ? value : 1;
}
function normalizeOrderQuantity(value, product) {
  const minimum = minOrderQuantity(product);
  const step = orderQuantityStep(product);
  const numeric = Math.max(minimum, Math.floor(Number(value) || minimum));
  return minimum + Math.ceil((numeric - minimum) / step) * step;
}

function loadStoredObject(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
  } catch (_) { return fallback; }
}
function loadStoredArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.map(String) : [];
  } catch (_) { return []; }
}
function persistCart() {
  try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch (_) {}
}
function persistFavorites() {
  try { localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favorites])); } catch (_) {}
}

// Thème Jour / Nuit : choix mémorisé localement sur cet appareil.
function syncStorefrontThemeButton(button, selected) {
  const target = selected === "night" ? "day" : "night";
  const label = target === "night" ? "Activer le mode nuit" : "Activer le mode jour";
  button.innerHTML = `<span aria-hidden="true">${target === "night" ? "☾" : "☀"}</span>`;
  button.setAttribute("aria-label", label);
  button.setAttribute("title", label);
  button.setAttribute("aria-pressed", selected === "night" ? "true" : "false");
}
function applyStorefrontTheme(theme, persist = true) {
  const selected = theme === "night" ? "night" : "day";
  document.body.dataset.theme = selected;
  document.querySelectorAll("[data-storefront-theme-toggle]").forEach(button => syncStorefrontThemeButton(button, selected));
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", selected === "night" ? "#19151d" : "#f4eeeb");
  if (persist) {
    try { localStorage.setItem(STOREFRONT_THEME_STORAGE_KEY, selected); } catch (_) {}
  }
}
function initializeStorefrontTheme() {
  let saved = "day";
  try { saved = localStorage.getItem(STOREFRONT_THEME_STORAGE_KEY) || "day"; } catch (_) {}
  applyStorefrontTheme(saved, false);
  document.querySelectorAll("[data-storefront-theme-toggle]").forEach(button => {
    button.addEventListener("click", () => applyStorefrontTheme(document.body.dataset.theme === "night" ? "day" : "night"));
  });
}

function t(key) { return translations[lang][key] || key; }
function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[char]));
}
function safeImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch (_) { return ""; }
}
function optimizedCloudinaryImage(value, width = 640) {
  const safe = safeImageUrl(value);
  if (!safe) return "";
  try {
    const url = new URL(safe);
    if (!/(^|\.)res\.cloudinary\.com$/i.test(url.hostname)) return safe;
    const match = url.pathname.match(/^\/([^/]+)\/image\/upload\/(.+)$/i);
    if (!match) return safe;
    const pathAfterUpload = match[2];
    const firstSegment = pathAfterUpload.split("/")[0];
    // Do not stack a second transform when the stored URL already starts with one.
    if (/^(?:[a-z]{1,3}_[^/]+)(?:,[a-z]{1,3}_[^/]+)*$/i.test(firstSegment)) return safe;
    const boundedWidth = Math.max(160, Math.min(1600, Math.round(Number(width) || 640)));
    url.pathname = `/${match[1]}/image/upload/f_auto,q_auto,w_${boundedWidth},c_limit/${pathAfterUpload}`;
    return url.href;
  } catch (_) { return safe; }
}
function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function categoryInfo(value, label = "") {
  const normalized = normalizeText(value);
  if (normalized === "sweet" || normalized.startsWith("sucr")) return {cat:"sweet", emoji:"🧁", tag:"Sucrées"};
  if (normalized === "savory" || normalized.startsWith("sal")) return {cat:"savory", emoji:"🥐", tag:"Salées"};
  if (normalized === "events" || normalized.startsWith("event") || normalized.startsWith("even") || normalized.startsWith("gateau")) return {cat:"events", emoji:"🎂", tag:"Gâteaux"};
  const key = normalized.replace(/[^a-z0-9]/g, "") || "other";
  const category = (storefrontCategories || []).find(item => String(item.key) === key);
  return {cat:key, emoji:"✨", tag:String(label || category?.label || value || "Autres")};
}
function showCatalogStatus(message, kind = "info") {
  const element = $("#productStatus");
  if (!element) return;
  element.textContent = message || "";
  element.className = "catalog-status " + kind;
  element.hidden = !message;
}
function productMatchesSearch(product, query) {
  if (!query) return true;
  const haystack = normalizeText([product.name, product.desc, product.tag, ...productVariants(product).map(v => v.name), ...productSupplements(product).map(v => v.name)].join(" "));
  return haystack.includes(normalizeText(query));
}
function formulaCategoryKey(value, fallbackText = "") {
  const v = normalizeText(value);
  const combined = v || normalizeText(fallbackText);
  if (combined === "savory" || combined.includes("sal")) return "savory";
  if (combined === "sweet" || combined.includes("sucr")) return "sweet";
  if (combined === "cakes" || combined.includes("gateau") || combined.includes("cake")) return "cakes";
  if (combined === "mixed" || combined.includes("mix")) return "mixed";
  return "other";
}
function formulaCategoryLabel(value) {
  return ({savory:"Box salée", sweet:"Box sucrée", cakes:"Gâteaux", mixed:"Box mixte", other:"Formule"})[formulaCategoryKey(value)];
}
function visibleProducts() {
  const query = $("#productSearch")?.value || "";
  let list = products.filter(product => product.isFormula);
  if (activeFormulaCat !== "all") list = list.filter(product => product.formulaCategory === activeFormulaCat);
  list = list.filter(product => productMatchesSearch(product, query));
  if (favoritesOnly) list = list.filter(product => favorites.has(String(product.id)));
  if (sortMode === "name") list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  if (sortMode === "priceAsc") list.sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
  if (sortMode === "priceDesc") list.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  if (sortMode === "bestSelling") list.sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0) || Number(!!b.featured) - Number(!!a.featured));
  if (sortMode === "featured") list.sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  return list;
}
function activePromotions() {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  return promotions.filter(p => p.active && (!p.startDate || p.startDate <= today) && (!p.endDate || p.endDate >= today));
}
function promotionIncludesProduct(promotion, productOrId) {
  const productId = String(typeof productOrId === "object" ? productOrId?.id : productOrId || "");
  if (!promotion || !productId || !Array.isArray(promotion.productIds)) return false;
  return promotion.productIds.some(id => String(id) === productId);
}
// When no campaign is manually selected, each product receives only the
// automatic campaign that explicitly contains its own product ID.
function promotionForProduct(product) {
  const active = activePromotions();
  if (appliedPromotionId) {
    const selected = active.find(p => String(p.id) === String(appliedPromotionId)) || null;
    return selected && promotionIncludesProduct(selected, product) ? selected : null;
  }
  return active.find(p => !String(p.code || "").trim() && promotionIncludesProduct(p, product)) || null;
}
function productVariants(product) {
  return Array.isArray(product?.variants) ? product.variants.filter(v => v && v.name) : [];
}
function productSupplements(product) {
  return Array.isArray(product?.supplements) ? product.supplements.filter(v => v && v.name) : [];
}
function findVariant(product, variantId) {
  return productVariants(product).find(v => String(v.id) === String(variantId || "")) || null;
}
function findSupplement(product, supplementId) {
  return productSupplements(product).find(v => String(v.id) === String(supplementId || "")) || null;
}
function selectedSupplements(product, supplementIds = []) {
  return [...new Set((supplementIds || []).map(String))].map(id => findSupplement(product, id)).filter(Boolean);
}
function effectivePrice(product, variant = null, supplementIds = []) {
  if (product?.price === null || product?.price === undefined) return null;
  const supplementsTotal = selectedSupplements(product, supplementIds).reduce((sum, item) => sum + Number(item.surcharge || 0), 0);
  const original = Number(product.price) + Number(variant?.surcharge || 0) + supplementsTotal;
  const promo = promotionForProduct(product);
  if (!promo) return original;
  const discount = promo.type === "percent" ? original * Number(promo.value || 0) / 100 : Number(promo.value || 0);
  return Math.max(0, Math.round((original - discount) * 100) / 100);
}
function priceMarkup(product) {
  const variants = productVariants(product);
  const baseVariant = variants[0] || null;
  const price = effectivePrice(product, baseVariant, []);
  const original = product.price === null || product.price === undefined ? null : Number(product.price) + Number(baseVariant?.surcharge || 0);
  const prefix = variants.length > 0 || productSupplements(product).length ? "À partir de " : "";
  if (price === null) return `<span class="price">${t("priceOnQuote")}</span>`;
  if (original !== null && price < original) {
    return `<span class="price price-discount">${prefix}<del>${money(original)}</del><b>${money(price)}</b></span>`;
  }
  return `<span class="price">${prefix}${money(price)}</span>`;
}
function cartKey(product, variantId = "", supplementIds = []) {
  let key = String(product.id);
  if (productVariants(product).length) key += CART_VARIANT_SEPARATOR + (variantId || productVariants(product)[0].id);
  const extras = [...new Set((supplementIds || []).map(String))].sort();
  if (extras.length) key += CART_ADDON_SEPARATOR + extras.join(",");
  return key;
}
function splitCartKey(key) {
  const text = String(key);
  const variantIndex = text.indexOf(CART_VARIANT_SEPARATOR);
  const addonIndex = text.indexOf(CART_ADDON_SEPARATOR);
  const separators = [variantIndex, addonIndex].filter(index => index >= 0);
  const firstIndex = separators.length ? Math.min(...separators) : -1;
  const productId = firstIndex < 0 ? text : text.slice(0, firstIndex);
  let variantId = "";
  if (variantIndex >= 0) {
    const start = variantIndex + CART_VARIANT_SEPARATOR.length;
    const end = addonIndex > variantIndex ? addonIndex : text.length;
    variantId = text.slice(start, end);
  }
  const supplementIds = addonIndex >= 0 ? text.slice(addonIndex + CART_ADDON_SEPARATOR.length).split(",").filter(Boolean) : [];
  return {productId, variantId, supplementIds};
}
function cartProduct(key) {
  const parts = splitCartKey(key);
  const product = products.find(p => String(p.id) === parts.productId);
  return {product, variant: product ? findVariant(product, parts.variantId) : null, supplements: product ? selectedSupplements(product, parts.supplementIds) : [], supplementIds: parts.supplementIds};
}
function productIsNew(product, days = 14) {
  const raw = String(product?.createdAt || '').trim();
  if (!raw) return false;
  const created = Date.parse(raw);
  if (!Number.isFinite(created)) return false;
  const age = Date.now() - created;
  return age >= -5 * 60 * 1000 && age <= days * 24 * 60 * 60 * 1000;
}

function productCardMarkup(product, compact = false, quickOrder = false) {
  const image = optimizedCloudinaryImage(product.image, compact ? 520 : 640);
  const id = escapeHtml(product.id);
  const isFavorite = favorites.has(String(product.id));
  const tag = product.popular ? "Populaire" : (product.featured ? "Coup de cœur" : (productIsNew(product) ? "Nouveau" : (product.tag || "Mouni's Touch")));
  const minimum = minOrderQuantity(product);
  const step = orderQuantityStep(product);
  const variants = productVariants(product);
  const supplements = productSupplements(product);
  const optionParts = [];
  if (variants.length) optionParts.push("Choix : " + variants.map(v => v.name).join(" · "));
  if (supplements.length) optionParts.push("Suppléments : " + supplements.map(v => v.name).join(" · "));
  const optionText = optionParts.length ? `<small class="product-variants-note">${escapeHtml(optionParts.join(" — "))}</small>` : "";
  const quickVariants = quickOrder
    ? `<div class="quick-order-meta"><strong>${variants.length ? "Choix principal <em>(obligatoire)</em>" : "Commande"}</strong><small>Minimum : ${minimum} pièces</small></div>${variants.length ? `<select class="quick-variant-select" data-card-variant aria-label="Choix principal pour ${escapeHtml(product.name)}" required><option value="">Choisir une option…</option>${variants.map(v => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)}${Number(v.surcharge || 0) ? ` (+${money(v.surcharge)})` : ""}</option>`).join("")}</select>` : ""}`
    : "";
  const quickControls = quickOrder
    ? `<div class="quick-order-controls"><div class="quick-quantity-control" aria-label="Quantité"><button type="button" data-card-qty-step="-1" aria-label="Diminuer la quantité">−</button><output data-card-quantity>${minimum}</output><button type="button" data-card-qty-step="1" aria-label="Augmenter la quantité">+</button></div><button class="quick-add-cart" type="button" data-quick-add-product="${id}">Ajouter au panier</button></div>${supplements.length ? `<button class="quick-details-link" type="button" data-product-id="${id}">Suppléments & détails</button>` : `<button class="quick-details-link" type="button" data-product-id="${id}">Détails</button>`}`
    : `<div class="product-actions"><button class="small-btn add-cart-btn" type="button" data-add-product="${id}">${product.isFormula ? "Sélectionner le pack" : "Ajouter"}</button><button class="details-link" type="button" data-product-id="${id}">Détails</button></div>`;
  return `<article class="product-card ${compact ? "product-card-compact" : ""} ${quickOrder ? "product-card-quick-order" : ""}" data-product-card-id="${id}" tabindex="0" aria-label="Voir ${escapeHtml(product.name)}">
    <div class="product-visual">
      ${!image ? `<span class="emoji">${product.emoji || "✨"}</span>` : ""}
      ${image ? `<img class="product-photo" data-product-id="${id}" role="button" tabindex="0" aria-label="Voir les détails de ${escapeHtml(product.name)}" src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async" onerror="this.remove()">` : ""}
      <small>${escapeHtml(tag)}</small>
      ${!compact ? `<button class="favorite-btn ${isFavorite ? "is-favorite" : ""}" type="button" data-favorite-id="${id}" aria-label="${isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}" aria-pressed="${isFavorite}">♡</button>` : ""}
    </div>
    <div class="product-info">
      <h3>${escapeHtml(product.name)}</h3>
      <p>${escapeHtml(product.desc || "")}</p>
      ${quickOrder ? "" : optionText}
      <div class="product-foot ${quickOrder ? "quick-product-foot" : ""}">
        <div class="product-price-block">${priceMarkup(product)}${quickOrder ? "" : `<small class="product-minimum">Minimum ${minimum} ${product.unitLabel === "formule" ? "formule(s)" : "pièces"}${step > 1 ? ` · par ${step}` : ""}</small>`}</div>
        ${quickOrder ? "" : quickControls}
      </div>
      ${quickOrder ? `<div class="quick-order-panel">${quickVariants}${quickControls}</div>` : ""}
    </div>
  </article>`;
}
function categoryPhotoProduct(categoryKey) {
  return products
    .filter(product => !product.isFormula && (categoryKey === "all" || product.cat === categoryKey) && safeImageUrl(product.image))
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))[0] || null;
}
function setHeroPhoto(element, product) {
  if (!element) return;
  const url = safeImageUrl(product?.image);
  const frame = element.closest(".hero-photo-card");
  if (!url) {
    element.removeAttribute("src");
    if (frame) frame.classList.add("is-empty");
    return;
  }
  element.alt = product?.name || "Création Mouni's Touch";
  element.src = url;
  element.onerror = () => { element.removeAttribute("src"); if (frame) frame.classList.add("is-empty"); };
  if (frame) frame.classList.remove("is-empty");
}
function renderHeroFoodShots() {
  const mainEl = $("#heroMainPhoto");
  const sweet = categoryPhotoProduct("sweet");
  const savory = categoryPhotoProduct("savory");
  const cakes = categoryPhotoProduct("events");
  const heroProduct = cakes || sweet || savory || products.find(product => !product.isFormula && safeImageUrl(product.image));
  const heroStage = $(".hero-photo-stage");
  if (mainEl) {
    const url = safeImageUrl(branding?.heroImage) || safeImageUrl(heroProduct?.image);
    if (url) {
      mainEl.src = url;
      mainEl.alt = branding?.heroImage ? "Accueil Mouni's Touch" : (heroProduct?.name || "Création gourmande Mouni's Touch");
      mainEl.classList.remove("is-unavailable");
      mainEl.onerror = () => { mainEl.removeAttribute("src"); mainEl.classList.add("is-unavailable"); heroStage?.classList.add("has-no-main-photo"); };
      heroStage?.classList.remove("has-no-main-photo");
    } else {
      mainEl.removeAttribute("src");
      mainEl.classList.add("is-unavailable");
      heroStage?.classList.add("has-no-main-photo");
    }
  }
  setHeroPhoto($("#heroSweetPhoto"), sweet);
  setHeroPhoto($("#heroSavoryPhoto"), savory);
}

function renderFeaturedProducts() {
  const section = $("#homeFeaturedProductsSection"), grid = $("#homeFeaturedProducts");
  if (section && grid) {
    const featured = products.filter(product => product.featured && safeImageUrl(product.image));
    section.classList.toggle("hidden", !featured.length);
    grid.innerHTML = featured.slice(0, 4).map(product => productCardMarkup(product, true)).join("");
  }
  renderPopularProducts();
  renderHomeCombos();
  updateHomeQuickBrowse();
}
function renderPopularProducts() {
  const section = $("#homePopularProductsSection"), grid = $("#homePopularProducts");
  if (!section || !grid) return;
  // « Populaire (manuel) » is the only source for this collection.
  // Disabling the option in Admin must hide the section even when products have sales.
  const popular = products
    .filter(product => product.popular === true && safeImageUrl(product.image))
    .sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0))
    .slice(0, 4);
  section.classList.toggle("hidden", popular.length === 0);
  grid.innerHTML = popular.map(product => productCardMarkup(product, true)).join("");
}
function renderHomeCombos() {
  const section = $("#homeCombosSection");
  const formulaGrid = $("#homeComboGrid");
  const digitalSection = $("#homeDigitalSelectionsSection");
  const digitalGrid = $("#homeDigitalMenuGrid");
  if (!section || !formulaGrid || !digitalSection || !digitalGrid) return;

  const homeFormulas = products
    .filter(product => product.isFormula)
    .sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0))
    .slice(0, 4);
  formulaGrid.innerHTML = homeFormulas.map(product => productCardMarkup(product, true)).join("");
  section.classList.toggle("hidden", !homeFormulas.length);
  formulaGrid.classList.toggle("hidden", !homeFormulas.length);
  section.querySelectorAll('.home-combos-links a[href="#menus-formules"]').forEach(link => {
    link.classList.toggle("hidden", !homeFormulas.length);
  });

  const menus = (Array.isArray(digitalMenus) ? digitalMenus : []).slice(0, 3);
  digitalGrid.innerHTML = menus.map(menu => {
    const image = safeImageUrl(menu.image) || safeImageUrl(homeFormulas[0]?.image) || safeImageUrl(products.find(product => safeImageUrl(product.image))?.image);
    const count = Array.isArray(menu.items) ? menu.items.length : 0;
    return `<article class="home-digital-menu-card">${image ? `<div class="home-digital-menu-photo"><img src="${escapeHtml(image)}" alt="" loading="lazy"></div>` : `<div class="home-digital-menu-photo home-digital-menu-fallback">▣</div>`}<div class="home-digital-menu-copy"><span class="eyebrow">MENU DIGITAL</span><h3>${escapeHtml(menu.title || "Pack gourmand")}</h3><p>${escapeHtml(menu.subtitle || menu.description || "Une sélection prête à commander.")}</p><small>${count} article(s)</small><button type="button" class="small-btn" data-open-home-digital-menu="${escapeHtml(menu.id || "")}">Sélectionner le pack</button></div></article>`;
  }).join("");
  digitalSection.classList.toggle("hidden", !menus.length);
  digitalGrid.classList.toggle("hidden", !menus.length);
}
function syncStorefrontSidebarAvailability() {
  const availability = {
    popular: !!document.querySelector("#homePopularProductsSection:not(.hidden)"),
    offers: !!document.querySelector("#homeOfferSection:not(.hidden)"),
    combos: !!document.querySelector("#homeCombosSection:not(.hidden)")
  };
  Object.entries(availability).forEach(([key, visible]) => {
    document.querySelectorAll(`[data-nav-key="${key}"]`).forEach(link => link.classList.toggle("hidden", !visible));
  });
}

function updateHomeQuickBrowse() {
  const quick = $("#homeQuickBrowse");
  if (!quick) return;
  const sectionFor = {
    homePopularProductsSection: $("#homePopularProductsSection"),
    homeFeaturedProductsSection: $("#homeFeaturedProductsSection"),
    homeOfferSection: $("#homeOfferSection"),
    homeCombosSection: $("#homeCombosSection")
  };
  quick.querySelectorAll("[data-home-jump]").forEach(button => {
    const target = sectionFor[button.dataset.homeJump];
    button.classList.toggle("hidden", !target || target.classList.contains("hidden"));
  });
  const digitalButton = quick.querySelector('[data-home-page="digital"]');
  if (digitalButton) digitalButton.classList.toggle("hidden", !Array.isArray(digitalMenus) || !digitalMenus.length);
  syncStorefrontSidebarAvailability();
}
function renderProducts() {
  const grid = $("#productGrid");
  if (!grid) return;
  if (!catalogLoaded) { grid.innerHTML = ""; return; }
  const list = visibleProducts();
  if (!list.length) {
    const message = favoritesOnly ? "Aucun favori pour le moment." : (activeFormulaCat === "all" ? "Aucune formule disponible pour le moment." : "Aucune formule dans cette catégorie pour le moment.");
    grid.innerHTML = `<div class="empty catalog-empty">${escapeHtml(message)}</div>`;
    return;
  }
  grid.innerHTML = list.map(product => productCardMarkup(product)).join("");
}

const PRODUCT_BROWSE_CATEGORIES = [
  {key:"all", buttonLabel:"Tout", label:"Toutes nos créations", eyebrow:"TOUTES NOS CRÉATIONS"},
  {key:"savory", buttonLabel:"Salées", label:"Nos créations salées", eyebrow:"NOS CRÉATIONS SALÉES"},
  {key:"sweet", buttonLabel:"Sucrées", label:"Nos créations sucrées", eyebrow:"NOS CRÉATIONS SUCRÉES"},
  {key:"events", buttonLabel:"Gâteaux", label:"Nos gâteaux", eyebrow:"NOS GÂTEAUX"}
];
function productBrowseCategories() {
  // Keep the four standard choices first, then expose every custom category
  // published by Apps Script. The key normalization matches normalizeHeader_()
  // in Code.gs so the category button and product.cat always use the same key.
  const availableKeys = new Set((Array.isArray(products) ? products : []).filter(product => !product.isFormula).map(product => String(product.cat || '')));
  const result = PRODUCT_BROWSE_CATEGORIES.filter(category => category.key === 'all' || availableKeys.has(category.key));
  const known = new Set(result.map(category => category.key));
  (Array.isArray(storefrontCategories) ? storefrontCategories : []).forEach(item => {
    const rawKey = String(item?.key || "").trim();
    const key = normalizeText(rawKey).replace(/[^a-z0-9]/g, "");
    const label = String(item?.label || rawKey).trim();
    if (!key || !label || known.has(key) || key === "all" || !availableKeys.has(key)) return;
    known.add(key);
    result.push({
      key,
      buttonLabel:label,
      label:`Nos créations ${label.toLocaleLowerCase("fr-FR")}`,
      eyebrow:`NOS CRÉATIONS ${label.toLocaleUpperCase("fr-FR")}`
    });
  });
  return result;
}
function productBrowseItems(category = "savory") {
  const query = $("#productBrowseSearch")?.value || "";
  let items = products.filter(product => !product.isFormula && (category === "all" || product.cat === category) && productMatchesSearch(product, query));
  if (Array.isArray(activePromotionProductFilter)) {
    const selectedIds = new Set(activePromotionProductFilter.map(String));
    items = items.filter(product => selectedIds.has(String(product.id)));
  }
  if (sortMode === "name") items.sort((a,b) => a.name.localeCompare(b.name,"fr"));
  if (sortMode === "priceAsc") items.sort((a,b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
  if (sortMode === "priceDesc") items.sort((a,b) => (b.price ?? -1) - (a.price ?? -1));
  if (sortMode === "bestSelling") items.sort((a,b) => Number(b.salesCount||0) - Number(a.salesCount||0) || Number(!!b.featured)-Number(!!a.featured));
  if (sortMode === "featured") items.sort((a,b) => Number(!!b.featured)-Number(!!a.featured));
  return items;
}
function productCategoryButtonMarkup(category) {
  const photoProduct = categoryPhotoProduct(category.key);
  const selectedCategoryPhoto = optimizedCloudinaryImage(branding?.categoryImages?.[category.key], 240);
  const photo = selectedCategoryPhoto || optimizedCloudinaryImage(photoProduct?.image, 240);
  const icons = {all:"🍽️", savory:"🥐", sweet:"🧁", events:"🎂", other:"✨"};
  const imageMarkup = photo
    ? `<img src="${escapeHtml(photo)}" alt="" loading="lazy" onerror="this.remove();this.closest('.category-choice-media')?.classList.add('is-empty')">`
    : `<span class="category-choice-fallback" aria-hidden="true">${icons[category.key] || "✨"}</span>`;
  const active = category.key === activeProductBrowseCategory;
  return `<button type="button" class="product-category-choice${active ? " active" : ""}" data-select-product-category="${escapeHtml(category.key)}" aria-label="Afficher ${escapeHtml(category.label)}" aria-pressed="${active}">
    <span class="category-choice-media">${imageMarkup}</span>
    <span class="category-choice-title"><strong>${escapeHtml(category.buttonLabel)}</strong><span aria-hidden="true">›</span></span>
  </button>`;
}

function productBrowseBatchSize() {
  const width = window.innerWidth || document.documentElement.clientWidth || 1200;
  if (width <= 760) return 4;      // 2 colonnes × 2 rangées visibles
  if (width <= 1199) return 6;     // 3 colonnes × 2 rangées visibles
  return 8;                        // 4 colonnes × 2 rangées visibles
}
function productBrowseColumnCount() {
  const width = window.innerWidth || document.documentElement.clientWidth || 1200;
  if (width <= 760) return 2;
  if (width <= 1199) return 3;
  return 4;
}
function productBrowseViewportElement() {
  return $("#productBrowseViewport");
}
function installProductBrowseScrollHandoff() {
  const viewport = productBrowseViewportElement();
  if (!viewport || viewport.dataset.r47HandoffReady === "1") return;
  viewport.dataset.r47HandoffReady = "1";
  let lastTouchY = null;
  const isInteractiveTarget = target => !!target?.closest?.("button, a, input, select, textarea, [contenteditable='true']");

  // At either edge, forward a wheel/trackpad gesture to the document.
  viewport.addEventListener("wheel", event => {
    if (!viewport.classList.contains("catalog-inner-scroll") || !event.deltaY || event.ctrlKey) return;
    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const atTop = viewport.scrollTop <= 1;
    const atBottom = viewport.scrollTop >= maxScroll - 2;
    if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
      event.preventDefault();
      window.scrollBy({top:event.deltaY, left:0, behavior:"auto"});
    }
  }, {passive:false});

  // Mobile: hand the same finger gesture to the page once the inner viewport
  // has reached its top/bottom. Keep normal native scrolling inside the box.
  viewport.addEventListener("touchstart", event => {
    if (!event.touches?.length || isInteractiveTarget(event.target)) {
      lastTouchY = null;
      return;
    }
    lastTouchY = event.touches[0].clientY;
  }, {passive:true});
  viewport.addEventListener("touchmove", event => {
    if (lastTouchY === null || !event.touches?.length || !viewport.classList.contains("catalog-inner-scroll")) return;
    const currentY = event.touches[0].clientY;
    const delta = lastTouchY - currentY;
    lastTouchY = currentY;
    if (!delta) return;
    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const atTop = viewport.scrollTop <= 1;
    const atBottom = viewport.scrollTop >= maxScroll - 2;
    const shouldHandoff = (delta < 0 && atTop) || (delta > 0 && atBottom);
    if (shouldHandoff && event.cancelable) {
      event.preventDefault();
      window.scrollBy({top:delta, left:0, behavior:"auto"});
    }
  }, {passive:false});
  const clearTouch = () => { lastTouchY = null; };
  viewport.addEventListener("touchend", clearTouch, {passive:true});
  viewport.addEventListener("touchcancel", clearTouch, {passive:true});
}

function updateProductBrowseViewport() {
  const viewport = productBrowseViewportElement();
  const grid = $("#productBrowseAllGrid");
  if (!viewport || !grid) return;
  installProductBrowseScrollHandoff();
  const visibleCount = productBrowseColumnCount() * 2;
  const shouldScrollInside = productBrowseRenderItems.length > visibleCount;
  viewport.classList.toggle("catalog-inner-scroll", shouldScrollInside);
  grid.classList.remove("catalog-inner-scroll");
  if (!shouldScrollInside) {
    viewport.style.removeProperty("--catalog-viewport-height");
    viewport.scrollTop = 0;
    return;
  }

  // Measure exactly the first two rows. The inner grid itself remains full
  // height; only the outer viewport is clipped and scrollable.
  const cards = [...grid.children].filter(element => element.classList?.contains("product-card"));
  if (cards.length < visibleCount) return;
  const gridRect = grid.getBoundingClientRect();
  const gridStyle = window.getComputedStyle(grid);
  const paddingBottom = parseFloat(gridStyle.paddingBottom) || 0;
  const borderBottom = parseFloat(gridStyle.borderBottomWidth) || 0;
  const rows = [];
  cards.slice(0, visibleCount).forEach(card => {
    const rect = card.getBoundingClientRect();
    const top = rect.top - gridRect.top;
    const bottom = rect.bottom - gridRect.top;
    let row = rows.find(item => Math.abs(item.top - top) < 4);
    if (!row) { row = {top, bottom}; rows.push(row); }
    else row.bottom = Math.max(row.bottom, bottom);
  });
  rows.sort((a,b) => a.top-b.top);
  if (rows.length >= 2) {
    const height = Math.ceil(rows[1].bottom + paddingBottom + borderBottom);
    viewport.style.setProperty("--catalog-viewport-height", `${height}px`);
  }
}

function browseLoadMoreHost() { return $("#productBrowseLoadMore"); }
function refreshProductBrowseLoadMore() {
  const host = browseLoadMoreHost();
  const button = $("#productBrowseLoadMoreButton");
  const status = $("#productBrowseLoadMoreStatus");
  const grid = $("#productBrowseAllGrid");
  const viewport = productBrowseViewportElement();
  if (!host) return;
  const total = productBrowseRenderItems.length;
  const hasMore = productBrowseRenderedCount < total;
  host.classList.toggle("hidden", !hasMore);
  if (status) status.textContent = total ? `${productBrowseRenderedCount} / ${total} articles affichés` : "";
  if (button) button.classList.toggle("hidden", "IntersectionObserver" in window);
  if (productBrowseObserver) {
    productBrowseObserver.disconnect();
    productBrowseObserver = null;
  }
  if (hasMore && grid && viewport && "IntersectionObserver" in window) {
    // Observe the last product INSIDE the scroll viewport. Observing the
    // status element outside the grid would not react to inner scrolling.
    const cards = [...grid.children].filter(element => element.classList?.contains("product-card"));
    const lastCard = cards[cards.length - 1];
    if (lastCard) {
      productBrowseObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) appendNextProductBrowseBatch();
      }, {root:viewport, rootMargin:"0px 0px 320px 0px", threshold:0});
      productBrowseObserver.observe(lastCard);
    }
  }
}
function appendNextProductBrowseBatch() {
  const grid = $("#productBrowseAllGrid");
  if (!grid || productBrowseRenderedCount >= productBrowseRenderItems.length) {
    refreshProductBrowseLoadMore();
    return;
  }
  const nextEnd = Math.min(productBrowseRenderItems.length, productBrowseRenderedCount + productBrowseBatchSize());
  const markup = productBrowseRenderItems.slice(productBrowseRenderedCount, nextEnd)
    .map(product => productCardMarkup(product, false, true)).join("");
  if (markup) grid.insertAdjacentHTML("beforeend", markup);
  productBrowseRenderedCount = nextEnd;
  updateProductBrowseViewport();
  refreshProductBrowseLoadMore();
}
function renderProductBrowse(options = {}) {
  const chooser = $("#productCategoryChooser");
  const selectedView = $("#productBrowseAll");
  const grid = $("#productBrowseAllGrid");
  const status = $("#productBrowseStatus");
  const heading = $("#productBrowseAllTitle");
  const eyebrow = $("#productBrowseEyebrow");
  if (!chooser || !selectedView || !grid) return;
  if (!catalogLoaded) {
    chooser.innerHTML = productBrowseCategories().map(productCategoryButtonMarkup).join("");
    if (productBrowseObserver) { productBrowseObserver.disconnect(); productBrowseObserver = null; }
    const placeholders = productBrowseBatchSize();
    productBrowseViewportElement()?.classList.remove("catalog-inner-scroll");
    productBrowseViewportElement()?.style.removeProperty("--catalog-viewport-height");
    grid.classList.remove("catalog-inner-scroll");
    grid.innerHTML = Array.from({length:placeholders}, () =>
      '<article class="catalog-skeleton-card" aria-hidden="true"><div class="catalog-skeleton-photo"></div><div class="catalog-skeleton-line"></div><div class="catalog-skeleton-line short"></div></article>'
    ).join("");
    if (status) status.textContent = "Préparation du catalogue…";
    const host = browseLoadMoreHost();
    if (host) host.classList.add("hidden");
    return;
  }

  const categories = productBrowseCategories();
  if (!categories.some(category => category.key === activeProductBrowseCategory)) {
    activeProductBrowseCategory = categories.find(category => category.key !== 'all')?.key || 'all';
  }
  chooser.classList.remove("hidden");
  selectedView.classList.remove("hidden");
  chooser.innerHTML = categories.map(productCategoryButtonMarkup).join("");

  const category = categories.find(item => item.key === activeProductBrowseCategory) || PRODUCT_BROWSE_CATEGORIES[1];
  if (eyebrow) eyebrow.textContent = category.eyebrow;
  if (heading) heading.textContent = category.label;
  const search = $("#productBrowseSearch");
  if (search) search.placeholder = `Rechercher : ${category.buttonLabel.toLowerCase()}…`;
  const browseSort = $("#productBrowseSort");
  if (browseSort && browseSort.value !== sortMode) browseSort.value = sortMode;

  const currentBatchSize = productBrowseBatchSize();
  productBrowseLastBatchSize = currentBatchSize;
  const selected = productBrowseItems(activeProductBrowseCategory);
  const signature = [
    productBrowseDataVersion,
    activeProductBrowseCategory,
    normalizeText(search?.value || ""),
    sortMode,
    Array.isArray(activePromotionProductFilter) ? activePromotionProductFilter.map(String).sort().join(",") : "all"
  ].join("::");
  const reset = options.forceReset === true || signature !== productBrowseRenderSignature;
  productBrowseRenderItems = selected;
  if (reset) {
    // A new category/search/sort always starts at the first visible row.
    productBrowseViewportElement()?.scrollTo({top:0, behavior:"auto"});
    grid.scrollTop = 0;
    productBrowseRenderSignature = signature;
    productBrowseRenderedCount = Math.min(productBrowseBatchSize(), selected.length);
  } else {
    productBrowseRenderedCount = Math.min(Math.max(productBrowseRenderedCount, Math.min(productBrowseBatchSize(), selected.length)), selected.length);
  }
  grid.innerHTML = selected.length
    ? selected.slice(0, productBrowseRenderedCount).map(product => productCardMarkup(product, false, true)).join("")
    : `<div class="empty catalog-empty">Aucune création ${escapeHtml(category.buttonLabel.toLowerCase())} disponible pour le moment.</div>`;
  if (status) status.textContent = selected.length
    ? `${selected.length} création(s) disponible(s) · ${productBrowseRenderedCount} affichée(s)`
    : `Aucune création ${category.buttonLabel.toLowerCase()} disponible pour le moment.`;
  updateProductBrowseViewport();
  refreshProductBrowseLoadMore();
}

function promotionRelatedProducts(promo) {
  const ids = Array.isArray(promo?.productIds) ? promo.productIds.map(String) : [];
  return ids.map(id => products.find(product => String(product.id) === id)).filter(Boolean);
}
function promotionCardMarkup(promo) {
  const related = promotionRelatedProducts(promo);
  const selectedPhotoProduct = related.find(product => safeImageUrl(product.image)) || null;
  const photo = optimizedCloudinaryImage(promo.image, 900) || optimizedCloudinaryImage(selectedPhotoProduct?.image, 900);
  const value = promo.type === "percent" ? `${Number(promo.value)}%` : money(promo.value);
  const hasCode = !!String(promo.code || "").trim();
  const occasionWords = normalizeText(promo.title + " " + (promo.description || ""));
  const isFestival = /ramadan|aid|mariage|fianca|fete|festival|anniversaire|henne|tahara|sbou3/.test(occasionWords);
  const relatedMarkup = related.length
    ? `<div class="offer-related-heading">${escapeHtml(t("packContains"))} · ${related.length}</div><div class="offer-related-products" aria-label="${escapeHtml(t("packContains"))}">${related.map(product => {
        const image = optimizedCloudinaryImage(product.image, 180);
        const firstVariant = productVariants(product)[0] || null;
        const basePrice = product.price === null || product.price === undefined ? null : Number(product.price) + Number(firstVariant?.surcharge || 0);
        const discountedPrice = basePrice === null ? null : Math.max(0, Math.round((basePrice - (promo.type === "percent" ? basePrice * Number(promo.value || 0) / 100 : Number(promo.value || 0))) * 100) / 100);
        const itemPrice = basePrice === null ? "Sur devis" : (discountedPrice < basePrice ? `<del>${escapeHtml(money(basePrice))}</del> <strong>${escapeHtml(money(discountedPrice))}</strong>` : escapeHtml(money(basePrice)));
        return `<span class="offer-related-product" title="${escapeHtml(product.name)}">${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">` : `<span class="offer-related-no-image" aria-hidden="true">✦</span>`}<span class="offer-related-product-copy"><b>${escapeHtml(product.name)}</b><small>${itemPrice}</small></span></span>`;
      }).join("")}</div>`
    : `<small class="offer-related-fallback">Aucun article associé à cette offre.</small>`;
  const action = `<button type="button" class="home-offer-cta" data-add-promotion-pack="${escapeHtml(promo.id)}">${escapeHtml(t("selectPack"))} <span aria-hidden="true">→</span></button>`;
  return `<article class="home-offer-card ${photo ? "has-image" : "no-image"}">
    ${photo ? `<div class="home-offer-photo"><img src="${escapeHtml(photo)}" alt="${escapeHtml(promo.title || "Offre Mouni’s Touch")}" loading="lazy"></div>` : `<div class="home-offer-photo home-offer-photo-fallback">✦</div>`}
    <div class="home-offer-content"><span class="home-offer-kicker">${isFestival ? "OFFRE SPÉCIALE • ÉVÉNEMENT" : "OFFRE DU MOMENT"}</span><h3>${escapeHtml(promo.title || "Offre spéciale")}</h3>
      ${promo.description ? `<p>${escapeHtml(promo.description)}</p>` : ""}
      ${relatedMarkup}
      <div class="home-offer-value-row"><strong>${escapeHtml(value)}</strong><span>${hasCode ? `Code : ${escapeHtml(promo.code)}` : "Réduction automatique"}</span></div>
      ${action}
    </div>
  </article>`;
}
function renderPromotionBanner() {
  const el = $("#promotionBanner");
  const section = $("#homeOfferSection");
  if (!el) return;
  const active = activePromotions().filter(promo => promotionRelatedProducts(promo).length > 0);
  if (!active.length) {
    el.classList.add("hidden");
    el.innerHTML = "";
    section?.classList.add("hidden");
    updateHomeQuickBrowse();
    return;
  }
  const slides = [];
  for (let i=0; i<active.length; i+=2) {
    slides.push(`<div class="promotion-offer-slide">${active.slice(i,i+2).map(promotionCardMarkup).join("")}</div>`);
  }
  el.classList.remove("hidden");
  section?.classList.remove("hidden");
  el.innerHTML = `<div class="promotion-offer-controls"><span>${active.length} offre${active.length>1?"s":""} active${active.length>1?"s":""}</span><div><button type="button" data-promo-slide-nav="-1" aria-label="Offres précédentes" ${slides.length<=1?"disabled":""}>‹</button><button type="button" data-promo-slide-nav="1" aria-label="Offres suivantes" ${slides.length<=1?"disabled":""}>›</button></div></div><div class="promotion-offer-rail" id="promotionOfferRail" aria-label="Offres du moment">${slides.join("")}</div><div class="promotion-offer-page">1 / ${slides.length}</div>`;
  const rail=$("#promotionOfferRail");
  rail?.addEventListener("scroll",()=>{
    const page=Math.min(slides.length,Math.max(1,Math.round(rail.scrollLeft/Math.max(1,rail.clientWidth))+1));
    const indicator=el.querySelector(".promotion-offer-page");if(indicator)indicator.textContent=`${page} / ${slides.length}`;
  },{passive:true});
  if(rail){
    let pointerStart=null;
    rail.addEventListener("pointerdown",event=>{
      if(event.pointerType!=="mouse"||event.button!==0||event.target.closest("button,a"))return;
      pointerStart={id:event.pointerId,x:event.clientX,left:rail.scrollLeft,moved:false};
      rail.setPointerCapture?.(event.pointerId);
    });
    rail.addEventListener("pointermove",event=>{
      if(!pointerStart||event.pointerId!==pointerStart.id)return;
      const delta=event.clientX-pointerStart.x;
      if(Math.abs(delta)>5){pointerStart.moved=true;rail.classList.add("is-dragging");}
      if(pointerStart.moved){rail.scrollLeft=pointerStart.left-delta;event.preventDefault();}
    });
    const finishOfferDrag=event=>{
      if(!pointerStart||event.pointerId!==pointerStart.id)return;
      if(pointerStart.moved){rail.dataset.dragged="true";setTimeout(()=>{delete rail.dataset.dragged;},80);}
      rail.classList.remove("is-dragging");pointerStart=null;
    };
    rail.addEventListener("pointerup",finishOfferDrag);
    rail.addEventListener("pointercancel",finishOfferDrag);
    rail.addEventListener("click",event=>{if(rail.dataset.dragged){event.preventDefault();event.stopPropagation();}},true);
  }
}


function applyStorefrontPayload(payload) {
  if (!payload || payload.ok !== true || !Array.isArray(payload.products)) throw new Error("Réponse catalogue invalide");
  storefrontCategories = Array.isArray(payload.categories) ? payload.categories.map(item => ({key:String(item.key||""),label:String(item.label||item.key||"")})).filter(item=>item.key&&item.label) : [];
  const baseProducts = payload.products.map(item => {
    const categoryLabel = String(item.categoryLabel || storefrontCategories.find(category => category.key === String(item.category||""))?.label || item.category || "");
    const info = categoryInfo(item.category, categoryLabel);
    const rawPrice = item.price;
    const price = rawPrice === null || rawPrice === "" || rawPrice === undefined ? null : Number(rawPrice);
    return {
      id: String(item.id || item.name),
      name: String(item.name || "Produit"),
      cat: info.cat,
      emoji: info.emoji,
      price: Number.isFinite(price) ? price : null,
      desc: String(item.description || ""),
      image: safeImageUrl(item.image),
      gallery: Array.isArray(item.gallery) ? item.gallery.map(media => ({url:safeImageUrl(media?.url),publicId:String(media?.publicId||''),isPrimary:media?.isPrimary===true,format:String(media?.format||'')})).filter(media=>media.url) : [],
      tag: info.tag,
      categoryLabel,
      popular: item.popular === true || String(item.popular).toLowerCase() === "true",
      minQty: Number.isInteger(Number(item.minQty)) && Number(item.minQty) > 0 ? Number(item.minQty) : MIN_ORDER_QTY,
      quantityStep: Number.isInteger(Number(item.quantityStep)) && Number(item.quantityStep) > 0 ? Number(item.quantityStep) : 1,
      variants: Array.isArray(item.variants) ? item.variants.filter(v => v && v.name).map((v, i) => ({id:String(v.id || (i === 0 ? "base" : "v" + i)),name:String(v.name),surcharge:Math.max(0,Number(v.surcharge || 0))})) : [],
      supplements: Array.isArray(item.supplements?.items) ? item.supplements.items.filter(v => v && v.name).map((v,i) => ({id:String(v.id || "s"+(i+1)),name:String(v.name),surcharge:Math.max(0,Number(v.surcharge||0))})) : (Array.isArray(item.supplements) ? item.supplements.filter(v=>v&&v.name).map((v,i)=>({id:String(v.id||"s"+(i+1)),name:String(v.name),surcharge:Math.max(0,Number(v.surcharge||0))})) : []),
      maxSupplements: Number(item.maxSupplements ?? item.supplements?.maxSelectable ?? 0) || 0,
      unitLabel: "pièce",
      featured: item.featured === true || String(item.featured).toLowerCase() === "true",
      salesCount: Number(item.salesCount || 0),
      createdAt: String(item.createdAt || ''),
      updatedAt: String(item.updatedAt || '')
    };
  }).filter(product => product.name);
  formulas = (payload.formulas || []).map(item => {
    const rawPrice = item.price;
    const price = rawPrice === null || rawPrice === "" || rawPrice === undefined ? null : Number(rawPrice);
    return {
      id: "formula:" + String(item.id || item.name),
      name: String(item.name || "Formule"), cat: "formula", emoji: "🎁",
      price: Number.isFinite(price) ? price : null,
      desc: [String(item.description || ""), item.composition ? "Composition : " + String(item.composition) : ""].filter(Boolean).join(" · "), composition: String(item.composition || ""),
      image: safeImageUrl(item.image), salesCount: Number(item.salesCount || 0), formulaCategory: formulaCategoryKey(item.category, [item.name, item.description, item.composition].join(" ")), tag: formulaCategoryLabel(formulaCategoryKey(item.category, [item.name, item.description, item.composition].join(" "))), isFormula: true, minQty: 1, unitLabel: "formule"
    };
  }).filter(item => item.name);
  products = baseProducts.concat(formulas);
  publicReviews = Array.isArray(payload.reviews) ? payload.reviews : [];
  promotions = Array.isArray(payload.promotions) ? payload.promotions : [];
  digitalMenus = Array.isArray(payload.digitalMenus) ? payload.digitalMenus : (payload.digitalMenu ? [payload.digitalMenu] : []);
  socialLinks = payload.socialLinks && typeof payload.socialLinks === "object"
    ? {instagram:String(payload.socialLinks.instagram || ""), tiktok:String(payload.socialLinks.tiktok || ""), facebook:String(payload.socialLinks.facebook || "")}
    : {instagram:"", tiktok:"", facebook:""};
  const publicCategoryImages = {};
  if (payload.branding?.categoryImages && typeof payload.branding.categoryImages === "object") {
    Object.entries(payload.branding.categoryImages).forEach(([key, value]) => {
      const safeUrl = safeImageUrl(value);
      if (key && safeUrl) publicCategoryImages[String(key)] = safeUrl;
    });
  }
  branding = payload.branding && typeof payload.branding === "object"
    ? {logoUrl:safeImageUrl(payload.branding.logoUrl), faviconUrl:safeImageUrl(payload.branding.faviconUrl), heroImage:safeImageUrl(payload.branding.heroImage), categoryImages:publicCategoryImages}
    : {logoUrl:"", faviconUrl:"", heroImage:"", categoryImages:{}};
  storefrontConfig = {deliveryFee:payload.deliveryFee === null || payload.deliveryFee === undefined || payload.deliveryFee === "" ? null : Number(payload.deliveryFee)};
  if (appliedPromotionId && !promotions.some(p => String(p.id) === String(appliedPromotionId))) appliedPromotionId = "";
  catalogLoaded = true;
  productBrowseDataVersion += 1;

  // Migrate legacy basket keys, then validate all saved selections against current product options.
  const legacyCart = loadStoredObject(LEGACY_CART_STORAGE_KEY, {});
  Object.entries(legacyCart).forEach(([id, quantity]) => {
    const product = products.find(item => String(item.id) === String(id));
    if (!product) return;
    const key = cartKey(product);
    if (!cart[key]) cart[key] = quantity;
  });
  Object.keys(cart).forEach(key => {
    const parts = splitCartKey(key);
    const product = products.find(item => String(item.id) === parts.productId);
    if (!product) { delete cart[key]; return; }
    const variants = productVariants(product);
    const supplements = productSupplements(product);
    if (variants.length && !parts.variantId) {
      const quantity = cart[key]; delete cart[key];
      const migratedKey = cartKey(product, variants[0].id, parts.supplementIds);
      cart[migratedKey] = Number(cart[migratedKey] || 0) + Number(quantity || 0);
      return;
    }
    if (parts.variantId && !findVariant(product, parts.variantId)) { delete cart[key]; return; }
    if (!variants.length && parts.variantId) { delete cart[key]; return; }
    if (parts.supplementIds.some(id => !supplements.some(v => String(v.id) === String(id)))) { delete cart[key]; return; }
    if (Number(product.maxSupplements || 0) > 0 && parts.supplementIds.length > Number(product.maxSupplements)) { delete cart[key]; return; }
    cart[key] = normalizeOrderQuantity(cart[key], product);
  });
  try { localStorage.removeItem(LEGACY_CART_STORAGE_KEY); } catch (_) {}
  [...favorites].forEach(id => { if (!products.some(product => String(product.id) === id)) favorites.delete(id); });
  persistCart(); persistFavorites();
  renderProducts(); renderProductBrowse({forceReset:true}); renderFeaturedProducts(); renderHeroFoodShots(); renderCart(); renderDigitalMenu(); renderPublicReviews(); renderPromotionBanner(); renderSocialLinks(); renderBranding();
  showCatalogStatus("");
  return products;
}
function readStorefrontCache() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(STOREFRONT_CACHE_KEY) || "null");
    if (cached && cached.version === 3 && cached.payload && Number(cached.savedAt) > Date.now() - STOREFRONT_CACHE_TTL) return cached.payload;
  } catch (_) {}
  return null;
}
function writeStorefrontCache(payload) {
  try { sessionStorage.setItem(STOREFRONT_CACHE_KEY, JSON.stringify({version:3, savedAt:Date.now(), payload})); } catch (_) {}
}
function loadProductsFromSheets() {
  return new Promise((resolve, reject) => {
    if (!GOOGLE_SCRIPT_URL) { reject(new Error("URL API absente")); return; }
    let cacheWasUsed = false;
    const cachedPayload = readStorefrontCache();
    if (cachedPayload) {
      try {
        applyStorefrontPayload(cachedPayload);
        cacheWasUsed = true;
        showCatalogStatus("Catalogue prêt · vérification des dernières mises à jour…", "info");
      } catch (_) {
        try { sessionStorage.removeItem(STOREFRONT_CACHE_KEY); } catch (_) {}
      }
    }
    const callbackName = "mouniProductsCallback" + Date.now() + Math.floor(Math.random() * 1000);
    const script = document.createElement("script");
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      script.remove();
      try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
    };
    const fail = error => {
      cleanup();
      if (cacheWasUsed && catalogLoaded) {
        showCatalogStatus("Catalogue affiché avec les dernières données enregistrées. Actualisation réseau momentanément indisponible.", "info");
        resolve(products);
      } else reject(error instanceof Error ? error : new Error(String(error)));
    };
    const timer = setTimeout(() => fail(new Error("Délai de connexion dépassé")), 15000);
    window[callbackName] = payload => {
      cleanup();
      try {
        applyStorefrontPayload(payload);
        writeStorefrontCache(payload);
        resolve(products);
      } catch (error) {
        if (cacheWasUsed && catalogLoaded) {
          showCatalogStatus("Catalogue affiché avec les dernières données enregistrées. Actualisation réseau momentanément indisponible.", "info");
          resolve(products);
        } else reject(error instanceof Error ? error : new Error(String(error)));
      }
    };
    script.onerror = () => fail(new Error("Impossible de charger le catalogue Google Sheets"));
    const separator = GOOGLE_SCRIPT_URL.includes("?") ? "&" : "?";
    script.src = GOOGLE_SCRIPT_URL + separator + "action=storefront&callback=" + encodeURIComponent(callbackName) + "&_=" + Date.now();
    document.head.appendChild(script);
  });
}

function setLang(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(element => { element.innerHTML = t(element.dataset.i18n); });
  const langButton = $("#langBtn");
  if (langButton) {
    langButton.textContent = lang === "fr" ? "AR" : "FR";
    langButton.setAttribute("aria-label", lang === "fr" ? "Passer en arabe" : "Switch to French");
    langButton.setAttribute("title", lang === "fr" ? "العربية" : "Français");
  }
  const customToggle = $("#customOrderToggle");
  if (customToggle && customToggle.getAttribute("aria-expanded") === "true") customToggle.textContent = lang === "fr" ? "Fermer le formulaire" : "إغلاق الاستمارة";
  renderProducts(); renderProductBrowse(); renderCart(); renderSocialLinks(); renderBranding();
}
function productGalleryImages(product) {
  const list=[]; const seen=new Set();
  const candidates=[product?.image,...(Array.isArray(product?.gallery)?product.gallery.map(item=>item?.url):[])];
  candidates.forEach(value=>{const url=safeImageUrl(value);if(url&&!seen.has(url)){seen.add(url);list.push(url);}});
  return list;
}
let activeProductGalleryIndex = 0;
function setProductGalleryImage(index) {
  if (!selectedProduct) return;
  const images = productGalleryImages(selectedProduct);
  if (!images.length) return;
  activeProductGalleryIndex = (index + images.length) % images.length;
  const main = document.getElementById("modalMainPhoto");
  const zoom = document.getElementById("modalPhotoZoom");
  if (zoom) zoom.classList.remove("image-unavailable");
  if (main) main.src = images[activeProductGalleryIndex];
  document.querySelectorAll("#modalGalleryThumbs .modal-gallery-thumb").forEach((el, i) => el.classList.toggle("active", i === activeProductGalleryIndex));
}
function openProductImageViewer(index = activeProductGalleryIndex) {
  if (!selectedProduct) return;
  const images = productGalleryImages(selectedProduct);
  if (!images.length) return;
  const viewer = document.getElementById("imageLightbox");
  const image = document.getElementById("imageLightboxPhoto");
  if (!viewer || !image) return;
  activeProductGalleryIndex = (index + images.length) % images.length;
  image.src = images[activeProductGalleryIndex];
  image.alt = selectedProduct.name || "Photo du produit";
  viewer.classList.add("show");
  viewer.setAttribute("aria-hidden", "false");
  document.body.classList.add("lightbox-open");
}
function closeProductImageViewer() {
  const viewer = document.getElementById("imageLightbox");
  if (!viewer) return;
  viewer.classList.remove("show");
  viewer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lightbox-open");
}
function moveProductImageViewer(direction) {
  if (!selectedProduct) return;
  const images = productGalleryImages(selectedProduct);
  if (!images.length) return;
  setProductGalleryImage(activeProductGalleryIndex + direction);
  const image = document.getElementById("imageLightboxPhoto");
  if (image) image.src = images[activeProductGalleryIndex];
}
function openProduct(id) {
  selectedProduct = products.find(product => String(product.id) === String(id));
  if (!selectedProduct) return;
  modalQty = minOrderQuantity(selectedProduct);
  const product = selectedProduct;
  const galleryImages = productGalleryImages(product);
  activeProductGalleryIndex = 0;
  const image = safeImageUrl(product.image) || galleryImages[0] || "";
  const variants = productVariants(product);
  const supplements = productSupplements(product);
  selectedVariantId = "";
  selectedSupplementIds = [];
  const variantControl = variants.length ? `<label class="variant-choice"><span>Choix principal <em>(obligatoire)</em></span><select id="modalVariantSelect" required><option value="" selected disabled>Choisir une option</option>${variants.map(v => {
    const extra = Number(v.surcharge || 0);
    return `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)}${extra > 0 ? ` (+${money(extra)})` : ""}</option>`;
  }).join("")}</select></label>` : "";
  const maxSupplements = Number(product.maxSupplements || 0);
  const supplementControl = supplements.length ? `<fieldset class="supplement-choice"><legend>Suppléments facultatifs <small>${maxSupplements > 0 ? `Choisissez jusqu’à ${maxSupplements}` : "Choix multiples"}</small></legend><div id="modalSupplementList" class="supplement-options supplement-options-inline">${supplements.map(item => `<label class="supplement-option"><input type="checkbox" value="${escapeHtml(item.id)}" data-modal-supplement><span>${escapeHtml(item.name)}</span><b>+${money(item.surcharge)}</b></label>`).join("")}</div><small id="modalOptionsMsg" class="modal-option-help" aria-live="polite"></small></fieldset>` : "";
  const baseVariant = variants.length ? null : null;
  const price = variants.length ? null : effectivePrice(product, baseVariant, []);
  const basePrice = product.price === null ? null : Number(product.price);
  const priceText = price === null ? (variants.length ? "Choisissez une option pour afficher le prix" : t("priceOnQuote")) : money(price);
  const priceLine = `<b>${priceText}</b>`;
  const photoMarkup = image ? `<button type="button" class="modal-photo-zoom" id="modalPhotoZoom" aria-label="Agrandir la photo"><img id="modalMainPhoto" class="modal-photo" src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" onerror="this.closest('#modalPhotoZoom')?.classList.add('image-unavailable')"><span class="zoom-hint">⌕ Agrandir</span></button>` : `<span>${product.emoji || "✨"}</span>`;
  const galleryMarkup = galleryImages.length > 1 ? `<div class="modal-gallery-thumbs" id="modalGalleryThumbs" aria-label="Galerie photos">${galleryImages.map((url,index)=>`<button type="button" class="modal-gallery-thumb ${index===0?'active':''}" data-gallery-index="${index}" aria-label="Photo ${index+1}"><img src="${escapeHtml(url)}" alt="${escapeHtml(product.name)} — photo ${index+1}" loading="lazy"></button>`).join("")}</div>` : "";
  $("#modalContent").innerHTML = `<div class="modal-layout">
    <div class="modal-media-column"><div class="modal-art">${photoMarkup}</div>${galleryMarkup}</div>
    <div><span class="eyebrow">${escapeHtml(product.tag || "Mouni's Touch")}</span>
      <h2>${escapeHtml(product.name)}</h2><p>${escapeHtml(product.desc || "")}</p>
      ${variantControl}
      ${supplementControl}
      <div id="modalDynamicPrice" class="modal-dynamic-price">${priceLine}</div>
      <p class="minimum-note">Commande minimum : ${minOrderQuantity(product)} ${product.unitLabel === "formule" ? "formule(s)" : "pièces"}${orderQuantityStep(product) > 1 ? ` · par lot de ${orderQuantityStep(product)}` : ""}</p>
      <div class="modal-action-row"><div class="modal-qty"><span>${t("quantity")}</span><button type="button" id="modalMinus">−</button><b id="modalQty">${modalQty}</b><button type="button" id="modalPlus">+</button></div>
      <button class="primary-btn" type="button" id="modalAdd" ${variants.length ? "disabled" : ""}>${t("add")}</button></div>
    </div></div>`;
  $("#modalGalleryThumbs")?.addEventListener("click", event => {
    const button=event.target.closest("[data-gallery-index]"); if(!button)return;
    setProductGalleryImage(Number(button.dataset.galleryIndex));
  });
  $("#modalPhotoZoom")?.addEventListener("click", () => openProductImageViewer(activeProductGalleryIndex));
  const galleryStage = document.querySelector("#modalContent .modal-art");
  if (galleryStage) {
    let touchStartX = null;
    galleryStage.addEventListener("touchstart", event => { touchStartX = event.changedTouches?.[0]?.clientX ?? null; }, {passive:true});
    galleryStage.addEventListener("touchend", event => {
      if (touchStartX === null || galleryImages.length < 2) return;
      const delta = (event.changedTouches?.[0]?.clientX ?? touchStartX) - touchStartX;
      if (Math.abs(delta) > 35) setProductGalleryImage(activeProductGalleryIndex + (delta < 0 ? 1 : -1));
      touchStartX = null;
    }, {passive:true});
  }
  const updateModalPrice = () => {
    const currentVariant = variants.length ? findVariant(product, selectedVariantId) : null;
    const currentPrice = variants.length && !currentVariant ? null : effectivePrice(product, currentVariant, selectedSupplementIds);
    const currentBase = currentPrice === null || product.price === null ? null : Number(product.price) + Number(currentVariant?.surcharge || 0) + selectedSupplements(product, selectedSupplementIds).reduce((sum,item)=>sum+Number(item.surcharge||0),0);
    $("#modalDynamicPrice").innerHTML = currentPrice === null ? (variants.length ? "Choisissez une option pour afficher le prix" : t("priceOnQuote")) : (currentBase !== null && currentPrice < currentBase ? `<del>${money(currentBase)}</del> <b>${money(currentPrice)}</b>` : `<b>${money(currentPrice)}</b>`);
    $("#modalAdd").disabled = variants.length > 0 && !currentVariant;
  };
  $("#modalMinus").addEventListener("click", () => changeModalQty(-1));
  $("#modalPlus").addEventListener("click", () => changeModalQty(1));
  $("#modalVariantSelect")?.addEventListener("change", event => { selectedVariantId = event.target.value; updateModalPrice(); });
  $("#modalSupplementList")?.addEventListener("change", event => {
    const input = event.target.closest("[data-modal-supplement]");
    if (!input) return;
    const next = Array.from($("#modalSupplementList").querySelectorAll("[data-modal-supplement]:checked")).map(el => el.value);
    if (maxSupplements > 0 && next.length > maxSupplements) {
      input.checked = false;
      $("#modalOptionsMsg").textContent = `Vous pouvez sélectionner au maximum ${maxSupplements} supplément(s).`;
      return;
    }
    selectedSupplementIds = next;
    $("#modalOptionsMsg").textContent = "";
    updateModalPrice();
  });
  $("#modalAdd").addEventListener("click", () => {
    const isDigitalPackItem = pendingDigitalPackWaitingId && pendingDigitalPackWaitingId === String(product.id);
    addToCart(product.id, modalQty, selectedVariantId, selectedSupplementIds, true);
    if (isDigitalPackItem) {
      pendingDigitalPackWaitingId = "";
      window.setTimeout(addNextDigitalPackItem, 80);
    }
  });
  updateModalPrice();
  $("#productModal").classList.add("show");
}
function changeModalQty(amount) {
  if (!selectedProduct) return;
  modalQty = normalizeOrderQuantity(modalQty + amount * orderQuantityStep(selectedProduct), selectedProduct);
  $("#modalQty").textContent = modalQty;
}
function addToCart(id, quantity, variantId = "", supplementIds = [], fromModal = false) {
  const product = products.find(item => String(item.id) === String(id));
  if (!product) return;
  const variants = productVariants(product);
  const supplements = productSupplements(product);
  if (!fromModal && (variants.length || supplements.length)) { openProduct(id); return; }
  if (variants.length && !variantId) { openProduct(id); return; }
  if (variants.length && !findVariant(product, variantId)) { openProduct(id); return; }
  const cleanSupplementIds = [...new Set((supplementIds || []).map(String))];
  if (cleanSupplementIds.some(sid => !findSupplement(product, sid))) { openProduct(id); return; }
  if (Number(product.maxSupplements || 0) > 0 && cleanSupplementIds.length > Number(product.maxSupplements)) { openProduct(id); return; }
  const key = cartKey(product, variantId, cleanSupplementIds);
  const validQuantity = normalizeOrderQuantity(quantity === undefined ? minOrderQuantity(product) : quantity, product);
  const currentQuantity = Math.max(0, Number(cart[key] || 0));
  cart[key] = currentQuantity ? normalizeOrderQuantity(currentQuantity, product) + validQuantity : validQuantity;
  persistCart(); renderCart();
  $("#productModal").classList.remove("show");
  // While a digital menu or promotion pack is being assembled, keep the
  // drawer closed until every preselected item has been added.
  if (!Array.isArray(pendingDigitalPackQueue)) openCart();
}
function adjust(key, amount) {
  if (!cart[key]) return;
  const {product} = cartProduct(key);
  if (!product) { delete cart[key]; persistCart(); renderCart(); return; }
  const minimum = minOrderQuantity(product);
  const next = Number(cart[key]) + amount * orderQuantityStep(product);
  cart[key] = Math.max(minimum, normalizeOrderQuantity(next, product));
  persistCart(); renderCart();
}
function removeFromCart(key) {
  delete cart[key];
  persistCart(); renderCart();
}
function clearCart() {
  cart = {};
  persistCart(); renderCart();
}
function cartEntries() {
  return Object.entries(cart).filter(([key, quantity]) => {
    const {product, variant, supplementIds} = cartProduct(key);
    if (!product || Number(quantity) < minOrderQuantity(product)) return false;
    if (productVariants(product).length && !variant) return false;
    if (supplementIds.some(id => !findSupplement(product,id))) return false;
    return !(Number(product.maxSupplements || 0) > 0 && supplementIds.length > Number(product.maxSupplements));
  });
}
function cartHasQuote(entries = cartEntries()) {
  return entries.some(([key]) => {
    const {product, variant, supplementIds} = cartProduct(key);
    return !product || effectivePrice(product, variant, supplementIds) === null;
  });
}
function cartTotal(entries = cartEntries()) {
  return entries.reduce((sum, [key, quantity]) => {
    const {product, variant, supplementIds} = cartProduct(key);
    const price = product ? effectivePrice(product, variant, supplementIds) : null;
    return sum + (product && price !== null ? Number(price || 0) * quantity : 0);
  }, 0);
}
function renderCart() {
  const entries = cartEntries();
  const count = entries.reduce((sum, [, quantity]) => sum + Number(quantity), 0);
  $("#cartCount").textContent = count;
  const headerTotal = $("#cartHeaderTotal");
  if (headerTotal) headerTotal.textContent = cartHasQuote(entries) ? "À confirmer" : money(cartTotal(entries));
  $("#cartItems").innerHTML = entries.length ? entries.map(([key, quantity]) => {
    const {product, variant, supplements, supplementIds} = cartProduct(key);
    if (!product) return "";
    const unitPrice = effectivePrice(product, variant, supplementIds);
    const lineTotal = unitPrice === null ? "Sur devis" : money(unitPrice * quantity);
    const variantLabel = variant ? `<span class="cart-variant-label">Choix : ${escapeHtml(variant.name)}</span>` : "";
    const supplementLabel = supplements.length ? `<span class="cart-variant-label">Suppléments : ${escapeHtml(supplements.map(v=>v.name).join(", "))}</span>` : "";
    return `<div class="cart-row">
      <div class="cart-row-info"><strong>${escapeHtml(product.name)}</strong>${variantLabel}${supplementLabel}
        <small>${unitPrice === null ? "Prix sur devis" : money(unitPrice) + (product.unitLabel === "formule" ? " / formule" : " / pièce")} · minimum ${minOrderQuantity(product)} ${product.unitLabel === "formule" ? "formule(s)" : "pcs"}${orderQuantityStep(product) > 1 ? ` · par lot de ${orderQuantityStep(product)}` : ""}</small>
        <small class="cart-line-total">Sous-total : ${lineTotal}</small>
      </div>
      <div class="qty-controls">
        <button type="button" data-cart-minus="${escapeHtml(key)}" ${quantity <= minOrderQuantity(product) ? "disabled" : ""} aria-label="Diminuer">−</button>
        <b>${quantity}</b>
        <button type="button" data-cart-plus="${escapeHtml(key)}" aria-label="Augmenter">+</button>
        <button type="button" class="remove-qty" data-cart-remove="${escapeHtml(key)}" aria-label="Retirer">×</button>
      </div>
    </div>`;
  }).join("") : `<div class="empty">${t("empty")}</div>`;
  $("#cartTotal").textContent = cartHasQuote(entries) ? "À confirmer" : money(cartTotal(entries));
  const promo = appliedPromotionId
    ? activePromotions().find(item => String(item.id) === String(appliedPromotionId)) || null
    : null;
  const hasAutomaticDiscount = entries.some(([key]) => {
    const {product} = cartProduct(key);
    const match = product ? promotionForProduct(product) : null;
    return !!match && !String(match.code || "").trim();
  });
  const hasCodePromotion = activePromotions().some(item => String(item.code || "").trim() && Array.isArray(item.productIds) && item.productIds.length);
  const promoEntry = $("#promoEntry");
  if (promoEntry) promoEntry.hidden = !hasCodePromotion;
  const promoFeedback = $("#promoFeedback");
  if (promoFeedback) {
    if (promo && String(promo.code || "").trim()) promoFeedback.textContent = "Code appliqué : " + promo.code;
    else if (promo && !String(promo.code || "").trim()) promoFeedback.textContent = "Offre sélectionnée : réduction limitée aux articles associés.";
    else if (hasAutomaticDiscount) promoFeedback.textContent = "Les réductions automatiques concernent uniquement les articles sélectionnés dans chaque offre.";
    else if (!hasCodePromotion) promoFeedback.textContent = "";
  }
  $("#checkoutStart").disabled = !entries.length;
  $("#clearCart").disabled = !entries.length;
  persistCart();
}
function openCart() { $("#cartDrawer").classList.add("open"); $("#overlay").classList.add("show"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#overlay").classList.remove("show"); }
function randomHex(bytes=24) {
  const values=new Uint8Array(bytes);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(values);
  else for(let i=0;i<values.length;i++) values[i]=Math.floor(Math.random()*256);
  return Array.from(values,b=>b.toString(16).padStart(2,"0")).join("");
}
function makeOrderId() {
  // The final BC26xxxx reference is allocated by Apps Script while holding a ScriptLock.
  // This temporary value is never written to the spreadsheet.
  return "PENDING-" + randomHex(8).toUpperCase();
}
function makeRequestToken() { return randomHex(24); }
function requestJsonp(action, params={}, timeoutMs=9000) {
  return new Promise((resolve,reject)=>{
    const callbackName="mounisJsonp_"+Date.now()+"_"+Math.random().toString(36).slice(2,8);
    const script=document.createElement("script");let settled=false;
    const cleanup=()=>{if(settled)return;settled=true;clearTimeout(timer);script.remove();try{delete window[callbackName];}catch(_){window[callbackName]=undefined;}};
    const timer=setTimeout(()=>{cleanup();reject(new Error("Le serveur ne répond pas pour le moment."));},timeoutMs);
    window[callbackName]=payload=>{cleanup();resolve(payload||{});};
    script.onerror=()=>{cleanup();reject(new Error("Impossible de vérifier la réponse du serveur."));};
    const query=new URLSearchParams({...params,action,callback:callbackName,_:String(Date.now())});
    script.src=GOOGLE_SCRIPT_URL+(GOOGLE_SCRIPT_URL.includes("?")?"&":"?")+query.toString();
    document.head.appendChild(script);
  });
}
async function postPublicAction(payload) {
  if (LOCAL_PREVIEW) throw new Error("Aperçu local : les envois sont désactivés pour protéger les données de production.");
  if (!GOOGLE_SCRIPT_URL) throw new Error("Le service de commande n'est pas configuré.");
  await fetch(GOOGLE_SCRIPT_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload)});
}
async function submitOrderToSheets(order) {
  if (LOCAL_PREVIEW) throw new Error("Aperçu local : l'envoi des commandes est désactivé pour protéger les données de production.");
  await postPublicAction({action:"createOrder",order});
  for(let attempt=0;attempt<18;attempt++){
    const result=await requestJsonp("orderStatus",{token:order.requestToken});
    if(result.saved && result.order) return result.order;
    if(result.error) throw new Error(result.error);
    await new Promise(resolve=>setTimeout(resolve,450));
  }
  throw new Error("La commande n'a pas encore pu être confirmée par le serveur. Ne validez pas une deuxième fois tout de suite ; réessayez après actualisation.");
}
function cartPieceCount(entries = cartEntries()) {
  return entries.reduce((sum, [key, qty]) => sum + Math.max(0, Number(qty) || 0), 0);
}
async function fetchDateCapacity(date, pieces) {
  if (!date) throw new Error("Veuillez choisir une date souhaitée.");
  const result = await requestJsonp("dateAvailability", {date, pieces:String(Math.max(0, Number(pieces)||0))}, 12000);
  if (!result || result.ok === false) throw new Error(result?.error || "Impossible de vérifier la disponibilité de cette date.");
  return result;
}
function availabilityMessage(status) {
  if (status === "limited") return t("availabilityLimited");
  if (status === "full") return t("availabilityFull");
  if (status === "unavailable") return t("availabilityBlocked");
  return "";
}
async function verifyDateCapacity(date, pieces) {
  const result = await fetchDateCapacity(date, pieces);
  const status = result.status || (result.blocked ? "unavailable" : (result.available === false ? "full" : "available"));
  if (status === "full" || status === "unavailable" || result.available === false) {
    throw new Error(availabilityMessage(status === "unavailable" ? "unavailable" : "full"));
  }
  return date;
}
async function updateDateCapacityHint(input, statusElement, pieces) {
  if (!input || !statusElement) return;
  const date = String(input.value || "").split("T")[0];
  statusElement.className = "date-capacity-status";
  statusElement.hidden = false;
  if (!date) {
    statusElement.textContent = "";
    statusElement.hidden = true;
    return;
  }
  statusElement.textContent = t("availabilityChecking");
  statusElement.classList.add("checking");
  try {
    const result = await fetchDateCapacity(date, pieces);
    if (String(input.value || "").split("T")[0] !== date) return;
    statusElement.className = "date-capacity-status";
    const status = result.status || (result.blocked ? "unavailable" : (result.available === false ? "full" : "available"));
    if (status === "available" && result.available !== false) {
      // Available dates need no extra copy; the client can continue directly.
      statusElement.textContent = "";
      statusElement.hidden = true;
    } else if (status === "limited" && result.available !== false) {
      statusElement.textContent = availabilityMessage("limited");
      statusElement.classList.add("limited");
    } else if (status === "unavailable") {
      statusElement.textContent = availabilityMessage("unavailable");
      statusElement.classList.add("unavailable");
    } else {
      statusElement.textContent = availabilityMessage("full");
      statusElement.classList.add("unavailable");
    }
  } catch (error) {
    if (String(input.value || "").split("T")[0] !== date) return;
    statusElement.className = "date-capacity-status checking";
    statusElement.textContent = t("availabilityError");
  }
}
function normalizeDzPhone(value) {
  return String(value || "").replace(/\D/g, "");
}
function isValidDzPhone(value) {
  return /^(05|06|07)\d{8}$/.test(normalizeDzPhone(value));
}
function updateDzPhoneValidity(input) {
  if (!input) return;
  if (!input.value.trim()) { input.setCustomValidity(""); return; }
  input.setCustomValidity(isValidDzPhone(input.value) ? "" : "Veuillez saisir un numéro algérien valide commençant par 05, 06 ou 07 (10 chiffres). ");
}
function bindDzPhoneValidation(selector) {
  const input = $(selector);
  if (!input) return;
  const validate = () => updateDzPhoneValidity(input);
  input.addEventListener("input", validate);
  input.addEventListener("blur", validate);
}
bindDzPhoneValidation('#checkoutForm [name="phone"]');
bindDzPhoneValidation('#customForm [name="phone"]');

function setDeliveryFields(select, wrapper, input) {
  const isPickup = select.value === "pickup";
  if (wrapper) wrapper.classList.toggle("hidden", isPickup);
  const fields = wrapper ? Array.from(wrapper.querySelectorAll("input")) : (input ? [input] : []);
  fields.forEach(field => { field.required = !isPickup; if (isPickup) field.value = ""; });
}
function renderOrderReview(order) {
  pendingOrderDraft = order;
  const items = order.items || [];
  const lines = items.map(item => {
    const subtotal = item.unitPrice === null ? "Sur devis" : money((Number(item.unitPrice) || 0) * item.quantity);
    return `<div class="review-item"><span>${escapeHtml(item.name)}${item.variantName ? " — " + escapeHtml(item.variantName) : ""}${item.supplementNames?.length ? `<small class="review-options">Suppléments : ${escapeHtml(item.supplementNames.join(", "))}</small>` : ""} × ${Number(item.quantity)}</span><b>${subtotal}</b></div>`;
  }).join("");
  const needsQuote = !items.length || items.some(item => item.unitPrice === null);
  const deliveryFeeLabel = order.deliveryMode === "pickup" ? money(0) : (storefrontConfig.deliveryFee === null ? "À confirmer" : money(storefrontConfig.deliveryFee));
  const totalLabel = needsQuote || (order.deliveryMode !== "pickup" && storefrontConfig.deliveryFee === null) ? "À confirmer" : money(order.items.reduce((sum,item)=>sum+(Number(item.unitPrice)||0)*Number(item.quantity||0),0)+(order.deliveryMode === "pickup" ? 0 : Number(storefrontConfig.deliveryFee||0)));
  $("#orderReview").innerHTML = `<div class="review-card">
      <h3>Votre sélection</h3>${lines || "<p>Commande personnalisée — montant à confirmer avec notre équipe.</p>"}
      <div class="review-item"><span>Frais de livraison</span><b>${deliveryFeeLabel}</b></div>
      <div class="review-total"><span>Total estimé</span><b>${totalLabel}</b></div>
    </div>
    <div class="review-card"><h3>Vos informations</h3>
      <div class="order-info-grid">
        <p><b>Nom :</b> ${escapeHtml(order.name)}</p>
        <p><b>Téléphone :</b> ${escapeHtml(order.phone)}</p>
        <p><b>Date souhaitée :</b> ${escapeHtml(order.date || "À convenir")}</p>
        <p><b>Heure souhaitée :</b> ${escapeHtml(order.time || "À convenir")}</p>
        <p><b>Réception :</b> ${order.deliveryMode === "pickup" ? "Moi-même" : "Livraison"}</p>
        ${order.deliveryMode === "delivery" ? `<p><b>Adresse :</b> ${escapeHtml(order.address || "Non renseignée")}</p>` : ""}
        ${order.occasion ? `<p><b>Occasion :</b> ${escapeHtml(order.occasion)}</p>` : ""}
        <p class="order-info-wide"><b>Remarques :</b> ${escapeHtml(order.notes || "—")}</p>
      </div>
    </div>`;
  $("#checkoutSteps").classList.remove("hidden");
  $("#checkoutStepOne").classList.add("hidden");
  $("#checkoutStepTwo").classList.remove("hidden");
  $("#checkoutSuccess").classList.add("hidden");
  $("#stepBadge1").classList.remove("active");
  $("#stepBadge2").classList.add("active");
  $("#checkoutModal").classList.add("show");
}
async function confirmPendingOrder() {
  if (!pendingOrderDraft || submittingOrder) return;
  submittingOrder=true;
  const button=$("#confirmOrderButton"), message=$("#checkoutSubmitMsg");
  button.disabled=true;message.textContent="Enregistrement sécurisé de votre commande…";
  try {
    const saved=await submitOrderToSheets(pendingOrderDraft);
    confirmedReceiptOrder={...pendingOrderDraft,...saved,wantedDate:saved.wantedDate||pendingOrderDraft.date||'',time:saved.time||pendingOrderDraft.time||'',status:saved.status||"Nouvelle"};
    if (pendingOrderDraft.type === "Panier") clearCart();
    $("#checkoutStepTwo").classList.add("hidden");
    $("#checkoutStepOne").classList.add("hidden");
    $("#checkoutSuccess").classList.remove("hidden");
    $("#checkoutSteps").classList.add("hidden");
    $("#confirmedOrderReference").textContent=confirmedReceiptOrder.id;
    $("#receiptDownloadMsg").textContent=saved.status === "À vérifier" ? "Votre demande a bien été reçue. Notre équipe vérifiera cette commande avant confirmation." : "Bon de commande A5 prêt à télécharger en image PNG.";
    $("#stepBadge2").classList.remove("active");
  } catch(error) {
    message.textContent=error.message||"Une erreur est survenue.";
    button.disabled=false;
  } finally { submittingOrder=false; }
}
function finishCheckout() {
  closeCheckout();
  const success=$("#checkoutSuccess");
  if(success)success.classList.add("hidden");
  const form=$("#checkoutForm");if(form)form.reset();
  const customForm=$("#customForm");if(customForm)customForm.reset();
  $("#quotePreview")?.classList.add("hidden");
  pendingQuoteRequest=null;
  confirmedReceiptOrder=null;
  setDeliveryFields($("#checkoutDeliveryMode"), $("#checkoutDeliveryFields"), $("#checkoutAddress"));
}

function startPreselectedPack(packProducts) {
  const uniqueProducts = [];
  const seen = new Set();
  (Array.isArray(packProducts) ? packProducts : []).forEach(product => {
    if (!product || !product.id) return;
    const id = String(product.id);
    if (seen.has(id)) return;
    seen.add(id);
    uniqueProducts.push(product);
  });
  if (!uniqueProducts.length) { alert("Ce pack ne contient aucun article disponible."); return; }
  if (Array.isArray(pendingDigitalPackQueue)) {
    alert("Un pack est déjà en cours de sélection. Terminez-le ou fermez la fiche produit avant de continuer.");
    return;
  }
  pendingDigitalPackQueue = uniqueProducts.slice();
  pendingDigitalPackWaitingId = "";
  addNextDigitalPackItem();
}
function addDigitalMenuPack(menuId) {
  const menu = digitalMenus.find(item => String(item.id || "") === String(menuId));
  if (!menu) return;
  const ids = Array.isArray(menu.items) ? menu.items.map(String) : [];
  const packProducts = ids.map(id => products.find(product => String(product.id) === id)).filter(Boolean);
  startPreselectedPack(packProducts);
}
function addPromotionPack(promotionId) {
  if (Array.isArray(pendingDigitalPackQueue)) {
    alert("Un pack est déjà en cours de sélection. Terminez-le ou fermez la fiche produit avant de continuer.");
    return;
  }
  const promo = activePromotions().find(item => String(item.id) === String(promotionId));
  if (!promo) { alert("Cette offre n’est plus disponible. Actualisez la boutique."); return; }
  const packProducts = promotionRelatedProducts(promo);
  if (!packProducts.length) { alert("Cette offre ne contient aucun article disponible."); return; }

  // A promo card represents a ready-made pack: apply this exact campaign and
  // queue every product selected in Admin. Its code (when present) is carried
  // automatically into checkout with the selected promotion ID.
  activePromotionProductFilter = Array.isArray(promo.productIds) ? promo.productIds.map(String) : [];
  appliedPromotionId = String(promo.id);
  const codeInput = $("#promoCodeInput");
  if (codeInput) codeInput.value = String(promo.code || "").trim();
  renderPromotionBanner();
  renderProducts();
  renderProductBrowse();
  renderFeaturedProducts();
  renderCart();
  startPreselectedPack(packProducts);
}
function addNextDigitalPackItem() {
  if (!Array.isArray(pendingDigitalPackQueue) || !pendingDigitalPackQueue.length) {
    pendingDigitalPackQueue = null;
    pendingDigitalPackWaitingId = "";
    renderCart();
    openCart();
    return;
  }
  const product = pendingDigitalPackQueue.shift();
  if (productVariants(product).length) {
    pendingDigitalPackWaitingId = String(product.id);
    openProduct(product.id);
    const help = document.createElement("p");
    help.className = "form-note digital-pack-choice-note";
    help.textContent = "Choisissez l’option obligatoire pour continuer l’ajout automatique de ce pack.";
    document.querySelector("#modalContent .modal-layout > div:last-child")?.prepend(help);
    return;
  }
  const key = cartKey(product, "", []);
  const quantity = minOrderQuantity(product);
  cart[key] = Number(cart[key] || 0) + quantity;
  persistCart();
  renderCart();
  addNextDigitalPackItem();
}
function renderDigitalMenu() {
  const area = $("#digitalMenusArea");
  if (!area) return;
  if (!catalogLoaded) { area.innerHTML = ""; return; }
  const menus = Array.isArray(digitalMenus) ? digitalMenus : [];
  if (!menus.length) {
    area.innerHTML = '<div class="empty digital-menu-empty">Aucun menu digital publié pour le moment.</div>';
    return;
  }

  const selectedMenu = menus.find(menu => String(menu.id || "") === String(selectedDigitalMenuId));
  if (selectedMenu) {
    const chosenIds = Array.isArray(selectedMenu.items) ? selectedMenu.items.map(String) : [];
    const chosenProducts = chosenIds.map(id => products.find(p => String(p.id) === id)).filter(Boolean);
    const image = safeImageUrl(selectedMenu.image);
    area.innerHTML = `<button type="button" class="digital-back-btn" data-back-to-digital-menus>‹ Tous les menus digitaux</button>
      <article class="digital-menu-detail-head ${image ? "has-image" : "no-image"}">
        ${image ? `<div class="digital-menu-detail-image"><img src="${escapeHtml(image)}" alt="${escapeHtml(selectedMenu.title)}" loading="lazy"></div>` : ""}
        <div class="digital-menu-detail-copy"><span class="eyebrow">MENU DIGITAL</span><h3>${escapeHtml(selectedMenu.title)}</h3>${selectedMenu.subtitle ? `<strong>${escapeHtml(selectedMenu.subtitle)}</strong>` : ""}<p>${escapeHtml(selectedMenu.description || "Découvrez les articles de cette sélection.")}</p></div>
      </article>
      <div class="digital-menu-products-heading"><div><span class="eyebrow">LA SÉLECTION</span><h3>Articles de ce menu</h3></div><span>${chosenProducts.length} article(s)</span></div>
      ${chosenProducts.length ? `<div class="product-grid digital-menu-products-grid">${chosenProducts.map(product => productCardMarkup(product)).join("")}</div>` : '<div class="empty">Aucun article disponible dans ce menu pour le moment.</div>'}`;
    return;
  }

  area.innerHTML = `<div class="digital-menu-grid">${menus.map(menu => {
    const image = safeImageUrl(menu.image);
    const productCount = Array.isArray(menu.items) ? menu.items.length : 0;
    return `<article class="digital-menu-tile">
      ${image ? `<div class="digital-menu-tile-image"><img src="${escapeHtml(image)}" alt="${escapeHtml(menu.title || "Menu digital")}" loading="lazy"></div>` : `<div class="digital-menu-tile-placeholder">☷</div>`}
      <div class="digital-menu-tile-copy"><span class="eyebrow">SÉLECTION SPÉCIALE</span><h3>${escapeHtml(menu.title || "Menu digital")}</h3>${menu.subtitle ? `<strong>${escapeHtml(menu.subtitle)}</strong>` : ""}<p>${escapeHtml(menu.description || "Découvrez notre sélection spéciale.")}</p><small>${productCount} article(s) dans ce menu</small><button type="button" class="primary-btn" data-open-digital-menu="${escapeHtml(menu.id || "")}">Sélectionner le pack</button></div>
    </article>`;
  }).join("")}</div>`;
}
function storefrontPageFromHash() {
  const hash = window.location.hash;
  if (hash === "#menus-digitaux") return "digital";
  if (hash === "#menus-formules") return "formulas";
  if (hash === "#avis-clients") return "reviews";
  return "products";
}
function navigateStorefrontPage(page, options = {}) {
  const next = ["products", "formulas", "digital", "reviews"].includes(page) ? page : "products";
  activeStorefrontPage = next;
  const productsPage = document.getElementById("nos-produits");
  const formulasPage = document.getElementById("boutique");
  const digitalPage = document.getElementById("menus-digitaux");
  const reviewsPage = document.getElementById("avis-clients");
  productsPage?.classList.toggle("hidden", next !== "products");
  formulasPage?.classList.toggle("hidden", next !== "formulas");
  digitalPage?.classList.toggle("hidden", next !== "digital");
  reviewsPage?.classList.toggle("hidden", next !== "reviews");
  document.querySelectorAll("[data-storefront-page]").forEach(link => {
    const active = link.dataset.storefrontPage === next;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (next === "digital") { selectedDigitalMenuId = ""; renderDigitalMenu(); }
  else if (next === "formulas") { selectedDigitalMenuId = ""; renderProducts(); }
  else if (next === "reviews") renderPublicReviews();
  else { renderProductBrowse(); }
  if (options.updateHash) {
    const hash = next === "digital" ? "#menus-digitaux" : (next === "formulas" ? "#menus-formules" : (next === "reviews" ? "#avis-clients" : "#nos-produits"));
    if (window.location.hash !== hash) window.history.pushState({storefrontPage:next}, "", hash);
  }
  if (options.scroll) {
    const target = next === "digital" ? digitalPage : (next === "formulas" ? formulasPage : (next === "reviews" ? reviewsPage : productsPage));
    target?.scrollIntoView({behavior:"smooth", block:"start"});
  }
}

function renderBranding() {
  const logoUrl = safeImageUrl(branding?.logoUrl);
  document.querySelectorAll('[data-brand-logo]').forEach(img => {
    if (logoUrl) { img.src = logoUrl; img.classList.remove('hidden'); }
    else { img.removeAttribute('src'); img.classList.add('hidden'); }
  });
  document.querySelectorAll('[data-brand-fallback]').forEach(el => el.classList.toggle('hidden', !!logoUrl));
  const faviconUrl = safeImageUrl(branding?.faviconUrl);
  const favicon = $('#siteFavicon');
  if (favicon) {
    if (faviconUrl) favicon.href = faviconUrl;
    else favicon.removeAttribute('href');
  }
}

function renderSocialLinks() {
  const area = $("#socialLinks");
  if (!area) return;
  // Admin-configured links take precedence; official Mouni's Touch profiles are the fallback.
  const instagram = String(socialLinks?.instagram || "").trim() || "https://www.instagram.com/mounis.touch/";
  const tiktok = String(socialLinks?.tiktok || "").trim() || "https://www.tiktok.com/@mounis.touch";
  const facebook = String(socialLinks?.facebook || "").trim();
  const links = [];
  if (/^https:\/\/(?:www\.)?tiktok\.com\//i.test(tiktok) || /^https:\/\/vm\.tiktok\.com\//i.test(tiktok)) {
    links.push(`<a class="social-brand-link" href="${escapeHtml(tiktok)}" target="_blank" rel="noopener noreferrer" aria-label="TikTok Mouni's Touch"><span class="social-brand-circle"><svg data-brand="tiktok" viewBox="0 0 24 24" aria-hidden="true"><path class="tiktok-cyan" d="M12.525.02h3.914c.05 1.56.67 3.05 1.73 4.16 1.11 1.08 2.59 1.62 4.08 1.74v3.9c-1.54-.04-3.07-.4-4.45-1.08-.62-.28-1.2-.65-1.75-1.04v8.95c-.03 2.08-.83 4.05-2.3 5.54-1.47 1.49-3.43 2.28-5.5 2.31-2.08.03-4.06-.75-5.55-2.22C1.2 20.8.42 18.8.39 16.75c-.02-2.06.77-4.04 2.23-5.52 1.45-1.48 3.42-2.31 5.49-2.31.4 0 .8.03 1.2.1v3.97c-.4-.12-.8-.19-1.2-.19-1.02 0-1.99.4-2.71 1.12-.72.72-1.13 1.68-1.13 2.7 0 1.02.4 1.99 1.12 2.71.72.72 1.68 1.13 2.7 1.13 1.02 0 1.99-.4 2.71-1.12.73-.72 1.14-1.68 1.14-2.7L12.525.02z" transform="translate(-.35 .3)"/><path class="tiktok-red" d="M12.525.02h3.914c.05 1.56.67 3.05 1.73 4.16 1.11 1.08 2.59 1.62 4.08 1.74v3.9c-1.54-.04-3.07-.4-4.45-1.08-.62-.28-1.2-.65-1.75-1.04v8.95c-.03 2.08-.83 4.05-2.3 5.54-1.47 1.49-3.43 2.28-5.5 2.31-2.08.03-4.06-.75-5.55-2.22C1.2 20.8.42 18.8.39 16.75c-.02-2.06.77-4.04 2.23-5.52 1.45-1.48 3.42-2.31 5.49-2.31.4 0 .8.03 1.2.1v3.97c-.4-.12-.8-.19-1.2-.19-1.02 0-1.99.4-2.71 1.12-.72.72-1.13 1.68-1.13 2.7 0 1.02.4 1.99 1.12 2.71.72.72 1.68 1.13 2.7 1.13 1.02 0 1.99-.4 2.71-1.12.73-.72 1.14-1.68 1.14-2.7L12.525.02z" transform="translate(.35 .1)"/><path class="tiktok-black" d="M12.525.02h3.914c.05 1.56.67 3.05 1.73 4.16 1.11 1.08 2.59 1.62 4.08 1.74v3.9c-1.54-.04-3.07-.4-4.45-1.08-.62-.28-1.2-.65-1.75-1.04v8.95c-.03 2.08-.83 4.05-2.3 5.54-1.47 1.49-3.43 2.28-5.5 2.31-2.08.03-4.06-.75-5.55-2.22C1.2 20.8.42 18.8.39 16.75c-.02-2.06.77-4.04 2.23-5.52 1.45-1.48 3.42-2.31 5.49-2.31.4 0 .8.03 1.2.1v3.97c-.4-.12-.8-.19-1.2-.19-1.02 0-1.99.4-2.71 1.12-.72.72-1.13 1.68-1.13 2.7 0 1.02.4 1.99 1.12 2.71.72.72 1.68 1.13 2.7 1.13 1.02 0 1.99-.4 2.71-1.12.73-.72 1.14-1.68 1.14-2.7L12.525.02z"/></svg></span><span class="social-brand-label">TikTok</span></a>`);
  }
  if (/^https:\/\/(?:www\.)?instagram\.com\//i.test(instagram)) {
    links.push(`<a class="social-brand-link" href="${escapeHtml(instagram)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram Mouni's Touch"><span class="social-brand-circle"><svg data-brand="instagram" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="socialInstagramGradient" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".65" stop-color="#D62976"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.55" cy="6.55" r="1.1"/></svg></span><span class="social-brand-label">Instagram</span></a>`);
  }
  if (/^https:\/\/(?:www\.)?facebook\.com\//i.test(facebook)) {
    links.push(`<a class="social-brand-link" href="${escapeHtml(facebook)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook Mouni's Touch"><span class="social-brand-circle"><svg data-brand="facebook" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.4 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.3v2.2H7.5V13h2.7v8z"/></svg></span><span class="social-brand-label">Facebook</span></a>`);
  }
  if (!links.length) { area.classList.add("hidden"); area.innerHTML = ""; return; }
  area.classList.remove("hidden");
  area.innerHTML = `<span class="social-follow-title" role="heading" aria-level="3">Suivez nos créations</span>${links.join("")}`;
}
function renderPublicReviews() {
  const section = $("#reviewsSection");
  const grid = $("#reviewsGrid");
  const summary = $("#reviewsSummary");
  const emptyState = $("#reviewsEmptyState");
  if (!section || !grid || !summary) return;

  // The public storefront API already filters to reviews with status "Publié".
  const approvedReviews = Array.isArray(publicReviews)
    ? publicReviews.filter(review => review && String(review.comment || "").trim())
    : [];

  // Keep the reviews area completely hidden until at least one review is published.
  if (!approvedReviews.length) {
    section.classList.add("hidden");
    if (emptyState) emptyState.classList.remove("hidden");
    summary.innerHTML = "";
    grid.innerHTML = "";
    syncStorefrontSidebarAvailability();
    return;
  }

  if (emptyState) emptyState.classList.add("hidden");
  section.classList.remove("hidden");
  const ratings = approvedReviews.map(review => {
    const value = Number(review.rating || 0);
    return Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;
  });
  const avg = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  summary.innerHTML = `<strong>${avg.toFixed(1)} / 5</strong><span aria-label="Note moyenne">${"★".repeat(Math.round(avg))}${"☆".repeat(5-Math.round(avg))}</span><small>${approvedReviews.length} avis publié${approvedReviews.length > 1 ? "s" : ""}</small>`;

  grid.innerHTML = approvedReviews.map(review => {
    const rating = Number.isFinite(Number(review.rating)) ? Math.max(0, Math.min(5, Number(review.rating))) : 0;
    const photo = safeImageUrl(review.photo);
    return `<article class="review-card-public"><div class="review-stars" aria-label="${rating} sur 5">${"★".repeat(rating)}${"☆".repeat(5-rating)}</div><p>${escapeHtml(review.comment)}</p>${photo ? `<img src="${escapeHtml(photo)}" alt="Photo partagée par ${escapeHtml(review.name || "un client")}" loading="lazy">` : ""}<b>${escapeHtml(review.name || "Client")}</b>${review.date ? `<small class="review-date">${escapeHtml(review.date)}</small>` : ""}</article>`;
  }).join("");
  syncStorefrontSidebarAvailability();
}
function openCheckoutStepOne() {
  if (!cartEntries().length) { alert(t("empty")); return; }
  closeCart();
  $("#checkoutForm").reset();
  setDeliveryFields($("#checkoutDeliveryMode"), $("#checkoutDeliveryFields"), $("#checkoutAddress"));
  $("#checkoutStepTwo").classList.add("hidden");
  $("#checkoutSuccess").classList.add("hidden");
  $("#checkoutSteps").classList.remove("hidden");
  $("#checkoutStepOne").classList.remove("hidden");
  $("#confirmOrderButton").disabled = false;
  $("#checkoutSubmitMsg").textContent = "";
  $("#stepBadge1").classList.add("active");
  $("#stepBadge2").classList.remove("active");
  $("#checkoutModal").classList.add("show");
}
function closeCheckout() {
  $("#checkoutModal").classList.remove("show");
  pendingOrderDraft = null;
  submittingOrder = false;
  const button = $("#confirmOrderButton");
  if (button) button.disabled = false;
}
function goBackToCheckout() {
  $("#checkoutSteps").classList.remove("hidden");
  $("#checkoutStepTwo").classList.add("hidden");
  $("#checkoutStepOne").classList.remove("hidden");
  $("#stepBadge2").classList.remove("active");
  $("#stepBadge1").classList.add("active");
}

$("#homeQuickBrowse")?.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-home-page]");
  if (pageButton?.dataset.homePage === "digital") {
    navigateStorefrontPage("digital", {updateHash:true, scroll:true});
    return;
  }
  const button = event.target.closest("[data-home-jump]");
  if (!button) return;
  const target = document.getElementById(button.dataset.homeJump);
  if (!target || target.classList.contains("hidden")) return;
  if (activeStorefrontPage !== "products") navigateStorefrontPage("products", {updateHash:true, scroll:false});
  target.scrollIntoView({behavior:"smooth", block:"start"});
});
["#homePopularProducts", "#homeFeaturedProducts", "#homeComboGrid"].forEach(selector => {
  const container = $(selector);
  if (!container) return;
  container.addEventListener("click", event => {
    const favoriteButton = event.target.closest("[data-favorite-id]");
    if (favoriteButton) {
      const id = String(favoriteButton.dataset.favoriteId);
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      persistFavorites(); renderFeaturedProducts(); renderProductBrowse(); return;
    }
    const addButton = event.target.closest("[data-add-product]");
    if (addButton) { addToCart(addButton.dataset.addProduct); return; }
    const detailsButton = event.target.closest("[data-product-id]");
    if (detailsButton) { openProduct(detailsButton.dataset.productId); return; }
    const card = event.target.closest("[data-product-card-id]");
    if (card && !event.target.closest("button,a,input,select,textarea")) openProduct(card.dataset.productCardId);
  });
});
$("#homeDigitalMenuGrid")?.addEventListener("click", event => {
  const button = event.target.closest("[data-open-home-digital-menu]");
  if (button) addDigitalMenuPack(button.dataset.openHomeDigitalMenu);
});
$("#homeCombosSection")?.addEventListener("click", event => {
  const link = event.target.closest('a[data-storefront-page="digital"]');
  if (!link) return;
  event.preventDefault();
  navigateStorefrontPage("digital", {updateHash:true, scroll:true});
});
$("#promotionBanner")?.addEventListener("click", event => {
  if (!event.target.closest("[data-home-offer-shop]")) return;
  const target = $("#productBrowseAll");
  target?.scrollIntoView({behavior:"smooth", block:"start"});
});

$("#browseCategoriesButton")?.addEventListener("click", () => {
  activePromotionProductFilter = null;
  // Keep this entry point useful from every storefront section: return to the
  // product page, refresh the currently selected category, then bring the
  // category cards into view so the visitor can choose a different universe.
  if (activeStorefrontPage !== "products") {
    navigateStorefrontPage("products", {updateHash:true, scroll:false});
  } else {
    renderProductBrowse();
  }
  const chooser = $("#productCategoryChooser");
  const selectedButton = chooser
    ? [...chooser.querySelectorAll("[data-select-product-category]")].find(button => button.dataset.selectProductCategory === activeProductBrowseCategory)
    : null;
  chooser?.scrollIntoView({behavior:"smooth", block:"center"});
  chooser?.classList.add("is-browse-highlighted");
  window.setTimeout(() => chooser?.classList.remove("is-browse-highlighted"), 1050);
  window.setTimeout(() => selectedButton?.focus({preventScroll:true}), 180);
});

// Keep category and product interactions on their own persistent containers.
// This avoids relying on a grandparent listener while the horizontal rail is dragged.
$("#productCategoryChooser")?.addEventListener("click", event => {
  const categoryChoice = event.target.closest("[data-select-product-category]");
  if (!categoryChoice) return;
  event.preventDefault();
  event.stopPropagation();
  const nextCategory = categoryChoice.dataset.selectProductCategory;
  activePromotionProductFilter = null;
  if (productBrowseCategories().some(category => category.key === nextCategory)) {
    selectProductBrowseCategory(nextCategory);
    window.setTimeout(() => productBrowseViewportElement()?.scrollIntoView({behavior:"smooth", block:"nearest"}), 80);
  }
});
$("#productBrowseAllGrid")?.addEventListener("click", event => {
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) {
    event.preventDefault(); event.stopPropagation();
    const id = String(favoriteButton.dataset.favoriteId);
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    persistFavorites(); renderProductBrowse(); return;
  }
  const quantityButton = event.target.closest("[data-card-qty-step]");
  if (quantityButton) {
    event.preventDefault(); event.stopPropagation();
    const card = quantityButton.closest("[data-product-card-id]");
    const product = products.find(item => String(item.id) === String(card?.dataset.productCardId || ""));
    const output = card?.querySelector("[data-card-quantity]");
    if (product && output) {
      const next = normalizeOrderQuantity(Number(output.textContent || minOrderQuantity(product)) + Number(quantityButton.dataset.cardQtyStep || 0) * orderQuantityStep(product), product);
      output.textContent = String(next);
    }
    return;
  }
  const quickAddButton = event.target.closest("[data-quick-add-product]");
  if (quickAddButton) {
    event.preventDefault(); event.stopPropagation();
    const card = quickAddButton.closest("[data-product-card-id]");
    const id = String(quickAddButton.dataset.quickAddProduct || "");
    const product = products.find(item => String(item.id) === id);
    if (!product || !card) return;
    const variantSelect = card.querySelector("[data-card-variant]");
    const variantId = variantSelect ? String(variantSelect.value || "") : "";
    if (productVariants(product).length && !findVariant(product, variantId)) {
      toast("Choisissez une option principale avant l’ajout au panier.");
      variantSelect?.focus();
      return;
    }
    const quantity = Number(card.querySelector("[data-card-quantity]")?.textContent || minOrderQuantity(product));
    addToCart(id, normalizeOrderQuantity(quantity, product), variantId, [], true);
    return;
  }
  const addButton = event.target.closest("[data-add-product]");
  if (addButton) { event.preventDefault(); event.stopPropagation(); addToCart(addButton.dataset.addProduct); return; }
  const detailsButton = event.target.closest("[data-product-id]");
  if (detailsButton) { event.preventDefault(); event.stopPropagation(); openProduct(detailsButton.dataset.productId); return; }
  const card = event.target.closest("[data-product-card-id]");
  if (card && !event.target.closest("button,a,input,select,textarea")) {
    event.preventDefault(); event.stopPropagation(); openProduct(card.dataset.productCardId);
  }
});
$("#productBrowseAllGrid")?.addEventListener("keydown", event => {
  const card = event.target.closest("[data-product-card-id]");
  if (!card || event.target !== card || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  openProduct(card.dataset.productCardId);
});
$("#productBrowseSearch")?.addEventListener("input", renderProductBrowse);
$("#productBrowseSort")?.addEventListener("change", event => { sortMode = event.target.value; renderProductBrowse(); renderProducts(); });
function selectProductBrowseCategory(categoryKey) {
  if (!productBrowseCategories().some(category => category.key === categoryKey)) return;
  activeProductBrowseCategory = categoryKey;
  const search = $("#productBrowseSearch"); if (search) search.value = "";
  renderProductBrowse();
  const chooser = $("#productCategoryChooser");
  const selectedButton = chooser ? [...chooser.querySelectorAll("[data-select-product-category]")].find(button => button.dataset.selectProductCategory === categoryKey) : null;
  if (chooser && selectedButton && chooser.scrollWidth > chooser.clientWidth + 2) {
    const centeredLeft = selectedButton.offsetLeft - chooser.offsetLeft - (chooser.clientWidth - selectedButton.offsetWidth) / 2;
    chooser.scrollTo({left:Math.max(0, centeredLeft), behavior:"smooth"});
  }
  const viewport = productBrowseViewportElement();
  if (viewport) viewport.scrollTop = 0;
  const grid = $("#productBrowseAllGrid");
  if (grid) grid.scrollTop = 0;
}
function moveProductBrowseCategory(direction) {
  const categories = productBrowseCategories();
  if (categories.length < 2) return;
  const current = categories.findIndex(category => category.key === activeProductBrowseCategory);
  const next = current + Number(direction || 0);
  if (next < 0 || next >= categories.length) return;
  selectProductBrowseCategory(categories[next].key);
}

// R41 — aucune progression automatique : seule une action de catégorie déclenche un changement.
// R41 — chargement progressif, avec bouton de secours si IntersectionObserver n'est pas disponible.
$("#productBrowseLoadMoreButton")?.addEventListener("click", appendNextProductBrowseBatch);
window.addEventListener("resize", () => {
  const nextBatchSize = productBrowseBatchSize();
  if (catalogLoaded && nextBatchSize !== productBrowseLastBatchSize) {
    renderProductBrowse({forceReset:true});
  } else {
    window.requestAnimationFrame(() => updateProductBrowseViewport());
  }
}, {passive:true});

// R41 — flèche Retour en haut : fixe au milieu du côté droit de l'écran.
(() => {
  const button = $("#backToTop");
  if (!button) return;
  let scheduled = false;
  const update = () => {
    button.classList.toggle("is-visible", window.scrollY > 420);
    scheduled = false;
  };
  window.addEventListener("scroll", () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(update);
  }, {passive:true});
  button.addEventListener("click", () => window.scrollTo({top:0, behavior:"smooth"}));
  update();
})();

// Catalogue interactions.
$("#productGrid").addEventListener("click", event => {
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) {
    const id = String(favoriteButton.dataset.favoriteId);
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    persistFavorites(); renderProducts(); return;
  }
  const addButton = event.target.closest("[data-add-product]");
  if (addButton) { addToCart(addButton.dataset.addProduct); return; }
  const detailsButton = event.target.closest("[data-product-id]");
  if (detailsButton) { openProduct(detailsButton.dataset.productId); return; }
  const card = event.target.closest("[data-product-card-id]");
  if (card && !event.target.closest("button,a,input,select,textarea")) openProduct(card.dataset.productCardId);
});
document.addEventListener("click", event => {
  const control = event.target.closest("[data-slider-target][data-slider-direction]");
  if (!control) return;
  const slider = document.getElementById(control.dataset.sliderTarget);
  if (!slider) return;
  const card = slider.querySelector(".product-card");
  const distance = card ? card.getBoundingClientRect().width + 18 : Math.max(240, slider.clientWidth * 0.8);
  slider.scrollBy({left: distance * Number(control.dataset.sliderDirection), behavior: "smooth"});
});
$("#formulaFilters").addEventListener("click", event => {
  const button = event.target.closest("[data-formula-cat]");
  if (!button) return;
  activeFormulaCat = button.dataset.formulaCat;
  document.querySelectorAll("#formulaFilters [data-formula-cat]").forEach(item => {
    const active = item === button;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  renderProducts();
});
$("#productSearch").addEventListener("input", renderProducts);
function storefrontSidebarIsDesktop() {
  return window.matchMedia("(min-width: 1024px)").matches;
}
function closeMobileStorefrontSidebar() {
  if (storefrontSidebarIsDesktop()) return;
  document.body.classList.remove("storefront-sidebar-open");
  const nav = $("#storefrontNav");
  const backdrop = $("#storefrontNavBackdrop");
  const toggle = $("#storefrontMenuToggle");
  nav?.setAttribute("aria-hidden", "true");
  backdrop?.classList.remove("show");
  backdrop?.setAttribute("aria-hidden", "true");
  toggle?.setAttribute("aria-expanded", "false");
  toggle?.setAttribute("aria-label", "Ouvrir la navigation");
  toggle?.setAttribute("title", "Ouvrir la navigation");
}
function openMobileStorefrontSidebar() {
  if (storefrontSidebarIsDesktop()) return;
  document.body.classList.add("storefront-sidebar-open");
  const nav = $("#storefrontNav");
  const backdrop = $("#storefrontNavBackdrop");
  const toggle = $("#storefrontMenuToggle");
  nav?.setAttribute("aria-hidden", "false");
  backdrop?.classList.add("show");
  backdrop?.setAttribute("aria-hidden", "false");
  toggle?.setAttribute("aria-expanded", "true");
  toggle?.setAttribute("aria-label", "Fermer la navigation");
  toggle?.setAttribute("title", "Fermer la navigation");
  $("#storefrontNavClose")?.focus({preventScroll:true});
}
$("#storefrontMenuToggle")?.addEventListener("click", () => {
  if (storefrontSidebarIsDesktop()) {
    const collapsed = document.body.classList.toggle("storefront-sidebar-collapsed");
    const button = $("#storefrontMenuToggle");
    button?.setAttribute("aria-expanded", String(!collapsed));
    button?.setAttribute("aria-label", collapsed ? "Développer la navigation" : "Réduire la navigation");
    button?.setAttribute("title", collapsed ? "Développer la navigation" : "Réduire la navigation");
    return;
  }
  if (document.body.classList.contains("storefront-sidebar-open")) closeMobileStorefrontSidebar();
  else openMobileStorefrontSidebar();
});
$("#storefrontNavClose")?.addEventListener("click", closeMobileStorefrontSidebar);
$("#storefrontNavBackdrop")?.addEventListener("click", closeMobileStorefrontSidebar);
$("#howToOrderDone")?.addEventListener("click", () => $("#howToOrderDialog")?.close());
$("#storefrontNav")?.addEventListener("click", event => {
  const action = event.target.closest("[data-storefront-action]");
  const jump = event.target.closest("[data-storefront-jump]");
  const pageLink = event.target.closest("[data-storefront-page]");
  if (action) {
    event.preventDefault();
    closeMobileStorefrontSidebar();
    document.querySelectorAll("#storefrontNav [data-nav-key]").forEach(item => item.removeAttribute("aria-current"));
    action.setAttribute("aria-current", "location");
    if (action.dataset.storefrontAction === "quote") {
      const toggle = $("#customOrderToggle");
      const form = $("#orderForm");
      if (form?.classList.contains("hidden")) toggle?.click();
      else form?.scrollIntoView({behavior:"smooth", block:"start"});
    } else if (action.dataset.storefrontAction === "help") {
      const dialog = $("#howToOrderDialog");
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
      else dialog?.setAttribute("open", "");
    }
    return;
  }
  if (jump) {
    event.preventDefault();
    const targetId = jump.dataset.storefrontJump;
    const target = document.getElementById(targetId);
    closeMobileStorefrontSidebar();
    if (!target || target.classList.contains("hidden")) return;
    if (activeStorefrontPage !== "products") navigateStorefrontPage("products", {updateHash:true, scroll:false});
    document.querySelectorAll("#storefrontNav [data-nav-key]").forEach(item => item.removeAttribute("aria-current"));
    jump.setAttribute("aria-current", "location");
    window.requestAnimationFrame(() => target.scrollIntoView({behavior:"smooth", block:"start"}));
    return;
  }
  if (pageLink) {
    event.preventDefault();
    navigateStorefrontPage(pageLink.dataset.storefrontPage, {updateHash:true, scroll:true});
    closeMobileStorefrontSidebar();
  }
});
$("#storefrontNav")?.querySelector('a[href="#contact"]')?.addEventListener("click", event => {
  event.preventDefault();
  closeMobileStorefrontSidebar();
  $("#contact")?.scrollIntoView({behavior:"smooth", block:"start"});
});
window.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMobileStorefrontSidebar();
});
function initializeStorefrontSidebarMode() {
  const nav = $("#storefrontNav");
  const backdrop = $("#storefrontNavBackdrop");
  const toggle = $("#storefrontMenuToggle");
  if (storefrontSidebarIsDesktop()) {
    nav?.setAttribute("aria-hidden", "false");
    toggle?.setAttribute("aria-expanded", "true");
    toggle?.setAttribute("aria-label", "Réduire la navigation");
    toggle?.setAttribute("title", "Réduire la navigation");
  } else {
    nav?.setAttribute("aria-hidden", "true");
    backdrop?.setAttribute("aria-hidden", "true");
    toggle?.setAttribute("aria-expanded", "false");
  }
}
window.addEventListener("resize", () => {
  if (storefrontSidebarIsDesktop()) {
    document.body.classList.remove("storefront-sidebar-open");
    $("#storefrontNav")?.setAttribute("aria-hidden", "false");
    $("#storefrontNavBackdrop")?.classList.remove("show");
    $("#storefrontNavBackdrop")?.setAttribute("aria-hidden", "true");
    const button = $("#storefrontMenuToggle");
    const collapsed = document.body.classList.contains("storefront-sidebar-collapsed");
    button?.setAttribute("aria-expanded", String(!collapsed));
    button?.setAttribute("aria-label", collapsed ? "Développer la navigation" : "Réduire la navigation");
  } else {
    document.body.classList.remove("storefront-sidebar-collapsed");
    closeMobileStorefrontSidebar();
  }
});
initializeStorefrontSidebarMode();
$("#footerReviewLink")?.addEventListener("click", event => {
  event.preventDefault();
  navigateStorefrontPage("reviews", {updateHash:true, scroll:true});
});
$("#openReviewForm")?.addEventListener("click", () => {
  const panel = $("#reviewFormPanel");
  if (!panel) return;
  panel.classList.remove("hidden");
  $("#openReviewForm")?.setAttribute("aria-expanded", "true");
  $("#reviewFeedbackNotice").textContent = "";
  panel.scrollIntoView({behavior:"smooth", block:"nearest"});
  $("#reviewName")?.focus({preventScroll:true});
});
$("#closeReviewForm")?.addEventListener("click", () => {
  $("#reviewFormPanel")?.classList.add("hidden");
  $("#openReviewForm")?.setAttribute("aria-expanded", "false");
});
document.querySelectorAll('a[href="#menus-formules"], a[href="#nos-produits"]').forEach(link => link.addEventListener("click", event => {
  if (link.closest("#storefrontNav")) return;
  const page = link.getAttribute("href") === "#menus-formules" ? "formulas" : "products";
  if (activeStorefrontPage === page) return;
  event.preventDefault();
  navigateStorefrontPage(page, {updateHash:true, scroll:true});
}));
window.addEventListener("popstate", () => navigateStorefrontPage(storefrontPageFromHash(), {scroll:false}));
window.addEventListener("hashchange", () => navigateStorefrontPage(storefrontPageFromHash(), {scroll:false}));
$("#digitalMenusArea")?.addEventListener("click", event => {
  const open = event.target.closest("[data-open-digital-menu]");
  if (open) { addDigitalMenuPack(open.dataset.openDigitalMenu); return; }
  if (event.target.closest("[data-back-to-digital-menus]")) { selectedDigitalMenuId = ""; renderDigitalMenu(); return; }
  const add = event.target.closest("[data-add-product]");
  if (add) { addToCart(add.dataset.addProduct); return; }
  const details = event.target.closest("[data-product-id]");
  if (details) { openProduct(details.dataset.productId); return; }
  const card = event.target.closest("[data-product-card-id]");
  if (card && !event.target.closest("button,a,input,select,textarea")) openProduct(card.dataset.productCardId);
});
$("#promotionBanner")?.addEventListener("click", event => {
  const nav = event.target.closest("[data-promo-slide-nav]");
  if (nav) { const rail=$("#promotionOfferRail"); if (rail) rail.scrollBy({left:Number(nav.dataset.promoSlideNav || 0) * rail.clientWidth, behavior:"smooth"}); return; }
  const packButton = event.target.closest("[data-add-promotion-pack]");
  if (packButton) {
    addPromotionPack(packButton.dataset.addPromotionPack);
    return;
  }
  const button = event.target.closest("[data-use-promo]");
  if (button) {
    $("#promoCodeInput").value = button.dataset.usePromo;
    applyPromotionCode();
    openCart();
    return;
  }
  const selectButton = event.target.closest("[data-select-promo]");
  if (selectButton) {
    const promo = activePromotions().find(item => String(item.id) === String(selectButton.dataset.selectPromo));
    if (promo && !String(promo.code || "").trim()) {
      // Selecting an automatic offer is a browsing filter, not an exclusive
      // discount lock: every active automatic campaign still applies only to
      // its own selected products in the cart and on the server.
      appliedPromotionId = "";
      activePromotionProductFilter = Array.isArray(promo.productIds) ? promo.productIds.map(String) : [];
      const firstSelectedProduct = products.find(product => activePromotionProductFilter.includes(String(product.id)) && !product.isFormula);
      if (firstSelectedProduct) activeProductBrowseCategory = firstSelectedProduct.cat;
      renderPromotionBanner(); renderProducts(); renderProductBrowse(); renderFeaturedProducts(); renderCart();
      if (event.target.closest('[data-home-offer-shop]')) $("#productBrowseAll")?.scrollIntoView({behavior:"smooth", block:"start"});
    }
  }
});
function applyPromotionCode() {
  const value = String($("#promoCodeInput")?.value || "").trim().toUpperCase();
  const promo = activePromotions().find(item => String(item.code || "").trim() && value === String(item.code).trim().toUpperCase());
  if (!promo) {
    appliedPromotionId = "";
    activePromotionProductFilter = null;
    $("#promoFeedback").textContent = "Code invalide ou offre expirée.";
  } else {
    if (!Array.isArray(promo.productIds) || !promo.productIds.length) {
      appliedPromotionId = "";
      activePromotionProductFilter = null;
      $("#promoFeedback").textContent = "Cette offre ne contient aucun article sélectionné.";
      renderPromotionBanner(); renderProducts(); renderProductBrowse(); renderCart();
      return;
    }
    appliedPromotionId = String(promo.id);
    activePromotionProductFilter = promo.productIds.map(String);
    $("#promoFeedback").textContent = "Code promotionnel appliqué aux articles de cette offre.";
  }
  renderPromotionBanner(); renderProducts(); renderProductBrowse(); renderFeaturedProducts(); renderHeroFoodShots(); renderDigitalMenu(); renderCart();
}
$("#applyPromoBtn")?.addEventListener("click", applyPromotionCode);
$("#promoCodeInput")?.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); applyPromotionCode(); } });
$("#sortProducts").addEventListener("change", event => { sortMode = event.target.value; const browseSort=$("#productBrowseSort"); if(browseSort)browseSort.value=sortMode; renderProducts(); renderProductBrowse(); });
$("#favoritesToggle").addEventListener("click", () => {
  favoritesOnly = !favoritesOnly;
  $("#favoritesToggle").classList.toggle("active", favoritesOnly);
  $("#favoritesToggle").setAttribute("aria-pressed", String(favoritesOnly));
  renderProducts();
});

// Cart interactions.
$("#cartItems").addEventListener("click", event => {
  const minus = event.target.closest("[data-cart-minus]");
  const plus = event.target.closest("[data-cart-plus]");
  const remove = event.target.closest("[data-cart-remove]");
  if (minus) adjust(minus.dataset.cartMinus, -1);
  else if (plus) adjust(plus.dataset.cartPlus, 1);
  else if (remove) removeFromCart(remove.dataset.cartRemove);
});
$("#clearCart").addEventListener("click", () => {
  if (cartEntries().length && confirm("Vider tout le panier ?")) clearCart();
});

$("#customOrderToggle").addEventListener("click", () => {
  const section = $("#orderForm");
  const willOpen = section.classList.contains("hidden");
  section.classList.toggle("hidden", !willOpen);
  $("#customOrderToggle").setAttribute("aria-expanded", String(willOpen));
  $("#customOrderToggle").textContent = willOpen ? "Fermer le formulaire" : "Demander un devis personnalisé";
  if (willOpen) section.scrollIntoView({ behavior: "smooth", block: "start" });
});

$("#langBtn").addEventListener("click", () => setLang(lang === "fr" ? "ar" : "fr"));
$("#cartOpen").addEventListener("click", openCart);
$("#cartClose").addEventListener("click", closeCart);
$("#overlay").addEventListener("click", closeCart);
$("#modalClose").addEventListener("click", () => { $("#productModal").classList.remove("show"); pendingDigitalPackQueue=null; pendingDigitalPackWaitingId=""; });
$("#imageLightboxClose")?.addEventListener("click", closeProductImageViewer);
$("#imageLightboxPrev")?.addEventListener("click", () => moveProductImageViewer(-1));
$("#imageLightboxNext")?.addEventListener("click", () => moveProductImageViewer(1));
$("#imageLightbox")?.addEventListener("click", event => { if (event.target.id === "imageLightbox") closeProductImageViewer(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeProductImageViewer();
  if (document.getElementById("imageLightbox")?.classList.contains("show")) {
    if (event.key === "ArrowLeft") moveProductImageViewer(-1);
    if (event.key === "ArrowRight") moveProductImageViewer(1);
  }
});
$("#productModal").addEventListener("click", event => { if (event.target.id === "productModal") { $("#productModal").classList.remove("show"); pendingDigitalPackQueue=null; pendingDigitalPackWaitingId=""; } });
$("#checkoutStart").addEventListener("click", openCheckoutStepOne);
$("#checkoutClose").addEventListener("click", closeCheckout);
$("#checkoutModal").addEventListener("click", event => { if (event.target.id === "checkoutModal") closeCheckout(); });
$("#checkoutDeliveryMode").addEventListener("change", () => setDeliveryFields($("#checkoutDeliveryMode"), $("#checkoutDeliveryFields"), $("#checkoutAddress")));
$("#checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();
  updateDzPhoneValidity(event.currentTarget.querySelector('[name="phone"]'));
  if (!event.currentTarget.reportValidity()) return;
  const entries=cartEntries();
  if(!entries.length){alert(t("empty"));closeCheckout();return;}
  const form=new FormData(event.currentTarget);
  const dateTime=String(form.get("datetime")||"");
  let [wantedDate,wantedTime]=dateTime.split("T");
  try {
    wantedDate = await verifyDateCapacity(wantedDate, cartPieceCount(entries));
    if (wantedDate !== dateTime.split("T")[0]) {
      const replacement = wantedDate + "T" + (wantedTime || "12:00");
      event.currentTarget.querySelector('[name="datetime"]').value = replacement;
    }
  } catch(error) { $("#checkoutSubmitMsg").textContent=error.message; return; }
  const items=entries.map(([key,quantity])=>{
    const {product,variant,supplements,supplementIds}=cartProduct(key);
    return {id:product.id,variantId:variant?variant.id:"",supplementIds,quantity,unitPrice:effectivePrice(product,variant,supplementIds)};
  });
  const selectedPromo = appliedPromotionId
    ? activePromotions().find(item => String(item.id) === String(appliedPromotionId)) || null
    : null;
  const order={orderId:makeOrderId(),requestToken:makeRequestToken(),name:String(form.get("name")||"").trim(),phone:normalizeDzPhone(form.get("phone")),date:wantedDate||"",time:wantedTime||"",type:"Panier",deliveryMode:form.get("deliveryMode"),address:form.get("address")||"",promotionId:selectedPromo?selectedPromo.id:"",promotionCode:selectedPromo?selectedPromo.code||"":"",items,notes:form.get("notes")||""};
  $("#confirmOrderButton").disabled=false;$("#checkoutSubmitMsg").textContent="";
  renderOrderReview(order);
});
$("#backToCheckout").addEventListener("click", goBackToCheckout);
$("#confirmOrderButton").addEventListener("click", confirmPendingOrder);
$("#downloadReceiptBtn").addEventListener("click", async()=>{
  if(!confirmedReceiptOrder)return;
  const button=$("#downloadReceiptBtn"),msg=$("#receiptDownloadMsg");button.disabled=true;msg.textContent="Préparation de votre bon PNG A5…";
  try{await window.MounisReceipt.download(confirmedReceiptOrder,branding);msg.textContent="Bon téléchargé au format PNG A5.";}
  catch(error){msg.textContent=error.message||"Impossible de créer le bon. Contactez la boutique.";}
  finally{button.disabled=false;}
});
$("#printReceiptBtn").addEventListener("click", async()=>{
  if(!confirmedReceiptOrder)return;
  const popup=window.open("about:blank","_blank");
  if(!popup){$("#receiptDownloadMsg").textContent="Autorisez les fenêtres surgissantes pour imprimer le bon.";return;}
  const button=$("#printReceiptBtn"),msg=$("#receiptDownloadMsg");button.disabled=true;msg.textContent="Préparation de l’impression A5…";
  try{
    const blob=await window.MounisReceipt.render(confirmedReceiptOrder,branding);
    const url=URL.createObjectURL(blob);
    popup.document.open();
    popup.document.write(`<!doctype html><html><head><title>Bon ${escapeHtml(confirmedReceiptOrder.id)}</title><style>@page{size:A5 portrait;margin:0}html,body{margin:0;padding:0;width:148mm;height:210mm}img{display:block;width:148mm;height:210mm;object-fit:contain}@media screen{body{background:#eee;display:grid;place-items:center}img{width:min(100vw,148mm);height:auto;box-shadow:0 5px 25px #0002}}</style></head><body><img src="${url}" alt="Bon de commande A5"></body></html>`);
    popup.document.close();
    const image=popup.document.querySelector("img");
    const printWhenReady=()=>{popup.focus();popup.print();};
    image.onload=printWhenReady;
    if(image.complete&&image.naturalWidth) printWhenReady();
    msg.textContent="Bon A5 prêt à imprimer.";
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){popup.close();msg.textContent=error.message||"Impossible de préparer l’impression.";}
  finally{button.disabled=false;}
});
$("#finishCheckoutBtn").addEventListener("click",finishCheckout);
function quoteDateLabel(value) {
  if (!value) return "À définir";
  const parsed = new Date(String(value) + "T12:00:00");
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleDateString("fr-FR", {day:"2-digit",month:"long",year:"numeric"});
}
function quoteSummaryText(request) {
  return [
    "Demande de devis — Mouni’s Touch",
    "Nom : " + (request.name || "Client"),
    "Contact : " + (request.phone || "Non précisé"),
    "Événement : " + (request.occasion || "Non précisé"),
    "Date : " + quoteDateLabel(request.date) + " (" + (request.guests ? request.guests + " invités estimés" : "À estimer invités") + ")",
    "Formule : " + (request.formulaLabel || "Sur conseil de l’atelier"),
    "Thème / envies : " + (request.details || "À définir")
  ].join("\n");
}
$("#customForm").addEventListener("submit", event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  updateDzPhoneValidity(formElement.querySelector('[name="phone"]'));
  if(!formElement.reportValidity()) return;
  const form=new FormData(formElement);
  const name=String(form.get("name")||"").trim();
  const phone=normalizeDzPhone(form.get("phone"));
  const eventType=String(form.get("eventType")||"").trim();
  const otherEventType=String(form.get("otherEventType")||"").trim();
  const occasion=eventType === "Autre réception" && otherEventType ? "Autre réception — " + otherEventType : eventType;
  const date=String(form.get("date")||"").trim();
  const guests=String(form.get("guests")||"").trim();
  const formulas=form.getAll("formula").map(value=>String(value).trim()).filter(Boolean);
  const formulaLabel=formulas.length ? formulas.join(", ") : "Sur conseil de l’atelier";
  const details=String(form.get("details")||"").trim();
  const notes=[
    "Demande de devis personnalisé",
    "Invités estimés : " + (guests || "À estimer"),
    "Formule souhaitée : " + formulaLabel,
    "Thème, couleurs ou envies : " + (details || "Non précisés")
  ].join("\n");
  pendingQuoteRequest={
    orderId:makeOrderId(),requestToken:makeRequestToken(),name,phone,date,
    time:"",type:"Personnalisée",occasion,deliveryMode:"pickup",address:"",items:[],
    notes,guests,formulaLabel,details
  };
  $("#quoteRecapText").textContent=quoteSummaryText(pendingQuoteRequest);
  $("#quoteSubmitStatus").textContent="Demande de devis prête ! Vous pouvez copier ce récapitulatif ou l'envoyer directement à la boutique.";
  $("#sendQuoteBtn").disabled=false;
  $("#sendQuoteBtn").textContent="Envoyer ma demande";
  $("#copyQuoteBtn").disabled=false;
  $("#quotePreview").classList.remove("hidden");
  const formNote=$("#quoteFormNote");if(formNote)formNote.textContent="Récapitulatif prêt. Vérifiez les informations avant l'envoi.";
  $("#quotePreview").scrollIntoView({behavior:"smooth",block:"nearest"});
});
["input","change"].forEach(eventName=>$("#customForm")?.addEventListener(eventName,event=>{
  if (!event.target.matches("input,select,textarea") || $("#quotePreview")?.classList.contains("hidden")) return;
  pendingQuoteRequest=null;
  $("#quotePreview").classList.add("hidden");
  const formNote=$("#quoteFormNote");if(formNote)formNote.textContent="Informations modifiées. Cliquez de nouveau sur « Générer ma demande de devis » pour actualiser le récapitulatif.";
}));
$("#copyQuoteBtn")?.addEventListener("click", async()=>{
  const text=$("#quoteRecapText")?.textContent||"";
  const status=$("#quoteSubmitStatus");
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const helper=document.createElement("textarea");helper.value=text;helper.setAttribute("readonly","");helper.style.position="fixed";helper.style.opacity="0";document.body.appendChild(helper);helper.select();
      const copied=document.execCommand("copy");helper.remove();if(!copied)throw new Error("Copie non disponible sur cet appareil.");
    }
    status.textContent="Récapitulatif copié.";
  } catch(error) { status.textContent=error.message||"Impossible de copier le récapitulatif."; }
});
$("#sendQuoteBtn")?.addEventListener("click", async()=>{
  if(!pendingQuoteRequest||submittingQuoteRequest)return;
  submittingQuoteRequest=true;
  const button=$("#sendQuoteBtn"),status=$("#quoteSubmitStatus");
  button.disabled=true;status.textContent="Enregistrement sécurisé de votre demande…";
  try {
    const saved=await submitOrderToSheets(pendingQuoteRequest);
    const reference=String(saved.id||saved.orderId||"").trim();
    status.textContent="Enregistré — votre demande de devis a bien été reçue."+(reference?" Référence : "+reference+".":"");
    button.textContent="Demande enregistrée ✓";
    $("#copyQuoteBtn").focus({preventScroll:true});
  } catch(error) {
    status.textContent=error.message||"Impossible d'enregistrer votre demande. Réessayez.";
    button.disabled=false;
  } finally { submittingQuoteRequest=false; }
});

// Les avis sont ouverts à tous les visiteurs ; chaque avis reste en attente de modération Admin.
$("#publicReviewForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  if(!formElement.reportValidity())return;
  const form=new FormData(formElement),submissionToken=makeRequestToken();
  const review={submissionToken,name:String(form.get("name")||"").trim(),rating:Number(form.get("rating")),comment:String(form.get("comment")||"").trim()};
  const button=$("#submitReviewBtn"),msg=$("#reviewSubmitMsg");button.disabled=true;msg.textContent="Envoi de votre avis…";
  try{
    await postPublicAction({action:"createReview",review});
    let saved=false;
    for(let i=0;i<14;i++){
      const state=await requestJsonp("reviewSubmissionStatus",{token:submissionToken});
      if(state.saved){saved=true;break;}
      if(state.error)throw new Error(state.error);
      await new Promise(resolve=>setTimeout(resolve,450));
    }
    if(!saved)throw new Error("L'avis n'a pas encore pu être confirmé. Réessayez plus tard.");
    formElement.reset();
    msg.textContent="Merci ! Votre avis a été reçu et sera publié après validation par la boutique.";
    $("#reviewFeedbackNotice").textContent = "Merci pour votre avis ! Il sera visible après validation par notre équipe.";
    $("#reviewFormPanel")?.classList.add("hidden");
    $("#openReviewForm")?.setAttribute("aria-expanded", "false");
  }catch(error){msg.textContent=error.message||"Erreur lors de l'envoi de l'avis.";}finally{button.disabled=false;}
});

// Prevent selecting a date in the past.
const now = new Date();
const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const localDateTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const checkoutDateTime = document.querySelector('#checkoutForm [name="datetime"]');
const quoteDate = document.querySelector('#customForm [name="date"]');
checkoutDateTime?.addEventListener("change", () => updateDateCapacityHint(checkoutDateTime, document.getElementById("checkoutDateCapacityStatus"), cartPieceCount()));
if (checkoutDateTime) checkoutDateTime.min = localDateTime;
if (quoteDate) quoteDate.min = today;

initializeStorefrontTheme();
if (LOCAL_PREVIEW) {
  const notice = document.getElementById("localPreviewNotice");
  if (notice) notice.classList.remove("hidden");
}
$("#year").textContent = new Date().getFullYear();
renderCart();
setDeliveryFields($("#checkoutDeliveryMode"), $("#checkoutDeliveryFields"), $("#checkoutAddress"));
showCatalogStatus("");
navigateStorefrontPage(storefrontPageFromHash(), {scroll:false});
loadProductsFromSheets().catch(error => {
  console.error("Catalogue Google Sheets:", error);
  catalogLoaded = true;
  products = [];
  renderProducts();
  renderProductBrowse();
  renderFeaturedProducts();
  renderPromotionBanner();
  renderCart();
  showCatalogStatus("Le catalogue est momentanément indisponible. Vérifiez votre connexion puis réessayez.", "error");
  const status = $("#productStatus");
  if (status) {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "catalog-retry-button";
    retry.textContent = "Réessayer";
    retry.addEventListener("click", () => {
      retry.disabled = true;
      retry.textContent = "Chargement…";
      loadProductsFromSheets().catch(nextError => {
        console.error("Nouvelle tentative catalogue Google Sheets:", nextError);
        retry.disabled = false;
        retry.textContent = "Réessayer";
        showCatalogStatus("Le catalogue est toujours indisponible. Vous pouvez réessayer.", "error");
        status.append(" ", retry);
      });
    });
    status.append(" ", retry);
  }
});
