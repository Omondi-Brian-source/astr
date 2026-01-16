document.addEventListener('DOMContentLoaded', () => {
  const authGate = document.getElementById('authGate');
  const appContent = document.getElementById('appContent');
  const authKeyInput = document.getElementById('authKey');
  const unlockBtn = document.getElementById('unlockBtn');
  const authError = document.getElementById('authError');
  const captureBtn = document.getElementById('captureBtn');
  const screenshotImg = document.getElementById('screenshot');
  const analysisSection = document.getElementById('analysisSection');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const replyContainer = document.getElementById('replyContainer');
  const reply1Btn = document.getElementById('reply1');
  const reply2Btn = document.getElementById('reply2');
  const reply3Btn = document.getElementById('reply3');
  const loadingDiv = document.getElementById('loading');
  const toast = document.getElementById('toast');
  const analysisTimer = document.getElementById('analysisTimer');

  const AUTH_STORAGE_KEY = 'astrvibeAuthUnlocked';
  const REQUIRED_AUTH_KEY = 'ASTR-ACCESS-2024';
  let timerInterval = null;
  let timerStart = 0;

  const setUnlockedState = (isUnlocked) => {
    if (authGate) {
      authGate.style.display = isUnlocked ? 'none' : 'flex';
    }
    if (appContent) {
      appContent.style.display = isUnlocked ? 'flex' : 'none';
    }
  };

  const showAuthError = (message) => {
    if (authError) {
      authError.textContent = message;
    }
  };

  const persistUnlockedState = (isUnlocked) => {
    if (chrome?.storage?.local) {
      chrome.storage.local.set({ [AUTH_STORAGE_KEY]: isUnlocked });
      return;
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(isUnlocked));
  };

  const readUnlockedState = () => {
    if (chrome?.storage?.local) {
      chrome.storage.local.get([AUTH_STORAGE_KEY], (result) => {
        const isUnlocked = Boolean(result[AUTH_STORAGE_KEY]);
        setUnlockedState(isUnlocked);
      });
      return;
    }
    const storedValue = localStorage.getItem(AUTH_STORAGE_KEY);
    setUnlockedState(storedValue === 'true');
  };

  const attemptUnlock = () => {
    const enteredKey = authKeyInput?.value?.trim();
    if (!enteredKey) {
      showAuthError('Please enter an access key.');
      return;
    }
    if (enteredKey !== REQUIRED_AUTH_KEY) {
      showAuthError('That key is invalid. Please try again.');
      return;
    }
    persistUnlockedState(true);
    showAuthError('');
    if (authKeyInput) {
      authKeyInput.value = '';
    }
    setUnlockedState(true);
  };

  if (unlockBtn) {
    unlockBtn.addEventListener('click', attemptUnlock);
  }

  if (authKeyInput) {
    authKeyInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        attemptUnlock();
      }
    });
  }

  readUnlockedState();

  const startTimer = () => {
    timerStart = Date.now();
    if (analysisTimer) {
      analysisTimer.textContent = '0.0s';
    }
    if (timerInterval) {
      clearInterval(timerInterval);
    }
    timerInterval = setInterval(() => {
      if (!analysisTimer) {
        return;
      }
      const elapsed = (Date.now() - timerStart) / 1000;
      analysisTimer.textContent = `${elapsed.toFixed(1)}s`;
    }, 100);
  };

  const stopTimer = () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };

  captureBtn.addEventListener('click', () => {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError.message);
        alert('Failed to capture tab: ' + chrome.runtime.lastError.message);
        return;
      }

      screenshotImg.src = dataUrl;
      screenshotImg.style.display = 'block';

      // Show analysis section after capture
      analysisSection.style.display = 'flex';
      analysisSection.style.flexDirection = 'column';
      analysisSection.style.alignItems = 'center';

      // Reset state
      replyContainer.style.display = 'none';
      analyzeBtn.style.display = 'block';
      analyzeBtn.innerText = 'Co-Pilot Analyze';
    });
  });

  function showToast() {
    toast.className = 'toast show';
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 2000);
  }

  async function typeReplyInActiveTab(text) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        throw new Error('No active tab found.');
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['contentScript.js']
      });

      chrome.tabs.sendMessage(tab.id, { type: 'TYPE_REPLY', text }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Failed to send message:', chrome.runtime.lastError.message);
          alert('Unable to type reply in the active tab.');
          return;
        }

        if (!response?.ok) {
          console.error('Typing failed:', response?.error);
          alert(response?.error || 'Unable to type reply in the active tab.');
          return;
        }

        showToast();
      });
    } catch (error) {
      console.error('Failed to type reply:', error);
      alert(error.message || 'Unable to type reply in the active tab.');
    }
  }

  reply1Btn.addEventListener('click', () => typeReplyInActiveTab(reply1Btn.innerText));
  reply2Btn.addEventListener('click', () => typeReplyInActiveTab(reply2Btn.innerText));
  reply3Btn.addEventListener('click', () => typeReplyInActiveTab(reply3Btn.innerText));

  const backendUrl = 'https://astrvibe-backend-ua22.vercel.app/api/analyze';

  analyzeBtn.addEventListener('click', async () => {
    const base64Image = screenshotImg.src;

    if (!base64Image) {
      alert('No screenshot found!');
      return;
    }

    analyzeBtn.disabled = true;
    analyzeBtn.innerText = 'Analyzing...';
    loadingDiv.style.display = 'block';
    replyContainer.style.display = 'none';
    startTimer();

    try {
      const payload = { image: base64Image };

      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();

      // Expecting { reply_1: "...", reply_2: "...", reply_3: "..." }
      if (data.reply_1 && data.reply_2 && data.reply_3) {
        reply1Btn.innerText = data.reply_1;
        reply2Btn.innerText = data.reply_2;
        reply3Btn.innerText = data.reply_3;
        replyContainer.style.display = 'flex';
        analyzeBtn.style.display = 'none'; // Hide analyze button after success
      } else {
        console.error('Invalid response format', data);
        throw new Error('Invalid response format from AI');
      }
    } catch (error) {
      console.error('Analysis failed:', error);
      alert('Analysis failed: ' + error.message);
      analyzeBtn.innerText = 'Co-Pilot Analyze';
    } finally {
      analyzeBtn.disabled = false;
      loadingDiv.style.display = 'none';
      stopTimer();
    }
  });
});
