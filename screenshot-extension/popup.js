
 document.addEventListener('DOMContentLoaded', () => {
+  const authGate = document.getElementById('authGate');
+  const appContent = document.getElementById('appContent');
+  const authKeyInput = document.getElementById('authKey');
+  const unlockBtn = document.getElementById('unlockBtn');
+  const authError = document.getElementById('authError');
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
 
+  const AUTH_STORAGE_KEY = 'astrvibeAuthUnlocked';
+  const REQUIRED_AUTH_KEY = 'ASTR-ACCESS-2024';
   let timerInterval = null;
   let timerStart = 0;
 
+  const setUnlockedState = (isUnlocked) => {
+    if (authGate) {
+      authGate.style.display = isUnlocked ? 'none' : 'flex';
+    }
+    if (appContent) {
+      appContent.style.display = isUnlocked ? 'flex' : 'none';
+    }
+  };
+
+  const showAuthError = (message) => {
+    if (authError) {
+      authError.textContent = message;
+    }
+  };
+
+  const persistUnlockedState = (isUnlocked) => {
+    if (chrome?.storage?.local) {
+      chrome.storage.local.set({ [AUTH_STORAGE_KEY]: isUnlocked });
+      return;
+    }
+    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(isUnlocked));
+  };
+
+  const readUnlockedState = () => {
+    if (chrome?.storage?.local) {
+      chrome.storage.local.get([AUTH_STORAGE_KEY], (result) => {
+        const isUnlocked = Boolean(result[AUTH_STORAGE_KEY]);
+        setUnlockedState(isUnlocked);
+      });
+      return;
+    }
+    const storedValue = localStorage.getItem(AUTH_STORAGE_KEY);
+    setUnlockedState(storedValue === 'true');
+  };
+
+  const attemptUnlock = () => {
+    const enteredKey = authKeyInput?.value?.trim();
+    if (!enteredKey) {
+      showAuthError('Please enter an access key.');
+      return;
+    }
+    if (enteredKey !== REQUIRED_AUTH_KEY) {
+      showAuthError('That key is invalid. Please try again.');
+      return;
+    }
+    persistUnlockedState(true);
+    showAuthError('');
+    if (authKeyInput) {
+      authKeyInput.value = '';
+    }
+    setUnlockedState(true);
+  };
+
+  if (unlockBtn) {
+    unlockBtn.addEventListener('click', attemptUnlock);
+  }
+
+  if (authKeyInput) {
+    authKeyInput.addEventListener('keydown', (event) => {
+      if (event.key === 'Enter') {
+        event.preventDefault();
+        attemptUnlock();
+      }
+    });
+  }
+
+  readUnlockedState();
+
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
