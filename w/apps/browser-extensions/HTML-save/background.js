// Runs in the page: copies the DOM, writes live field values into the copy,
// removes login popups/overlays from the copy, and downloads it.
function snapshot() {
  const clone = document.documentElement.cloneNode(true);
  const live = document.querySelectorAll('input, textarea, select');
  const copy = clone.querySelectorAll('input, textarea, select');

  live.forEach((el, i) => {
    const c = copy[i];
    if (el.tagName === 'TEXTAREA') {
      c.textContent = el.value;
    } else if (el.tagName === 'SELECT') {
      [...c.options].forEach((opt, j) => opt.toggleAttribute('selected', el.options[j].selected));
    } else if (el.type === 'checkbox' || el.type === 'radio') {
      c.toggleAttribute('checked', el.checked);
    } else if (el.type !== 'file') {
      c.setAttribute('value', el.value);
    }
  });

  // Detect popups/overlays on the live DOM before removing their copies,
  // so element indices stay aligned between document and clone.
  const allLive = document.querySelectorAll('*');
  const allCopy = clone.querySelectorAll('*');
  const toRemove = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const popupPattern = /(login|sign[-_]?in|auth|modal|popup|overlay|backdrop)/i;

  allLive.forEach((el, i) => {
    if (el.tagName === 'HTML' || el.tagName === 'BODY') return;

    const isSemanticPopup = el.matches('dialog, [role="dialog"], [aria-modal="true"], [popover]');
    let isFixedPopup = false;

    if (!isSemanticPopup) {
      const style = getComputedStyle(el);
      if (style.position === 'fixed' && style.display !== 'none' && style.visibility !== 'hidden') {
        const rect = el.getBoundingClientRect();
        const coversScreen = rect.width >= vw * 0.8 && rect.height >= vh * 0.8;
        const z = parseInt(style.zIndex, 10) || 0;
        const classOrId = `${el.id} ${el.getAttribute('class') || ''}`;
        const hasPasswordField = !!el.querySelector('input[type="password"]');

        isFixedPopup =
          coversScreen ||
          (z >= 100 && (hasPasswordField || popupPattern.test(classOrId)));
      }
    }

    if (isSemanticPopup || isFixedPopup) {
      toRemove.push(allCopy[i]);
    }
  });

  toRemove.forEach((el) => el.remove());

  // Undo scroll locks that login popups often leave on html/body.
  clone.style.removeProperty('overflow');
  clone.querySelector('body')?.style.removeProperty('overflow');

  // Keep relative links (CSS, images) pointing to the original site.
  const base = document.createElement('base');
  base.href = location.href;
  clone.querySelector('head')?.prepend(base);

  const html = '<!DOCTYPE html>\n' + clone.outerHTML;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = (document.title || 'page').replace(/[^\w-]+/g, '_') + '.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

chrome.action.onClicked.addListener((tab) => {
  chrome.scripting.executeScript({ target: { tabId: tab.id }, func: snapshot });
});
