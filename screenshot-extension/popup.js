document.addEventListener('DOMContentLoaded', () => {
  const captureBtn = document.getElementById('captureBtn');
  const screenshotImg = document.getElementById('screenshot');
  const analysisSection = document.getElementById('analysisSection');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const voiceBtn = document.getElementById('voiceBtn');
  const voiceTranscript = document.getElementById('voiceTranscript');
  const voiceStatus = document.getElementById('voiceStatus');
  const voiceError = document.getElementById('voiceError');
  const modeInputs = document.querySelectorAll('input[name="replyMode"]');
  const modeHelp = document.getElementById('modeHelp');
  const voiceSection = document.getElementById('voiceSection');
  const recordBtn = document.getElementById('recordBtn');
  const voiceStatus = document.getElementById('voiceStatus');
  const voiceStatusText = document.getElementById('voiceStatusText');
  const transcriptEl = document.getElementById('transcript');
  const replyContainer = document.getElementById('replyContainer');
  const reply1Btn = document.getElementById('reply1');
  const reply2Btn = document.getElementById('reply2');
  const reply3Btn = document.getElementById('reply3');
  const loadingDiv = document.getElementById('loading');
  const toast = document.getElementById('toast');
  const analysisTimer = document.getElementById('analysisTimer');

  let timerInterval = null;
  let timerStart = 0;
  let isRecording = false;
  let recognition = null;

  const showVoiceStatus = (message) => {
    if (!voiceStatus) {
      return;
    }
    voiceStatus.textContent = message;
    voiceStatus.style.display = 'flex';
  let currentMode = 'screenshot';
  let recognition = null;
  let isRecording = false;
  let transcriptValue = '';
  let finalTranscript = '';

  const helpCopy = {
    screenshot: 'Capture a screenshot to generate AI replies from the image.',
    voice: 'Record a voice reply for cleanup and send the transcript with the screenshot.'
  };

  const getAnalyzeLabel = () => (currentMode === 'voice' ? 'Clean Up Voice Reply' : 'Co-Pilot Analyze');

  const updateAnalyzeLabel = () => {
    analyzeBtn.innerText = getAnalyzeLabel();
  };

  const updateVoiceStatus = ({ message, showSpinner }) => {
    if (!voiceStatus || !voiceStatusText) {
      return;
    }
    voiceStatusText.textContent = message;
    voiceStatus.style.display = 'flex';
    const spinner = voiceStatus.querySelector('.spinner');
    if (spinner) {
      spinner.style.display = showSpinner ? 'inline-block' : 'none';
    }
  };

  const hideVoiceStatus = () => {
    if (voiceStatus) {
      voiceStatus.style.display = 'none';
    }
  };

  const showVoiceError = (message) => {
    if (!voiceError) {
      return;
    }
    voiceError.textContent = message;
    voiceError.style.display = 'flex';
  };

  const clearVoiceError = () => {
    if (voiceError) {
      voiceError.style.display = 'none';
      voiceError.textContent = '';
    }
  };

  const setVoiceButtonLabel = (label) => {
    if (voiceBtn) {
      voiceBtn.textContent = label;
    }
  };

  const resetVoiceState = () => {
    isRecording = false;
    setVoiceButtonLabel('Start voice input');
    hideVoiceStatus();
  };
  const stopRecognitionIfNeeded = () => {
    if (recognition && isRecording) {
      recognition.stop();
    }
  };

  const setMode = (mode) => {
    currentMode = mode;
    if (modeHelp) {
      modeHelp.textContent = helpCopy[mode] || '';
    }
    if (voiceSection) {
      voiceSection.style.display = mode === 'voice' ? 'flex' : 'none';
    }
    if (mode !== 'voice') {
      stopRecognitionIfNeeded();
      hideVoiceStatus();
    } else if (!recognition) {
      updateVoiceStatus({ message: 'Speech recognition is not supported in this browser.', showSpinner: false });
    }
    updateAnalyzeLabel();
  };

  modeInputs.forEach((input) => {
    input.addEventListener('change', (event) => {
      setMode(event.target.value);
    });
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      isRecording = true;
      if (recordBtn) {
        recordBtn.innerText = 'Stop Voice Capture';
      }
      updateVoiceStatus({ message: 'Listening for your voice reply...', showSpinner: true });
    };

    recognition.onend = () => {
      isRecording = false;
      if (recordBtn) {
        recordBtn.innerText = 'Start Voice Capture';
      }
      if (currentMode === 'voice') {
        updateVoiceStatus({ message: 'Voice capture paused. You can continue or analyze.', showSpinner: false });
      } else {
        hideVoiceStatus();
      }
    };

    recognition.onerror = (event) => {
      isRecording = false;
      if (recordBtn) {
        recordBtn.innerText = 'Start Voice Capture';
      }
      updateVoiceStatus({ message: `Voice capture error: ${event.error}`, showSpinner: false });
    };

    recognition.onresult = (event) => {
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcriptChunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += `${transcriptChunk} `;
        } else {
          interimTranscript += transcriptChunk;
        }
      }
      const combined = `${finalTranscript}${interimTranscript}`.trim();
      transcriptValue = combined;
      if (transcriptEl) {
        transcriptEl.value = combined;
      }
    };
  } else {
    if (recordBtn) {
      recordBtn.disabled = true;
    }
    updateVoiceStatus({ message: 'Speech recognition is not supported in this browser.', showSpinner: false });
  }

  if (recordBtn) {
    recordBtn.addEventListener('click', () => {
      if (!recognition) {
        return;
      }
      if (isRecording) {
        recognition.stop();
        return;
      }
      if (transcriptEl && transcriptEl.value.trim()) {
        finalTranscript = `${transcriptEl.value.trim()} `;
      }
      recognition.start();
    });
  }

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
      updateAnalyzeLabel();
    });
  });

  function showToast() {
    toast.className = "toast show";
    setTimeout(function () { toast.className = toast.className.replace("show", ""); }, 2000);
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

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (voiceBtn) {
      voiceBtn.disabled = true;
    }
    showVoiceError('Voice input is not supported in this browser.');
  } else if (voiceBtn) {
    recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.addEventListener('start', () => {
      isRecording = true;
      clearVoiceError();
      setVoiceButtonLabel('Listening...');
      showVoiceStatus('Listening for speech...');
    });

    recognition.addEventListener('result', (event) => {
      let transcriptText = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcriptText += event.results[i][0].transcript;
      }
      if (voiceTranscript) {
        voiceTranscript.value = transcriptText.trim();
      }
      showVoiceStatus('Voice note captured. You can edit it before analyzing.');
    });

    recognition.addEventListener('error', (event) => {
      const message = event.error === 'not-allowed'
        ? 'Microphone access denied. Allow mic access to use voice input.'
        : `Transcription failed: ${event.error}`;
      showVoiceError(message);
      resetVoiceState();
    });

    recognition.addEventListener('end', () => {
      if (!isRecording) {
        return;
      }
      isRecording = false;
      setVoiceButtonLabel('Start voice input');
      if (!voiceTranscript?.value) {
        showVoiceStatus('No speech detected. Try again.');
      }
    });

    voiceBtn.addEventListener('click', () => {
      clearVoiceError();
      if (isRecording) {
        recognition.stop();
        resetVoiceState();
        return;
      }
      try {
        recognition.start();
      } catch (error) {
        showVoiceError(error.message || 'Unable to start voice input.');
        resetVoiceState();
      }
    });
  }

  const backendUrl = 'https://astrvibe-backend-ua22.vercel.app/api/analyze';

  analyzeBtn.addEventListener('click', async () => {
    const base64Image = screenshotImg.src;
    const voiceText = voiceTranscript?.value?.trim();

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
      if (currentMode === 'voice') {
        payload.transcript = transcriptValue.trim();
      }

      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ image: base64Image, voiceTranscript: voiceText || null })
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
        console.error("Invalid response format", data);
        throw new Error("Invalid response format from AI");
      }

    } catch (error) {
      console.error('Analysis failed:', error);
      alert('Analysis failed: ' + error.message);
      analyzeBtn.innerText = getAnalyzeLabel();
    } finally {
      analyzeBtn.disabled = false;
      loadingDiv.style.display = 'none';
      stopTimer();
      if (analyzeBtn.style.display !== 'none') {
        updateAnalyzeLabel();
      }
    }
  });

  setMode(currentMode);
});
