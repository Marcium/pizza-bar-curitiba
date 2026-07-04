/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Shared AudioContext lazy singleton to avoid "Only a limited number of AudioContexts can be created" errors
let sharedCtx: AudioContext | null = null;

function getSharedContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;
    
    if (!sharedCtx) {
      sharedCtx = new AudioContextClass();
    }
    
    // Recreate if context is closed
    if (sharedCtx && sharedCtx.state === 'closed') {
      sharedCtx = new AudioContextClass();
    }
    
    // Attempt to resume context if suspended (safari/chrome autoplay blocks)
    if (sharedCtx && sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    
    return sharedCtx;
  } catch (err) {
    console.warn("Failed to get/create shared AudioContext:", err);
    return null;
  }
}

// Global event listener to automatically resume Web Audio Context on first mobile screen interaction
if (typeof window !== "undefined") {
  const unlockAudio = () => {
    try {
      const ctx = getSharedContext();
      if (ctx && ctx.state === "suspended") {
        ctx.resume();
      }
    } catch (e) {
      console.warn("Could not unlock audio context:", e);
    }
    window.removeEventListener("click", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
  };
  window.addEventListener("click", unlockAudio);
  window.addEventListener("touchstart", unlockAudio);
}

// Simple, lightweight IndexedDB helper to store larger audio files without filling up localStorage (5MB limit)
const DB_NAME = "PizzaBarSoundsDB";
const STORE_NAME = "sounds";

function getDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error("IndexedDB is not supported"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveSoundToIndexedDB(key: string, base64Data: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(base64Data, key);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("IndexedDB put failed, falling back:", err);
  }
}

export async function getSoundFromIndexedDB(key: string): Promise<string | null> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("IndexedDB get failed:", err);
    return null;
  }
}

// Memory cache for custom sounds
const cachedCustomSounds: { admin?: string; client?: string } = {};

// Asynchronously load custom sounds from IndexedDB into memory on startup
if (typeof window !== "undefined") {
  getSoundFromIndexedDB("pizza_sound_custom_admin").then(data => {
    if (data) {
      cachedCustomSounds.admin = data;
    } else {
      cachedCustomSounds.admin = localStorage.getItem("pizza_sound_custom_admin") || undefined;
    }
  }).catch(() => {
    cachedCustomSounds.admin = localStorage.getItem("pizza_sound_custom_admin") || undefined;
  });

  getSoundFromIndexedDB("pizza_sound_custom_client").then(data => {
    if (data) {
      cachedCustomSounds.client = data;
    } else {
      cachedCustomSounds.client = localStorage.getItem("pizza_sound_custom_client") || undefined;
    }
  }).catch(() => {
    cachedCustomSounds.client = localStorage.getItem("pizza_sound_custom_client") || undefined;
  });
}

export function saveCustomSound(role: 'admin' | 'client', base64Data: string) {
  cachedCustomSounds[role] = base64Data;
  saveSoundToIndexedDB(`pizza_sound_custom_${role}`, base64Data);
  // Also save to localStorage if it's small to keep full backward compatibility
  if (base64Data.length < 800000) {
    try {
      localStorage.setItem(`pizza_sound_custom_${role}`, base64Data);
    } catch (e) {
      console.warn("Failed saving custom sound to localStorage (quota full), IndexedDB is active:", e);
    }
  }
}

export function getCustomSound(role: 'admin' | 'client'): string {
  return cachedCustomSounds[role] || localStorage.getItem(`pizza_sound_custom_${role}`) || "";
}

// Active custom audio tracking to avoid overlapping playbacks
let activeCustomAudio: HTMLAudioElement | null = null;

export function stopCustomAudio() {
  try {
    if (activeCustomAudio) {
      activeCustomAudio.pause();
      activeCustomAudio.currentTime = 0;
      activeCustomAudio = null;
    }
  } catch (err) {
    console.warn("Error stopping custom audio:", err);
  }
}

// Play custom uploaded base64 sound or preset
function playCustomAudio(base64Data: string, volume: number = 0.8) {
  try {
    if (!base64Data) return;
    
    // Stop any currently playing custom audio before starting a new one
    stopCustomAudio();

    const audio = new Audio(base64Data);
    audio.volume = volume;
    activeCustomAudio = audio;
    
    audio.play().catch(err => {
      console.warn("HTML5 Audio playback failed (needs user gesture):", err);
    });
  } catch (err) {
    console.error("HTML5 Audio setup error:", err);
  }
}

// Synthesis helpers for different tones
function synthesizeChime(ctx: AudioContext, now: number, volume: number = 0.15) {
  try {
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now); // C5
    osc1.frequency.setValueAtTime(783.99, now + 0.15); // G5
    
    gain1.gain.setValueAtTime(volume, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.start(now);
    osc1.stop(now + 0.6);
  } catch (err) {
    console.warn("Chime synthesis warning:", err);
  }
}

function synthesizeRetroRing(ctx: AudioContext, now: number, volume: number = 0.12) {
  try {
    // Classic old-school double trill bell
    const duration = 0.8;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    
    // High-speed alternating frequency (trill)
    for (let i = 0; i < 8; i++) {
      const t = now + (i * 0.1);
      osc.frequency.setValueAtTime(i % 2 === 0 ? 800 : 950, t);
    }
    
    gain.gain.setValueAtTime(volume, now);
    // Break ring into double ring
    gain.gain.setValueAtTime(volume, now + 0.35);
    gain.gain.setValueAtTime(0, now + 0.38);
    gain.gain.setValueAtTime(volume, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + duration);
  } catch (err) {
    console.warn("Retro ring synthesis warning:", err);
  }
}

function synthesizeUrgentAlarm(ctx: AudioContext, now: number, volume: number = 0.15) {
  try {
    // Beep-beep alarm
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    
    // Modulating sound
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(440, now + 0.15);
    osc.frequency.setValueAtTime(880, now + 0.3);
    osc.frequency.setValueAtTime(440, now + 0.45);
    
    gain.gain.setValueAtTime(volume, now);
    gain.gain.setValueAtTime(0, now + 0.13);
    gain.gain.setValueAtTime(volume, now + 0.15);
    gain.gain.setValueAtTime(0, now + 0.28);
    gain.gain.setValueAtTime(volume, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.6);
  } catch (err) {
    console.warn("Alarm synthesis warning:", err);
  }
}

function synthesizePopBubble(ctx: AudioContext, now: number, volume: number = 0.12) {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15); // Quick rise
    
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.2);
  } catch (err) {
    console.warn("Bubble synthesis warning:", err);
  }
}

function synthesizeClassicBeep(ctx: AudioContext, now: number, volume: number = 0.12) {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now); // B5 crisp note
    
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.4);
  } catch (err) {
    console.warn("Beep synthesis warning:", err);
  }
}

// Helper to play a specific preset tone
export function playPresetTone(toneId: string, volume: number = 0.8, isCustomFallbackData?: string) {
  try {
    if (toneId === 'custom' && isCustomFallbackData) {
      playCustomAudio(isCustomFallbackData, volume);
      return;
    }

    const ctx = getSharedContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    
    // Convert slider volume (e.g., 0.8) to context scale
    const gainScale = volume * 0.15; 

    switch (toneId) {
      case 'chime':
        synthesizeChime(ctx, now, gainScale);
        break;
      case 'retro_ring':
        synthesizeRetroRing(ctx, now, gainScale);
        break;
      case 'alarm':
        synthesizeUrgentAlarm(ctx, now, gainScale);
        break;
      case 'bubble':
        synthesizePopBubble(ctx, now, gainScale);
        break;
      case 'classic':
      default:
        synthesizeClassicBeep(ctx, now, gainScale);
        break;
    }
  } catch (err) {
    console.error("Preset audio playback error:", err);
  }
}

// Enhanced playSound function
export function playSound(type: 'new-order' | 'status-change' | 'print-beep' | 'error' | 'click' | 'message-beep') {
  try {
    const isClient = typeof window !== 'undefined';
    if (!isClient) return;

    // Check if there is a customized sound tone selected for the role
    const isAdminSoundType = type === 'new-order' || type === 'message-beep'; 
    const role = isAdminSoundType ? 'admin' : 'client';
    
    const selectedTone = localStorage.getItem(`pizza_sound_config_${role}`) || 'default';
    const volume = parseFloat(localStorage.getItem(`pizza_sound_volume_${role}`) || '0.8');

    // If a custom preset tone is selected, play it instead of the system default
    if (selectedTone !== 'default' && (type === 'new-order' || type === 'status-change' || type === 'message-beep')) {
      const customData = localStorage.getItem(`pizza_sound_custom_${role}`) || '';
      playPresetTone(selectedTone, volume, customData);
      return;
    }

    // Otherwise, play the default synthesized sound effects
    const ctx = getSharedContext();
    if (!ctx) return;
    
    if (type === 'message-beep') {
      // Clean sweet double notification beep (G5 then C6)
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(783.99, now); // G5
      osc.frequency.setValueAtTime(1046.50, now + 0.08); // C6
      
      gain.gain.setValueAtTime(0.12 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'new-order') {
      // Elegant bell chime (two notes: C5 then G5)
      const now = ctx.currentTime;
      synthesizeChime(ctx, now, 0.15 * volume);
    } else if (type === 'status-change') {
      // Warm sliding chime (E5 up to A5)
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(659.25, now); // E5
      osc.frequency.exponentialRampToValueAtTime(880.00, now + 0.2); // A5
      
      gain.gain.setValueAtTime(0.1 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'print-beep') {
      // Loud high-frequency thermal printer beep (e.g. 1800Hz short beep)
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'square';
      osc.frequency.setValueAtTime(1800, now);
      
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.setValueAtTime(0.08, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.12);
      
      // Mimic motor feed tick
      setTimeout(() => {
        try {
          const ctx2 = getSharedContext();
          if (!ctx2) return;
          const now2 = ctx2.currentTime;
          const osc2 = ctx2.createOscillator();
          const gain2 = ctx2.createGain();
          osc2.type = 'sawtooth';
          osc2.frequency.setValueAtTime(150, now2);
          gain2.gain.setValueAtTime(0.04, now2);
          gain2.gain.exponentialRampToValueAtTime(0.001, now2 + 0.08);
          osc2.connect(gain2);
          gain2.connect(ctx2.destination);
          osc2.start(now2);
          osc2.stop(now2 + 0.08);
        } catch (e) {}
      }, 150);
    } else if (type === 'error') {
      // Double low buzzer
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.setValueAtTime(120, now + 0.1);
      
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'click') {
      // Tiny subtle tactile click
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.05);
    }
  } catch (err) {
    console.error("Audio error blocked or not supported:", err);
  }
}

// Global active loop parameters
let orderAlarmIntervalId: any = null;
let activeAlarmParams: { toneId: string, volume: number, customData?: string } | null = null;

export function startOrderAlarm(toneId: string, volume: number, customData?: string) {
  try {
    activeAlarmParams = { toneId, volume, customData };
    
    if (orderAlarmIntervalId) {
      // Alarm is already looping, updating parameters is sufficient
      return;
    }

    // Play once immediately
    playPresetTone(toneId, volume, customData);

    // Set interval to play every 4 seconds continuously
    orderAlarmIntervalId = setInterval(() => {
      try {
        if (activeAlarmParams) {
          playPresetTone(activeAlarmParams.toneId, activeAlarmParams.volume, activeAlarmParams.customData);
        }
      } catch (err) {
        console.warn("Failed playing intermittent alarm iteration:", err);
      }
    }, 4000);
  } catch (err) {
    console.error("Failed to start intermittent alarm loop:", err);
  }
}

export function stopOrderAlarm() {
  try {
    if (orderAlarmIntervalId) {
      clearInterval(orderAlarmIntervalId);
      orderAlarmIntervalId = null;
    }
    activeAlarmParams = null;
    stopCustomAudio(); // Ensure any custom audio is stopped too
  } catch (err) {
    console.error("Failed to stop intermittent alarm loop:", err);
  }
}
