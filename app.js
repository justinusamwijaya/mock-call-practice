// Mock Call Practice — app logic.
// Reads SCRIPTS from convo.js. No framework, no build step.

const STATUS = {
  IDLE: 'idle',
  SPEAKING: 'speaking',
  AWAITING_RECORD: 'awaiting_record',
  RECORDING: 'recording',
  PREVIEWING: 'previewing',
  COMPLETE: 'complete'
};

const SPEECH_SYNTHESIS_SUPPORTED = 'speechSynthesis' in window;

const state = {
  scriptId: null,
  turnIndex: 0,
  status: STATUS.IDLE,
  mediaStream: null,
  mediaRecorder: null,
  recordedChunks: [],
  recordedBlobUrl: null,
  currentUtterance: null,
  pendingOnDone: null,
  hintRevealed: false,
  history: []
};

// --- DOM refs ---
const scriptSelect = document.getElementById('scriptSelect');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const chatLog = document.getElementById('chatLog');

const speakingIndicator = document.getElementById('speakingIndicator');
const skipSpeechBtn = document.getElementById('skipSpeechBtn');
const replayRow = document.getElementById('replayRow');
const replayBtn = document.getElementById('replayBtn');

const hintPanel = document.getElementById('hintPanel');
const hintText = document.getElementById('hintText');
const hintToggleBtn = document.getElementById('hintToggleBtn');

const recordBtn = document.getElementById('recordBtn');
const stopBtn = document.getElementById('stopBtn');

const previewPanel = document.getElementById('previewPanel');
const playbackAudio = document.getElementById('playbackAudio');
const reRecordBtn = document.getElementById('reRecordBtn');
const approveBtn = document.getElementById('approveBtn');

const completePanel = document.getElementById('completePanel');
const restartBtn = document.getElementById('restartBtn');

const micError = document.getElementById('micError');

// --- init ---
function init() {
  SCRIPTS.forEach((script) => {
    if (!isValidScript(script)) {
      console.warn(`Skipping script "${script.id}": turns must be a non-empty array of {speaker: 'user'|'system'} entries.`);
      return;
    }
    const option = document.createElement('option');
    option.value = script.id;
    option.textContent = script.title;
    scriptSelect.appendChild(option);
  });

  startBtn.addEventListener('click', () => startScript(scriptSelect.value));
  resetBtn.addEventListener('click', resetToPicker);
  restartBtn.addEventListener('click', resetToPicker);
  skipSpeechBtn.addEventListener('click', onSkipSpeechClick);
  replayBtn.addEventListener('click', onReplaySpeechClick);
  recordBtn.addEventListener('click', onRecordClick);
  stopBtn.addEventListener('click', onStopClick);
  reRecordBtn.addEventListener('click', onReRecordClick);
  approveBtn.addEventListener('click', onApproveClick);
  hintToggleBtn.addEventListener('click', onHintToggleClick);

  window.addEventListener('beforeunload', stopAllTracks);
}

function isValidScript(script) {
  return Array.isArray(script.turns) && script.turns.length > 0 &&
    script.turns.every((t) => t.speaker === 'user' || t.speaker === 'system');
}

function currentScript() {
  return SCRIPTS.find((s) => s.id === state.scriptId);
}

// --- state machine ---
function startScript(scriptId) {
  state.scriptId = scriptId;
  state.turnIndex = 0;
  state.status = STATUS.IDLE;
  state.history = [];
  state.hintRevealed = false;
  chatLog.innerHTML = '';
  micError.hidden = true;

  scriptSelect.parentElement.hidden = true;
  resetBtn.hidden = false;
  completePanel.hidden = true;

  advanceTurn();
}

function advanceTurn() {
  const script = currentScript();
  if (state.turnIndex >= script.turns.length) {
    state.status = STATUS.COMPLETE;
    render();
    return;
  }

  const turn = script.turns[state.turnIndex];
  if (turn.speaker === 'system') {
    appendBubble({ speaker: 'system', text: turn.text });
    speakSystemLine(turn.text, () => {
      state.turnIndex += 1;
      advanceTurn();
    });
  } else {
    state.hintRevealed = false;
    state.status = STATUS.AWAITING_RECORD;
    render();
  }
}

function onHintToggleClick() {
  state.hintRevealed = !state.hintRevealed;
  render();
}

function onApproveClick() {
  if (state.status !== STATUS.PREVIEWING) return;

  state.history.push({
    speaker: 'user',
    audioUrl: state.recordedBlobUrl
  });
  appendBubble(state.history[state.history.length - 1]);

  state.recordedBlobUrl = null;
  state.recordedChunks = [];

  state.turnIndex += 1;
  advanceTurn();
}

function resetToPicker() {
  stopAllTracks();
  state.scriptId = null;
  state.turnIndex = 0;
  state.status = STATUS.IDLE;
  state.history = [];
  chatLog.innerHTML = '';
  if (state.recordedBlobUrl) URL.revokeObjectURL(state.recordedBlobUrl);
  state.recordedBlobUrl = null;

  scriptSelect.parentElement.hidden = false;
  resetBtn.hidden = true;
  completePanel.hidden = true;
  previewPanel.hidden = true;
  micError.hidden = true;
  render();
}

// --- speechSynthesis (system/Customer lines) ---
// Speaks `text` and invokes `onDone` once speech finishes (or immediately if
// speech synthesis isn't supported). Does not touch chat history or turnIndex —
// callers decide what "done" means (advance the script, or just stop speaking).
function speakSystemLine(text, onDone) {
  state.pendingOnDone = onDone;

  if (!SPEECH_SYNTHESIS_SUPPORTED) {
    onDone();
    return;
  }

  state.status = STATUS.SPEAKING;
  render();

  const utterance = new SpeechSynthesisUtterance(text);
  state.currentUtterance = utterance;
  utterance.onend = onDone;
  utterance.onerror = onDone;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

// Cuts the current speech short and jumps straight to whatever "done"
// means for it — advancing the script for a normal Customer line, or just
// re-enabling recording (without advancing) for a clarification/replay.
function onSkipSpeechClick() {
  const onDone = state.pendingOnDone;
  if (state.currentUtterance) {
    state.currentUtterance.onend = null;
    state.currentUtterance.onerror = null;
  }
  speechSynthesis.cancel();
  if (onDone) onDone();
}

function onReplaySpeechClick() {
  const prevTurn = currentScript().turns[state.turnIndex - 1];
  if (!prevTurn) return;
  speakSystemLine(prevTurn.text, () => {
    state.status = STATUS.AWAITING_RECORD;
    render();
  });
}

// --- MediaRecorder (Agent/user recording) ---
// Grabs a brand-new mic stream every time rather than reusing one across
// recordings — on mobile browsers (notably iOS Safari), running a second
// MediaRecorder session off an already-used MediaStream tends to produce a
// corrupted/undecodable recording, which is why only the first take played back.
async function ensureMicStream() {
  stopAllTracks();
  state.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  return state.mediaStream;
}

function pickSupportedMimeType() {
  const candidates = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const type of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return undefined; // let the browser pick its default
}

async function onRecordClick() {
  if (state.status !== STATUS.AWAITING_RECORD) return;

  let stream;
  try {
    stream = await ensureMicStream();
  } catch (err) {
    showMicError('Microphone access was denied or unavailable. Please allow microphone access and try again.');
    return;
  }

  state.recordedChunks = [];
  const mimeType = pickSupportedMimeType();
  state.mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  state.mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) state.recordedChunks.push(e.data);
  };
  state.mediaRecorder.onstop = onRecorderStopped;
  state.mediaRecorder.start();

  state.status = STATUS.RECORDING;
  render();
}

function onStopClick() {
  if (state.status !== STATUS.RECORDING) return;
  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    state.mediaRecorder.stop();
  }
}

function onRecorderStopped() {
  const blob = new Blob(state.recordedChunks, { type: state.mediaRecorder.mimeType });
  if (state.recordedBlobUrl) URL.revokeObjectURL(state.recordedBlobUrl);
  state.recordedBlobUrl = URL.createObjectURL(blob);
  stopAllTracks();
  state.status = STATUS.PREVIEWING;
  render();
}

function onReRecordClick() {
  if (state.status !== STATUS.PREVIEWING) return;
  if (state.recordedBlobUrl) URL.revokeObjectURL(state.recordedBlobUrl);
  state.recordedBlobUrl = null;
  state.recordedChunks = [];
  state.status = STATUS.AWAITING_RECORD;
  render();
}

function stopAllTracks() {
  if (state.mediaStream) {
    state.mediaStream.getTracks().forEach((t) => t.stop());
    state.mediaStream = null;
  }
}

function showMicError(message) {
  micError.textContent = message;
  micError.hidden = false;
}

// --- rendering ---
function appendBubble(entry) {
  const bubble = document.createElement('div');
  bubble.className = `bubble ${entry.speaker}`;

  const label = document.createElement('div');
  label.className = 'bubble-label';
  label.textContent = entry.speaker === 'system' ? 'Customer' : 'You (Agent)';
  bubble.appendChild(label);

  if (entry.text) {
    const text = document.createElement('div');
    text.className = 'bubble-text';
    text.textContent = entry.text;
    bubble.appendChild(text);
  }

  if (entry.audioUrl) {
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.src = entry.audioUrl;
    bubble.appendChild(audio);
  }

  chatLog.appendChild(bubble);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function render() {
  speakingIndicator.hidden = state.status !== STATUS.SPEAKING;

  const prevTurn = state.scriptId && state.turnIndex > 0 ? currentScript().turns[state.turnIndex - 1] : null;
  replayRow.hidden = !(prevTurn && prevTurn.speaker === 'system' && state.status === STATUS.AWAITING_RECORD);

  const activeTurn = state.scriptId ? currentScript().turns[state.turnIndex] : null;
  const showHintPanel = state.status === STATUS.AWAITING_RECORD && activeTurn && activeTurn.speaker === 'user' && activeTurn.text;
  hintPanel.hidden = !showHintPanel;
  if (showHintPanel) {
    hintText.textContent = activeTurn.text;
    hintText.hidden = !state.hintRevealed;
    hintToggleBtn.textContent = state.hintRevealed ? 'Hide hint' : 'Show hint';
  }

  recordBtn.disabled = state.status !== STATUS.AWAITING_RECORD;
  stopBtn.disabled = state.status !== STATUS.RECORDING;

  previewPanel.hidden = state.status !== STATUS.PREVIEWING;
  if (state.status === STATUS.PREVIEWING) {
    playbackAudio.src = state.recordedBlobUrl;
  }

  completePanel.hidden = state.status !== STATUS.COMPLETE;
  if (state.status === STATUS.COMPLETE) {
    stopAllTracks();
  }
}

init();
render();
