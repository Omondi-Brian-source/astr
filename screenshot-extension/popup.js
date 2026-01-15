document.addEventListener('DOMContentLoaded', () => {
  const captureBtn = document.getElementById('captureBtn');
  const screenshotImg = document.getElementById('screenshot');
  const analysisSection = document.getElementById('analysisSection');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const voiceBtn = document.getElementById('voiceBtn');
  const voiceTranscript = document.getElementById('voiceTranscript');
  const voiceNoteStatus = document.getElementById('voiceNoteStatus');
  const voiceError = document.getElementById('voiceError');
  const modeInputs = document.querySelectorAll('input[name="replyMode"]');
  const modeHelp = document.getElementById('modeHelp');
  const voiceSection = document.getElementById('voiceSection');
  const recordBtn = document.getElementById('recordBtn');
  const voiceCaptureStatus = document.getElementById('voiceCaptureStatus');
  const voiceCaptureStatusText = document.getElementById('voiceCaptureStatusText');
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
  let currentMode = 'screenshot';

  let voiceCaptureRecognition = null;
  let isCapturingVoice = false;
  let transcriptValue = '';
  let finalTranscript = '';

  let voiceNoteRecognition = null;
  let isNoteRecording = false;

  const helpCopy = {
    screenshot: 'Capture a screenshot to generate AI replies from the image.',
    voice: 'Record a voice reply for cleanup and send the transcript with the screenshot.'
  };

  const getAnalyzeLabel = () => (currentMode === 'voice' ? 'Clean Up Voice Reply' : 'Co-Pilot Analyze');

  const updateAnalyzeLabel = () => {
    if (analyzeBtn) {
      analyzeBtn.innerText = getAnalyzeLabel();
    }
  };

  const updateVoiceCaptureStatus = ({ message, showSpinner }) => {
    if (!voiceCaptureStatus || !voiceCaptureStatusText) {
      return;
    }
    voiceCaptureStatusText.textContent = message;
    voiceCaptureStatus.style.display = 'flex';
    const spinner = voiceCaptureStatus.querySelector('.spinner');
    if (spinner) {
      spinner.style.display = showSpinner ? 'inline-block' : 'none';
    }
  };

  const hideVoiceCaptureStatus = () => {
    if (voiceCaptureStatus) {
      voiceCaptureStatus.style.display = 'none';
    }
  };

  const showVoiceNoteStatus = (message) => {
    if (!voiceNoteStatus) {
      return;
    }
    voiceNoteStatus.textContent = message;
    voiceNoteStatus.style.display = 'flex';
  };

  const hideVoiceNoteStatus = () => {
    if (voiceNoteStatus) {
      voiceNoteStatus.style.display = 'none';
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

  const requestMicrophoneAccess = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showVoiceError('Voice input is not supported in this browser.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch (error) {
      const message = error?.name === 'NotAllowedError'
        ? 'Microphone access denied. Allow mic access to use voice input.'
        : 'Unable to access the microphone.';
      showVoiceError(message);
      return false;
    }
  };

  const setVoiceButtonLabel = (label) => {
    if (voiceBtn) {
      voiceBtn.textContent = label;
    }
  };

  const resetVoiceNoteState = () => {
    isNoteRecording = false;
    setVoiceButtonLabel('Start voice input');
    hideVoiceNoteStatus();
  };

  const stopCaptureIfNeeded = () => {
    if (voiceCaptureRecognition && isCapturingVoice) {
      voiceCaptureRecognition.stop();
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
      stopCaptureIfNeeded();
      hideVoiceCaptureStatus();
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
    voiceCaptureRecognition = new SpeechRecognition();
    voiceCaptureRecognition.continuous = true;
    voiceCaptureRecognition.interimResults = true;
    voiceCaptureRecognition.lang = navigator.language || 'en-US';

    voiceCaptureRecognition.onstart = () => {
      isCapturingVoice = true;
      if (recordBtn) {
        recordBtn.innerText = 'Stop Voice Capture';
      }
      updateVoiceCaptureStatus({ message: 'Listening for your voice reply...', showSpinner: true });
    };

    voiceCaptureRecognition.onend = () => {
      isCapturingVoice = false;
      if (recordBtn) {
        recordBtn.innerText = 'Start Voice Capture';
      }
      if (currentMode === 'voice') {
        updateVoiceCaptureStatus({ message: 'Voice capture paused. You can continue or analyze.', showSpinner: false });
      } else {
        hideVoiceCaptureStatus();
      }
    };

    voiceCaptureRecognition.onerror = (event) => {
      isCapturingVoice = false;
      if (recordBtn) {
        recordBtn.innerText = 'Start Voice Capture';
      }
      updateVoiceCaptureStatus({ message: `Voice capture error: ${event.error}`, showSpinner: false });
    };

    voiceCaptureRecognition.onresult = (event) => {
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

    voiceNoteRecognition = new SpeechRecognition();
    voiceNoteRecognition.lang = navigator.language || 'en-US';
    voiceNoteRecognition.interimResults = true;
    voiceNoteRecognition.continuous = false;
    voiceNoteRecognition.maxAlternatives = 1;

    voiceNoteRecognition.addEventListener('start', () => {
      isNoteRecording = true;
      clearVoiceError();
      setVoiceButtonLabel('Listening...');
      showVoiceNoteStatus('Listening for speech...');
    });

    voiceNoteRecognition.addEventListener('result', (event) => {
      let transcriptText = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcriptText += event.results[i][0].transcript;
      }
      if (voiceTranscript) {
        voiceTranscript.value = transcriptText.trim();
      }
      showVoiceNoteStatus('Voice note captured. You can edit it before analyzing.');
    });

    voiceNoteRecognition.addEventListener('error', (event) => {
      const message = event.error === 'not-allowed'
        ? 'Microphone access denied. Allow mic access to use voice input.'
        : `Transcription failed: ${event.error}`;
      showVoiceError(message);
      resetVoiceNoteState();
    });

    voiceNoteRecognition.addEventListener('end', () => {
      if (!isNoteRecording) {
        return;
      }
      isNoteRecording = false;
      setVoiceButtonLabel('Start voice input');
      if (!voiceTranscript?.value) {
        showVoiceNoteStatus('No speech detected. Try again.');
      }
    });
  } else {
    if (recordBtn) {
      recordBtn.disabled = true;
    }
    updateVoiceCaptureStatus({ message: 'Speech recognition is not supported in this browser.', showSpinner: false });
    if (voiceBtn) {
      voiceBtn.disabled = true;
    }
    showVoiceError('Voice input is not supported in this browser.');
  }

  if (recordBtn) {
    recordBtn.addEventListener('click', async () => {
      if (!voiceCaptureRecognition) {
        return;
      }
      if (isCapturingVoice) {
        voiceCaptureRecognition.stop();
        return;
      }
      clearVoiceError();
      const micReady = await requestMicrophoneAccess();
      if (!micReady) {
        hideVoiceCaptureStatus();
        return;
      }
      if (transcriptEl && transcriptEl.value.trim()) {
        finalTranscript = `${transcriptEl.value.trim()} `;
      }
      voiceCaptureRecognition.start();
    });
  }

  if (voiceBtn) {
    voiceBtn.addEventListener('click', async () => {
      clearVoiceError();
      if (!voiceNoteRecognition) {
        return;
      }
      if (isNoteRecording) {
        voiceNoteRecognition.stop();
        resetVoiceNoteState();
        return;
      }
      const micReady = await requestMicrophoneAccess();
      if (!micReady) {
        resetVoiceNoteState();
        return;
      }
      try {
        voiceNoteRecognition.start();
      } catch (error) {
        showVoiceError(error.message || 'Unable to start voice input.');
        resetVoiceNoteState();
      }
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
        payload.voiceTranscript = transcriptValue.trim() || null;
      } else if (voiceText) {
        payload.voiceTranscript = voiceText;
      }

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
