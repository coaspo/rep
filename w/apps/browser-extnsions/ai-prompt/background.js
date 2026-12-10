const api = globalThis.browser ?? chrome;

// Toolbar click: inject prompt.js into the active tab. If it is already there,
// the script just toggles the popup (see the guard at the top of prompt.js).
api.action.onClicked.addListener((tab) => {
  if (tab?.id == null) return;
  Promise.resolve(
    api.scripting.executeScript({ target: { tabId: tab.id }, files: ["prompt.js"] })
  ).catch((err) => console.warn("Snippet launcher cannot run on this page:", err?.message ?? err));
});
