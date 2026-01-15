(() => {
  if (window.__astrvibeContentScriptLoaded) {
    return;
  }
  window.__astrvibeContentScriptLoaded = true;

  const TYPING_DELAY_MS = 25;

  const isElementVisible = (element) => {
    if (!element) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const isTextInput = (element) => {
    if (!element) {
      return false;
    }

    if (element.isContentEditable) {
      return true;
    }

    if (element.tagName === 'TEXTAREA') {
      return true;
    }

    if (element.tagName === 'INPUT') {
      const type = element.getAttribute('type');
      return !type || ['text', 'search', 'email', 'url'].includes(type);
    }

    return false;
  };

  const findReplyInput = () => {
    const activeElement = document.activeElement;
    if (isTextInput(activeElement)) {
      return activeElement;
    }

    const candidates = [
      ...document.querySelectorAll('textarea, input[type="text"], input[type="search"], input[type="email"], input[type="url"], input:not([type]), [contenteditable="true"]')
    ];

    return candidates.find((candidate) => isTextInput(candidate) && isElementVisible(candidate)) || null;
  };

  const insertText = (element, text) => {
    if (element.isContentEditable) {
      document.execCommand('insertText', false, text);
      return;
    }

    const start = Number.isInteger(element.selectionStart) ? element.selectionStart : element.value.length;
    const end = Number.isInteger(element.selectionEnd) ? element.selectionEnd : element.value.length;
    element.setRangeText(text, start, end, 'end');
    element.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const typeText = async (element, text) => {
    element.focus();

    for (const char of text) {
      insertText(element, char);
      await new Promise((resolve) => setTimeout(resolve, TYPING_DELAY_MS));
    }
  };

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== 'TYPE_REPLY') {
      return;
    }

    const target = findReplyInput();
    if (!target) {
      sendResponse({ ok: false, error: 'No reply input found.' });
      return;
    }

    typeText(target, message.text)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error?.message || String(error) }));

    return true;
  });
})();
