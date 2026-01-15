(() => {
  if (window.__astrvibeContentScriptLoaded) {
    return;
  }
  window.__astrvibeContentScriptLoaded = true;

  const MIN_TYPING_DELAY_MS = 28;
  const MAX_TYPING_DELAY_MS = 85;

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

  const updateEditableSelection = (element) => {
    if (!element.isContentEditable) {
      return;
    }

    const selection = window.getSelection();
    if (!selection) {
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const dispatchInputEvents = (element, text) => {
    const beforeInput = new InputEvent('beforeinput', {
      bubbles: true,
      cancelable: true,
      data: text,
      inputType: 'insertText'
    });
    element.dispatchEvent(beforeInput);

    const inputEvent = new InputEvent('input', {
      bubbles: true,
      data: text,
      inputType: 'insertText'
    });
    element.dispatchEvent(inputEvent);
  };

  const insertText = (element, text) => {
    if (element.isContentEditable) {
      updateEditableSelection(element);
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        return;
      }
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      dispatchInputEvents(element, text);
      return;
    }

    const start = Number.isInteger(element.selectionStart) ? element.selectionStart : element.value.length;
    const end = Number.isInteger(element.selectionEnd) ? element.selectionEnd : element.value.length;
    element.setRangeText(text, start, end, 'end');
    element.setSelectionRange(start + text.length, start + text.length);
    dispatchInputEvents(element, text);
  };

  const getTypingDelay = () => {
    const jitter = Math.random() * (MAX_TYPING_DELAY_MS - MIN_TYPING_DELAY_MS);
    return Math.round(MIN_TYPING_DELAY_MS + jitter);
  };

  const typeText = async (element, text) => {
    element.focus();
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
    updateEditableSelection(element);

    for (const char of text) {
      insertText(element, char);
      await new Promise((resolve) => setTimeout(resolve, getTypingDelay()));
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
