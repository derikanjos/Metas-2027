(() => {
  "use strict";

  const root = "./lpc-generator/dist/";
  const bodyTypes = ["male", "female", "teen", "child", "muscular", "pregnant"];
  const categoryLabels = {
    body: "Corpo",
    head: "Cabeça e rosto",
    hair: "Cabelos",
    headwear: "Chapéus e capacetes",
    arms: "Braços e mãos",
    torso: "Torso e roupas",
    legs: "Pernas",
    feet: "Pés e calçados",
    tools: "Ferramentas",
    weapons: "Armas e escudos"
  };
  const imageCache = new Map();
  const recolorCache = new WeakMap();
  const ready = Promise.all([
    import("./lpc-generator/dist/item-metadata.js"),
    import("./lpc-generator/dist/layers-metadata.js"),
    import("./lpc-generator/dist/index-metadata.js"),
    import("./lpc-generator/dist/palette-metadata.js")
  ]).then(([items, layers, index, palettes]) => {
    const catalog = Object.entries(items.itemMetadata).map(([id, meta]) => ({
      id,
      ...meta,
      layers: layers.itemLayers[id] || {},
      variants: index.metadataIndexes.variantArrays[meta.v] || [],
      recolorOptions: index.metadataIndexes.recolorVariantArrays[meta.r] || [],
      category: meta.path?.[0] || "other"
    }));
    const byId = new Map(catalog.map(item => [item.id, item]));
    return { catalog, byId, paletteMetadata: palettes.paletteMetadata };
  });

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function defaultSelections(bodyType) {
    const head = bodyType === "child" ? "heads_human_child"
      : ["female", "pregnant"].includes(bodyType) ? "heads_human_female" : "heads_human_male";
    const maleStarter = bodyType === "male";
    const hair = maleStarter ? "hair_messy2" : "hair_bangs";
    return {
      body: { itemId: "body", variant: "", recolors: [] },
      head: { itemId: head, variant: "", recolors: [] },
      expression: { itemId: "face_neutral", variant: "", recolors: [] },
      hair: { itemId: hair, variant: "", recolors: maleStarter ? ["black"] : [] },
      clothes: { itemId: "torso_clothes_tshirt", variant: "", recolors: maleStarter ? ["blue"] : [] },
      legs: { itemId: "legs_pants", variant: "", recolors: maleStarter ? ["navy"] : [] },
      shoes: { itemId: "feet_shoes_basic", variant: "", recolors: maleStarter ? ["black"] : [] }
    };
  }

  function resetSelections(bodyType) {
    const selections = defaultSelections(bodyType);
    delete selections.hair;
    delete selections.clothes;
    delete selections.legs;
    delete selections.shoes;
    return selections;
  }

  function unlockRequirements(item) {
    const freeItems = new Set([
      "body", "heads_human_male", "heads_human_female", "heads_human_child", "face_neutral",
      "hair_messy2", "torso_clothes_tshirt", "legs_pants", "feet_shoes_basic"
    ]);
    if (freeItems.has(item.id)) return [];
    const level = value => ({ key: `level:${value}`, label: `Nível ${value}` });
    const medal = (name, value) => ({ key: `medal:${name}`, label: `Medalha ${name} (${value} conquistas)` });
    switch (item.category) {
      case "hair": return [level(2)];
      case "torso":
      case "legs": return [level(3)];
      case "arms": return [level(4)];
      case "feet": return [level(5)];
      case "headwear": return [medal("Bronze", 1)];
      case "head":
      case "tools": return [medal("Prata", 2)];
      case "weapons": return [medal("Ouro", 3)];
      case "body": return [level(5), medal("Diamante", 5)];
      default: return [level(5), medal("Diamante", 5)];
    }
  }

  function isUnlocked(item, progression, selected = false) {
    if (selected) return true;
    const requirements = unlockRequirements(item);
    const rewards = Array.isArray(progression?.rewards) ? progression.rewards : [];
    return !requirements.length || requirements.some(requirement => rewards.includes(requirement.key));
  }

  function normalizeSelections(value, bodyType) {
    const selections = typeof value === "string" ? JSON.parse(value || "{}") : value;
    if (!selections || typeof selections !== "object" || Array.isArray(selections)) {
      throw new Error("A configuração dos componentes LPC não é válida.");
    }
    const normalized = {};
    for (const [slot, selection] of Object.entries(selections)) {
      if (!selection || typeof selection.itemId !== "string") continue;
      const item = state.byId.get(selection.itemId);
      if (!item || item.type_name !== slot) continue;
      if (item.required?.length && !item.required.includes(bodyType)) continue;
      normalized[slot] = {
        itemId: item.id,
        variant: typeof selection.variant === "string" ? selection.variant : "",
        recolors: Array.isArray(selection.recolors) ? selection.recolors : []
      };
    }
    if (!normalized.body) normalized.body = { itemId: "body", variant: "", recolors: [] };
    if (!normalized.head) {
      const head = bodyType === "child" ? "heads_human_child"
        : ["female", "pregnant"].includes(bodyType) ? "heads_human_female" : "heads_human_male";
      normalized.head = { itemId: head, variant: "", recolors: [] };
    }
    return normalized;
  }

  function validateSelections(value, bodyType, progression = { rewards: [] }, previousSelections = {}) {
    const selections = typeof value === "string" ? JSON.parse(value || "{}") : value;
    if (!bodyTypes.includes(bodyType) || !selections || typeof selections !== "object" || Array.isArray(selections)) {
      throw new Error("Escolha um tipo corporal e componentes LPC válidos.");
    }
    for (const [slot, selection] of Object.entries(selections)) {
      const item = state.byId.get(selection?.itemId);
      if (!item || item.type_name !== slot) {
        throw new Error(`O componente selecionado para ${slot} não existe no catálogo LPC.`);
      }
      if (item.required?.length && !item.required.includes(bodyType)) {
        throw new Error(`${item.name} não é compatível com o tipo corporal selecionado.`);
      }
      if (!isUnlocked(item, progression, previousSelections[slot]?.itemId === item.id)) {
        const requirement = unlockRequirements(item).map(entry => entry.label).join(" ou ");
        throw new Error(`${item.name} está bloqueado. Desbloqueie: ${requirement}.`);
      }
      if (selection.variant && !item.variants.includes(selection.variant)) {
        throw new Error(`A variante selecionada para ${item.name} não existe.`);
      }
    }
    return normalizeSelections(selections, bodyType);
  }

  let state;
  const catalogReady = ready.then(value => {
    state = value;
    return value;
  });

  function imageFor(url) {
    if (imageCache.has(url)) return imageCache.get(url);
    const promise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`PNG LPC não encontrado: ${url}`));
      image.src = new URL(url, document.baseURI).href;
    });
    imageCache.set(url, promise);
    return promise;
  }

  async function imageForAny(urls) {
    let lastError;
    for (const url of urls) {
      try {
        return await imageFor(url);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("Nenhum caminho de imagem LPC foi informado.");
  }

  function resolvePath(path, item, selections, bodyType) {
    return path.replace(/\$\{([^}]+)\}/g, (_, slot) => {
      const selected = selections[slot];
      const selectedItem = selected && state.byId.get(selected.itemId);
      const name = selectedItem?.name?.replaceAll(" ", "_");
      const replacement = name && item.replace_in_path?.[slot]?.[name];
      if (replacement) return replacement;
      if (slot === "head") return bodyType === "female" ? "female" : "male";
      throw new Error(`O componente ${item.name} precisa de uma seleção para ${slot}.`);
    });
  }

  function animationFor(item) {
    const available = item.animations || [];
    return ["idle", "walk", "emote", "spellcast"].find(name => available.includes(name))
      || available[0]
      || "idle";
  }

  function animationCandidatesFor(item) {
    const available = (item.animations || []).map(name => name.replaceAll("1h_", ""));
    return [...new Set([
      animationFor(item).replaceAll("1h_", ""),
      "idle",
      "walk",
      "emote",
      "spellcast",
      ...available
    ])];
  }

  function variantFor(item, selection) {
    if (selection?.variant && item.variants.includes(selection.variant)) return selection.variant;
    return item.variants[0] || "";
  }

  function spriteUrls(item, layer, selection, selections, bodyType) {
    let path = layer[bodyType] || layer.male || layer.female || layer.child;
    if (!path) return [];
    path = resolvePath(path, item, selections, bodyType);
    const variant = variantFor(item, selection).replaceAll(" ", "_");
    if (layer.custom_animation) {
      if (path.endsWith("/")) return [`${root}spritesheets/${path}${variant || "black"}.png`];
      return [`${root}spritesheets/${path}.png`];
    }
    if (!path.endsWith("/") && /\.[a-z0-9]+$/i.test(path)) {
      return [`${root}spritesheets/${path}`];
    }
    if (!path.endsWith("/")) path += "/";

    const ignoredPathParts = new Set(["adult", "child", "male", "female", "teen", "muscular", "pregnant", "fg", "bg", "background", "foreground", "universal", "solid"]);
    const fallbackVariants = variant
      ? [variant, ...path.split("/").filter(part => part && !ignoredPathParts.has(part) && variant.includes(part)).reverse()]
      : [];
    const names = [...new Set(fallbackVariants)];
    const urls = [];
    for (const animation of animationCandidatesFor(item)) {
      for (const name of names) urls.push(`${root}spritesheets/${path}${animation}/${name}.png`);
      urls.push(`${root}spritesheets/${path}${animation}.png`);
    }
    if (names.length) {
      for (const name of names) urls.push(`${root}spritesheets/${path}${name}.png`);
    }
    return [...new Set(urls)];
  }

  function sourcePalette(entry, paletteMetadata) {
    const [version, name] = (entry.base || `${entry.default || "ulpc"}.white`).split(".");
    return paletteMetadata.materials?.[entry.material]?.palettes?.[version]?.[name] || null;
  }

  function targetPalette(item, entry, color, paletteMetadata) {
    if (!color) return null;
    const parts = color.split(".");
    let material = entry.material;
    let version = entry.default || "ulpc";
    let name = color;
    if (parts.length === 3) {
      [material, version, name] = parts;
    } else if (parts.length === 2) {
      if (paletteMetadata.versions?.[parts[0]]) {
        [version, name] = parts;
      } else if (paletteMetadata.materials?.[parts[0]]) {
        material = parts[0];
        name = parts[1];
      }
    }
    return paletteMetadata.materials?.[material]?.palettes?.[version]?.[name] || null;
  }

  function recolorImage(image, item, selection, allSelections) {
    const colors = selection?.recolors || [];
    const pairs = [];
    item.recolors?.forEach((entry, index) => {
      let color = colors[index];
      if (item.matchBodyColor && entry.material === "body") {
        const bodySelection = allSelections.body;
        color = bodySelection?.recolors?.[0] || color;
      }
      if (!color) return;
      const source = sourcePalette(entry, state.paletteMetadata);
      const target = targetPalette(item, entry, color, state.paletteMetadata);
      if (!source || !target) return;
      for (let i = 0; i < Math.min(source.length, target.length); i++) {
        pairs.push([source[i].toLowerCase(), target[i]]);
      }
    });
    if (!pairs.length) return image;
    let cache = recolorCache.get(image);
    if (!cache) {
      cache = new Map();
      recolorCache.set(image, cache);
    }
    const key = JSON.stringify(pairs);
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const lookup = new Map(pairs);
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (pixels.data[i + 3] === 0) continue;
      const hex = `#${[pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]]
        .map(value => value.toString(16).padStart(2, "0")).join("")}`;
      const target = lookup.get(hex);
      if (!target) continue;
      pixels.data[i] = parseInt(target.slice(1, 3), 16);
      pixels.data[i + 1] = parseInt(target.slice(3, 5), 16);
      pixels.data[i + 2] = parseInt(target.slice(5, 7), 16);
    }
    context.putImageData(pixels, 0, 0);
    cache.set(key, canvas);
    return canvas;
  }

  function drawLayer(context, image, item, layer) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const column = Math.min(item.preview_column || 0, Math.max(0, Math.floor(width / 64) - 1));
    const row = Math.min(item.preview_row ?? 2, Math.max(0, Math.floor(height / 64) - 1));
    const x = column * 64;
    const y = row * 64;
    if (x + 64 > width || y + 64 > height) {
      context.drawImage(image, 0, 0, Math.min(width, 64), Math.min(height, 64), 0, 0, 64, 64);
    } else {
      context.drawImage(image, x, y, 64, 64, 0, 0, 64, 64);
    }
  }

  async function renderInto(canvas, selections, bodyType, singleItemId = null) {
    await catalogReady;
    const ctx = canvas.getContext("2d");
    const selected = normalizeSelections(selections, bodyType);
    const singleItem = singleItemId && state.byId.get(singleItemId);
    const entries = singleItemId
      ? [[singleItem?.type_name, selected[singleItem?.type_name]?.itemId === singleItemId
        ? selected[singleItem.type_name]
        : { itemId: singleItemId, variant: "", recolors: [] }]]
      : Object.entries(selected);
    const layers = [];
    const pathFailures = [];
    for (const [slot, selection] of entries) {
      const item = state.byId.get(selection?.itemId);
      if (!item) continue;
      for (const [layerKey, layer] of Object.entries(item.layers)) {
        if (layer.is_mask) continue;
        let urls;
        try {
          urls = spriteUrls(item, layer, selection, selected, bodyType);
        } catch (error) {
          pathFailures.push({ item, layerKey, error });
          continue;
        }
        if (!urls.length) continue;
        layers.push({
          item,
          selection,
          layer,
          urls,
          zPos: Number(layer.zPos) || 0,
          layerNum: Number(layerKey.replace("layer_", "")) || 0,
          slot
        });
      }
    }
    const results = await Promise.all(layers.map(async entry => {
      try {
        return { entry, image: await imageForAny(entry.urls) };
      } catch (error) {
        return { entry, error };
      }
    }));
    const loaded = results.filter(result => result.image).map(result => ({ ...result.entry, image: result.image }));
    const failed = [
      ...pathFailures.map(failure => ({ entry: { item: failure.item, layerNum: failure.layerKey }, error: failure.error })),
      ...results.filter(result => result.error)
    ];
    if (failed.length) {
      const message = `Falha ao carregar camadas LPC: ${[...new Set(failed.map(result => result.entry.item.name))].join(", ")}.`;
      canvas.removeAttribute("data-render-error");
      canvas.dataset.renderWarning = message;
      canvas.title = message;
      console.error(message, failed.map(result => result.error));
    } else {
      canvas.removeAttribute("data-render-warning");
      canvas.removeAttribute("data-render-error");
    }
    if (singleItemId && !loaded.length && failed.length) {
      canvas.dataset.renderError = canvas.dataset.renderWarning;
    }
    loaded.sort((a, b) => a.zPos - b.zPos || a.layerNum - b.layerNum);
    if (canvas.width === 64 && canvas.height === 64) {
      ctx.clearRect(0, 0, 64, 64);
      for (const entry of loaded) {
        drawLayer(ctx, recolorImage(entry.image, entry.item, entry.selection, selected), entry.item, entry.layer);
      }
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const scale = Math.min(canvas.width / 64, canvas.height / 64);
    const size = 64 * scale;
    ctx.save();
    ctx.translate((canvas.width - size) / 2, (canvas.height - size) / 2);
    ctx.scale(scale, scale);
    for (const entry of loaded) {
      drawLayer(ctx, recolorImage(entry.image, entry.item, entry.selection, selected), entry.item, entry.layer);
    }
    ctx.restore();
  }

  function formatLabel(value) {
    return String(value).replace(/^(all|ulpc|lpcr|cloth|metal|wood|body|eye)\./, "")
      .replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
  }

  function choicesFor(entry, item) {
    return entry.variants?.length ? entry.variants : item.recolorOptions;
  }

  function itemControls(item, selection) {
    const variantOptions = item.variants.length
      ? `<label>Variante<select data-lpc-variant="${escapeHtml(item.id)}"><option value="">Padrão</option>${item.variants.map(value => `<option value="${escapeHtml(value)}" ${selection.variant === value ? "selected" : ""}>${escapeHtml(formatLabel(value))}</option>`).join("")}</select></label>`
      : "";
    const colorOptions = (item.recolors || []).map((entry, index) => {
      const choices = choicesFor(entry, item);
      if (!choices.length) return "";
      return `<label>${escapeHtml(entry.label || "Cor")}<select data-lpc-color="${escapeHtml(item.id)}" data-lpc-color-index="${index}"><option value="">Original</option>${choices.map(value => `<option value="${escapeHtml(value)}" ${selection.recolors[index] === value ? "selected" : ""}>${escapeHtml(formatLabel(value))}</option>`).join("")}</select></label>`;
    }).join("");
    if (!variantOptions && !colorOptions) return "";
    return `<div class="lpc-component-options">${variantOptions}${colorOptions}</div>`;
  }

  function mount(controls, initialBodyType, initialSelections, initialProgression, onChange, onPreview) {
    return catalogReady.then(() => {
      let bodyType = bodyTypes.includes(initialBodyType) ? initialBodyType : "male";
      let selections = normalizeSelections(initialSelections, bodyType);
      let progression = {
        level: Number(initialProgression?.level) || 1,
        completed: Number(initialProgression?.completed) || 0,
        rewards: Array.isArray(initialProgression?.rewards) ? initialProgression.rewards : []
      };
      const search = controls.search;
      const status = controls.status;
      const rewardStatus = controls.rewardStatus;
      const rootElement = controls.categories;
      let observer;

      const drawVisibleThumbs = () => {
        observer?.disconnect();
        if ("IntersectionObserver" in window) {
          observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const canvas = entry.target;
              observer.unobserve(canvas);
              renderInto(canvas, selections, bodyType, canvas.dataset.lpcItem)
                .catch(error => {
                  canvas.dataset.renderError = error.message;
                  canvas.title = error.message;
                  console.error(error);
                });
            }
          }, { root: rootElement, rootMargin: "120px" });
          rootElement.querySelectorAll("canvas[data-lpc-item]").forEach(canvas => observer.observe(canvas));
        } else {
          rootElement.querySelectorAll("details[open] canvas[data-lpc-item]").forEach(canvas => {
            renderInto(canvas, selections, bodyType, canvas.dataset.lpcItem).catch(error => {
              canvas.dataset.renderError = error.message;
              console.error(error);
            });
          });
        }
      };

      const renderCatalog = () => {
        const query = search.value.trim().toLocaleLowerCase("pt-BR");
        const openCategories = new Set(
          [...rootElement.querySelectorAll("details.lpc-category[open]")].map(details => details.dataset.category)
        );
        const scrollTop = rootElement.scrollTop;
        const groups = new Map();
        for (const item of state.catalog) {
          const required = item.required || [];
          if (required.length && !required.includes(bodyType)) continue;
          if (query && !`${item.name} ${item.id} ${item.path.join(" ")}`.toLocaleLowerCase("pt-BR").includes(query)) continue;
          if (!groups.has(item.category)) groups.set(item.category, []);
          groups.get(item.category).push(item);
        }
        const order = ["body", "head", "hair", "headwear", "arms", "torso", "legs", "feet", "tools", "weapons"];
        const visibleCategories = order.filter(category => groups.has(category));
        const keepOpenCategories = visibleCategories.some(category => openCategories.has(category));
        rootElement.innerHTML = visibleCategories.map((category, index) => {
          const items = groups.get(category).sort((a, b) => a.name.localeCompare(b.name));
          const isOpen = keepOpenCategories ? openCategories.has(category) : index === 0;
          const details = `<details class="lpc-category" data-category="${escapeHtml(category)}"${isOpen ? " open" : ""}><summary><span>${escapeHtml(categoryLabels[category] || category)}</span><small>${items.length} componentes</small></summary><div class="lpc-component-grid">${items.map(item => {
            const selection = selections[item.type_name];
            const selected = selection?.itemId === item.id;
            const unlocked = isUnlocked(item, progression, selected);
            const requirement = unlockRequirements(item);
            const selectedItem = selection || { itemId: item.id, variant: "", recolors: [] };
            const lockLabel = requirement.map(entry => entry.label).join(" ou ");
            return `<article class="lpc-component-card${selected ? " selected" : ""}${unlocked ? "" : " locked"}"><button class="lpc-component-choice" type="button" data-lpc-select="${escapeHtml(item.id)}" aria-pressed="${selected}" ${unlocked ? "" : `disabled aria-label="${escapeHtml(item.name)}. Bloqueado: ${escapeHtml(lockLabel)}"`}><canvas width="64" height="64" data-lpc-item="${escapeHtml(item.id)}" aria-label="Prévia PNG de ${escapeHtml(item.name)}"></canvas><span>${escapeHtml(item.name)}</span>${unlocked ? "" : `<small class="lpc-lock-note">🔒 ${escapeHtml(lockLabel)}</small>`}</button>${unlocked ? "" : `<button class="lpc-preview-button" type="button" data-lpc-preview="${escapeHtml(item.id)}">VER NO PERSONAGEM</button>`}${selected ? itemControls(item, selectedItem) : ""}</article>`;
          }).join("")}</div></details>`;
          return details;
        }).join("");
        if (!rootElement.innerHTML) {
          rootElement.innerHTML = '<p class="lpc-empty-results">Nenhum componente compatível encontrado.</p>';
        }
        rootElement.scrollTop = scrollTop;
        drawVisibleThumbs();
      };

      const changed = () => {
        status.textContent = `${Object.keys(selections).length} componentes Universal LPC selecionados. Os PNGs são renderizados nesta prévia.`;
        controls.previewReset.disabled = true;
        onPreview(null);
        const medals = [
          ["medal:Bronze", "Bronze"],
          ["medal:Prata", "Prata"],
          ["medal:Ouro", "Ouro"],
          ["medal:Diamante", "Diamante"]
        ].filter(([key]) => progression.rewards.includes(key)).map(([, name]) => name);
        rewardStatus.textContent = `Nível ${progression.level} · ${progression.completed} conquista(s) · Medalhas: ${medals.join(", ") || "nenhuma"}.`;
        onChange({ bodyType, selections });
      };

      rootElement.addEventListener("click", event => {
        const previewButton = event.target.closest("[data-lpc-preview]");
        if (previewButton) {
          const item = state.byId.get(previewButton.dataset.lpcPreview);
          if (!item) return;
          const previewSelections = { ...selections };
          previewSelections[item.type_name] = {
            itemId: item.id,
            variant: item.variants[0] || "",
            recolors: []
          };
          controls.previewReset.disabled = false;
          status.textContent = `Prévia temporária de ${item.name}; a peça continua bloqueada e não será salva.`;
          onPreview({ bodyType, selections: previewSelections });
          return;
        }
        const button = event.target.closest("[data-lpc-select]");
        if (!button) return;
        const item = state.byId.get(button.dataset.lpcSelect);
        if (!item) return;
        const existing = selections[item.type_name];
        if (!isUnlocked(item, progression, existing?.itemId === item.id)) return;
        if (existing?.itemId === item.id && item.type_name !== "body") {
          delete selections[item.type_name];
        } else {
          selections[item.type_name] = {
            itemId: item.id,
            variant: item.variants[0] || "",
            recolors: []
          };
        }
        renderCatalog();
        changed();
      });

      rootElement.addEventListener("change", event => {
        const select = event.target;
        const itemId = select.dataset.lpcVariant || select.dataset.lpcColor;
        if (!itemId) return;
        const item = state.byId.get(itemId);
        const selection = item && selections[item.type_name];
        if (!item || !selection || selection.itemId !== itemId) return;
        if (select.dataset.lpcVariant) selection.variant = select.value;
        else selection.recolors[Number(select.dataset.lpcColorIndex)] = select.value;
        changed();
        renderVisibleThumbs();
      });

      const renderVisibleThumbs = () => {
        rootElement.querySelectorAll("details[open] canvas[data-lpc-item]").forEach(canvas => {
          canvas.removeAttribute("data-render-error");
          renderInto(canvas, selections, bodyType, canvas.dataset.lpcItem).catch(error => {
            canvas.dataset.renderError = error.message;
            canvas.title = error.message;
            console.error(error);
          });
        });
      };

      controls.bodyType.addEventListener("change", () => {
        bodyType = controls.bodyType.value;
        if (["heads_human_male", "heads_human_female", "heads_human_child"].includes(selections.head?.itemId)) {
          selections.head.itemId = bodyType === "child" ? "heads_human_child"
            : ["female", "pregnant"].includes(bodyType) ? "heads_human_female" : "heads_human_male";
        }
        selections = normalizeSelections(selections, bodyType);
        renderCatalog();
        changed();
      });
      controls.reset.addEventListener("click", () => {
        bodyType = "male";
        selections = resetSelections(bodyType);
        controls.bodyType.value = bodyType;
        search.value = "";
        renderCatalog();
        changed();
      });
      controls.previewReset.addEventListener("click", () => {
        onPreview(null);
        controls.previewReset.disabled = true;
        status.textContent = `${Object.keys(selections).length} componentes Universal LPC selecionados. Os PNGs são renderizados nesta prévia.`;
      });
      search.addEventListener("input", renderCatalog);
      rootElement.addEventListener("toggle", renderVisibleThumbs, true);
      renderCatalog();
      status.textContent = `${state.catalog.length} componentes LPC locais em ${Object.keys(categoryLabels).length} categorias.`;
      changed();
      return {
        setState(nextBodyType, nextSelections, nextProgression) {
          bodyType = bodyTypes.includes(nextBodyType) ? nextBodyType : "male";
          selections = normalizeSelections(nextSelections, bodyType);
          progression = {
            level: Number(nextProgression?.level) || 1,
            completed: Number(nextProgression?.completed) || 0,
            rewards: Array.isArray(nextProgression?.rewards) ? nextProgression.rewards : []
          };
          controls.bodyType.value = bodyType;
          renderCatalog();
          changed();
        }
      };
    });
  }

  window.LPCUniversalRenderer = {
    ready: catalogReady,
    defaultSelections,
    resetSelections,
    normalizeSelections,
    validateSelections,
    unlockRequirements,
    mount,
    render(canvas, appearance) {
      const bodyType = bodyTypes.includes(appearance.lpcBodyType)
        ? appearance.lpcBodyType
        : appearance.presentation === "feminine" ? "female" : "male";
      const version = Number(canvas.dataset.lpcRenderVersion || 0) + 1;
      canvas.dataset.lpcRenderVersion = String(version);
      renderInto(canvas, appearance.lpcSelections, bodyType).then(() => {
        if (canvas.dataset.lpcRenderVersion === String(version)) {
          canvas.removeAttribute("data-render-error");
        }
      }).catch(error => {
        if (canvas.dataset.lpcRenderVersion !== String(version)) return;
        canvas.dataset.renderError = error.message;
        console.error(error);
      });
    }
  };
})();
