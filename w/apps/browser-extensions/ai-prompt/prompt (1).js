(() => {
  // Injected on every toolbar click. If already loaded in this page, just toggle.
  if (globalThis.__snippetLauncher) { globalThis.__snippetLauncher.toggle(); return; }

  const api = globalThis.browser ?? chrome;

  const CONFIG = {
    windowWidth: "90vw",
    windowHeight: "85vh",
    a: { file: "txt/Rules.txt", keyPrefix: "param_a_item_" },
    b: { file: "txt/Tests.txt", keyPrefix: "param_b_item_" },
    c: { file: "txt/Style.txt", keyPrefix: "param_c_item_" },
    d: { file: "txt/Scratchpad.txt", keyPrefix: "param_d_item_" },
    e: { file: "txt/Interview.txt", keyPrefix: "param_e_item_" },
    f: { file: "txt/Save.txt", keyPrefix: "param_f_item_", plain: true }  // plain: no Insert/Reset
  };
  const ORDER = ["a", "b", "c", "d", "e", "f"];       // header tabs, in this order
  const LINKS = [
    ["AI links", "html/ai-links.html"],
    ["Top 5", "html/Top-5-free-chatbots.html"],
    ["Top 5 open", "html/Top-5-free-open-weights-chatbots.html"]
  ];

  let targetField = null;
  let popupEl = null;

  const keyFor = (param, index) => `${param.keyPrefix}${index}`;
  const isEditable = (el) =>
    Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable));

  function parseBlocks(rawText) {
    return rawText.replace(/\r\n/g, "\n").split("#====").map((b) => b.trim()).filter(Boolean)
      .map((b) => {
        const i = b.indexOf("\n");               // first line = label, rest = snippet text
        return i < 0 ? { label: b, text: "" } : { label: b.slice(0, i).trim(), text: b.slice(i + 1).trim() };
      });
  }

  async function fetchFileBlocks(fileName) {
    const res = await fetch(api.runtime.getURL(fileName));
    if (!res.ok) throw new Error(`Failed to load ${fileName}: ${res.status}`);
    return parseBlocks(await res.text());
  }

  function getStoredValues(keys) {
    return new Promise((resolve) => {
      api.storage.local.get(keys, (data) => resolve(api.runtime.lastError ? {} : (data ?? {})));
    });
  }

  async function loadParamPrompts(param) {
    const blocks = await fetchFileBlocks(param.file);
    const defaults = blocks.map((b) => b.text);
    const labels = blocks.map((b) => b.label);
    const stored = await getStoredValues(defaults.map((_, i) => keyFor(param, i)));
    return { defaults, labels, snippets: defaults.map((d, i) => stored[keyFor(param, i)] ?? d) };
  }

  const saveSnippet = (param, index, text) =>
    api.storage.local.set({ [keyFor(param, index)]: text });

  // Escape listener exists only while a popup is open.
  const onKey = (event) => { if (event.key === "Escape") closePopup(); };

  function closePopup() {
    popupEl?.remove();
    popupEl = null;
    document.removeEventListener("keydown", onKey, true);
  }

  function insertAtCursor(el, text) {
    if (!isEditable(el)) return;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.value = text + el.value;
      el.selectionStart = el.selectionEnd = el.value.length;
    } else {
      el.prepend(document.createTextNode(text));
    }
    el.focus();
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function makeButton(label, bgColor, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    Object.assign(btn.style, {
      whiteSpace: "nowrap", height: "30px", alignSelf: "center",
      fontSize: "1.2em", backgroundColor: bgColor, color: "#faf6ee", cursor: "pointer"
    });
    btn.addEventListener("click", onClick);
    return btn;
  }

  async function openPage(path) {
    const win = window.open("", "_blank");
    if (!win) return;
    const html = await (await fetch(api.runtime.getURL(path))).text();
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  function makeHeader(paramId, box) {
    const bar = document.createElement("div");
    Object.assign(bar.style, {
      gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: "6px", cursor: "move",
      alignItems: "flex-end", userSelect: "none", padding: "4px 8px 0", backgroundColor: "#dfd5c0"
    });
    for (const id of ORDER) {
      const on = id === paramId;
      const tab = makeButton(CONFIG[id].file.replace(/^txt\/|\.[^.]+$/g, ""),
        on ? "#efe8d8" : "#3f6251", () => openPopupForParam(id));
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(on));
      Object.assign(tab.style, {
        color: on ? "#1e241f" : "#faf6ee", alignSelf: "flex-end",
        border: "1px solid #1e241f", borderBottom: "none", borderRadius: "8px 8px 0 0"
      });
      bar.append(tab);
    }
    LINKS.forEach(([label, path], n) => {
      const a = document.createElement("a");
      a.href = "#";
      a.textContent = label;
      Object.assign(a.style, {
        textDecoration: "underline", color: "#3f6251", cursor: "pointer",
        fontSize: "1.2em", alignSelf: "center", whiteSpace: "nowrap"
      });
      if (!n) a.style.marginLeft = "auto";
      a.addEventListener("click", (e) => { e.preventDefault(); openPage(path); });
      bar.append(a);
    });
    bar.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.target !== bar) return;
      const r = box.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      box.style.transform = "none";
      box.style.left = `${r.left}px`;
      box.style.top = `${r.top}px`;
      const move = (ev) => {
        box.style.left = `${Math.max(0, Math.min(ev.clientX - dx, innerWidth - box.offsetWidth))}px`;
        box.style.top = `${Math.max(0, Math.min(ev.clientY - dy, innerHeight - box.offsetHeight))}px`;
      };
      const up = () => { removeEventListener("mousemove", move); removeEventListener("mouseup", up); };
      addEventListener("mousemove", move);
      addEventListener("mouseup", up);
    });
    return bar;
  }

  function buildRow(param, initialText, defaultText, index, label) {
    const textarea = document.createElement("textarea");
    textarea.value = initialText;
    Object.assign(textarea.style, {
      width: "100%", height: "100%", minHeight: "64px", boxSizing: "border-box", resize: "none",
      border: "1px solid #1e241f"
    });
    textarea.addEventListener("input", () => saveSnippet(param, index, textarea.value));

    if (param.plain) {
      textarea.style.gridColumn = "1 / -1";
      return [textarea];
    }

    const insertBtn = makeButton(`Insert\n${label}`, "#3f6251", () => {
      saveSnippet(param, index, textarea.value);
      insertAtCursor(targetField, `${textarea.value}\n`);
      closePopup();
    });
    Object.assign(insertBtn.style, { whiteSpace: "pre", height: "auto" });  // allow the line break

    const resetBtn = makeButton("Reset", "#b86b4b", () => {
      textarea.value = defaultText;
      saveSnippet(param, index, textarea.value);
    });

    return [textarea, insertBtn, resetBtn];
  }

  async function openPopupForParam(paramId) {
    const param = CONFIG[paramId];
    if (!param) return;

    try {
      const { defaults, labels, snippets } = await loadParamPrompts(param);

      // Keep the window where the user dragged it when moving between lists.
      const pos = popupEl && {
        left: popupEl.style.left, top: popupEl.style.top, transform: popupEl.style.transform
      };
      closePopup();

      const rows = Math.max(1, snippets.length);
      const box = document.createElement("div");
      // "all: initial" must come first: it blocks inherited page styles; the rest re-applies ours.
      box.style.all = "initial";
      Object.assign(box.style, {
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        zIndex: "2147483647", width: CONFIG.windowWidth, height: CONFIG.windowHeight,
        maxWidth: "95vw", maxHeight: "95vh", overflowY: "auto", boxSizing: "border-box",
        border: "2px solid #1e241f", backgroundColor: "#efe8d8", padding: "8px",
        display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto",
        gridTemplateRows: `auto repeat(${rows}, minmax(64px, 1fr))`, gap: "8px"
      });
      if (pos?.left) Object.assign(box.style, pos);

      // Shadow root: page CSS cannot reach the popup's contents.
      const root = box.attachShadow({ mode: "closed" });
      root.append(makeHeader(paramId, box));
      for (let i = 0; i < snippets.length; i++) {
        root.append(...buildRow(param, snippets[i], defaults[i] ?? "", i, labels[i]));
      }

      document.body.append(box);
      popupEl = box;
      document.addEventListener("keydown", onKey, true);
    } catch (err) {
      console.error("Failed to open snippet popup:", err);
    }
  }

  function toggle() {
    if (popupEl) { closePopup(); return; }
    if (isEditable(document.activeElement)) targetField = document.activeElement;
    openPopupForParam(ORDER[0]);
  }

  globalThis.__snippetLauncher = { toggle };
  toggle();
})();
