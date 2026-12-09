import { CreatureMotionAudio } from './creature-motion-audio.js';

const WATER_STATION_STRIDE = 9;
const ACTOR_STRIDE = 32;
const MAX_DISTANCE = 55;
// Snapshot mood order: neutral, joy, anger, sadness.
const CALL_VOICES = [
  { pace: 1.55, pitch: 1, decibels: 0 },
  { pace: 1.22, pitch: 1.2, decibels: 2 },
  { pace: 1.38, pitch: 0.84, decibels: 4 },
  { pace: 1.95, pitch: 0.74, decibels: -5 },
];
const nearbySounds = {
  mist: { range: 230, cooldown: 0.18 },
};
const bubbleNotes = [
  { delay: 0, duration: 0.17, tone: [355, 210], level: 0.105, attack: 0.032 },
  { delay: 0.34, duration: 0.21, tone: [280, 155], level: 0.082, attack: 0.04 },
  { delay: 0.77, duration: 0.16, tone: [395, 235], level: 0.067, attack: 0.028 },
];
const evaporationNotes = [
  { delay: 0, duration: 0.24, noise: [4900, 3300], level: 0.18, attack: 0.018, sustain: 0.08 },
  {
    delay: 0.29,
    duration: 0.33,
    noise: [5700, 2800],
    level: 0.14,
    attack: 0.018,
    sustain: 0.11,
  },
];
const sounds = {
  bubble: {
    duration: 0.95,
    notes: [
      { delay: 0, duration: 0.095, tone: [465, 730], level: 0.21, attack: 0.018, sustain: 0.04 },
      { delay: 0.14, duration: 0.13, tone: [540, 920], level: 0.19, attack: 0.02, sustain: 0.055 },
      { delay: 0.5, duration: 0.45, tone: [810, 390], level: 0.22, attack: 0.045, sustain: 0.26 },
    ],
  },
  splash: { duration: 0.22, tone: [150, 62], noise: [1000, 210], level: 0.11 },
  surface: { duration: 0.22, tone: [250, 460], noise: [1800, 750], level: 0.11 },
  bamboo: {
    duration: 0.105,
    tone: [625, 575],
    overtone: [1730, 1590],
    level: 0.091,
    attack: 0.002,
  },
  flow: { duration: 1.3, noise: [1350, 980], level: 0.16, attack: 0.23, sustain: 0.88 },
  boil: { duration: 0.93, notes: bubbleNotes },
  evaporate: { duration: 0.62, notes: evaporationNotes },
  warm: {
    duration: 2.27,
    notes: [
      { delay: 0, duration: 1.65, tone: [180, 395], level: 0.25, attack: 0.4, sustain: 1.1 },
      { delay: 0.18, duration: 1.47, tone: [390, 790], level: 0.095, attack: 0.39, sustain: 0.95 },
      ...evaporationNotes.map((note) => ({ ...note, delay: note.delay + 1.65 })),
    ],
  },
  jelly: { duration: 0.29, tone: [490, 245], level: 0.145, attack: 0.035, sustain: 0.09 },
  mist: { duration: 2.1, noise: [2450, 1050], level: 0.48, attack: 0.28, sustain: 1.12 },
  inflate: {
    duration: 0.5,
    tone: [112, 190],
    noise: [420, 880],
    level: 0.18,
    attack: 0.14,
    sustain: 0.28,
  },
};

export class CreatureSound {
  context = null;
  output = null;
  noise = null;
  enabled = false;
  volume = 0.45;
  previous = null;
  nextSoundTime = 0;
  nextCallTime = 0;
  nearbyTimes = {};
  motion = new CreatureMotionAudio();
  motionVoices = [];

  async enable() {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.output = context.createGain();
      this.output.gain.value = 0;
      this.output.connect(context.destination);
      this.noise = context.createBuffer(1, Math.ceil(context.sampleRate * 3.2), context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    await this.context.resume();
    this.enabled = this.context.state === 'running';
    this.setVolume(this.volume);
    return this.enabled;
  }

  mute() {
    this.enabled = false;
    this.reset();
    this.setVolume(this.volume);
  }

  reset() {
    this.previous = null;
    this.motion.reset();
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.output) {
      const now = this.context.currentTime;
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setTargetAtTime(this.enabled ? volume : 0, now, 0.015);
    }
  }

  update(snapshot, camera, active) {
    if (!this.enabled || !active || this.context.state !== 'running' || this.volume === 0) {
      this.reset();
      return;
    }

    const actors = snapshot[0];
    const [time] = snapshot[7];
    const passes = snapshot[7][13];
    const stations = snapshot[11];
    const previous = this.previous;
    // Snapshot buffers are recycled by the Worker client.
    this.previous = { time, passes, stations: stations.slice() };
    if (
      !previous ||
      time <= previous.time ||
      passes < previous.passes ||
      stations.length !== previous.stations.length ||
      this.context.currentTime < this.nextSoundTime
    )
      return;

    let sound;
    let callVoice = CALL_VOICES[0];
    let distance = MAX_DISTANCE;
    for (let i = 0; i < stations.length; i += WATER_STATION_STRIDE) {
      const entered = stations[i + 7] > previous.stations[i + 7];
      const exited = stations[i + 8] > previous.stations[i + 8];
      if (!entered && !exited) continue;
      const candidate = Math.hypot(
        camera.x - stations[i + 1],
        camera.y,
        camera.z - stations[i + 2],
      );
      if (candidate >= distance) continue;
      distance = candidate;
      sound = entered ? 'splash' : 'surface';
    }
    if (passes > previous.passes && this.context.currentTime >= this.nextCallTime) {
      for (let i = 0; i < actors.length; i += ACTOR_STRIDE) {
        if (actors[i + 22] === 0 || actors[i + 17] !== 0) continue;
        const candidate = Math.hypot(
          camera.x - actors[i + 1],
          camera.y - actors[i + 2],
          camera.z - actors[i + 3],
        );
        if (candidate >= distance) continue;
        distance = candidate;
        sound = 'bubble';
        callVoice = CALL_VOICES[actors[i + 11]] ?? CALL_VOICES[0];
      }
    }
    if (sound) {
      this.nextSoundTime = this.context.currentTime + 0.13;
      const attenuation = 1 - distance / MAX_DISTANCE;
      if (sound === 'bubble') {
        const { pace, pitch, decibels } = callVoice;
        this.nextCallTime = this.context.currentTime + sounds.bubble.duration * pace;
        this.play(sound, attenuation * 10 ** (decibels / 20), pitch, 0, pace);
      } else {
        this.play(sound, attenuation ** 2);
      }
    }
  }

  playNearby(sound, position, camera) {
    if (!this.enabled || this.volume === 0 || this.context.state !== 'running') return;
    const profile = nearbySounds[sound];
    const now = this.context.currentTime;
    if (now < (this.nearbyTimes[sound] ?? 0)) return;
    const distance = Math.hypot(
      position.x - camera.x,
      position.y - camera.y,
      position.z - camera.z,
    );
    if (distance >= profile.range) return;
    this.nearbyTimes[sound] = now + profile.cooldown;
    const attenuation = (1 - distance / profile.range) ** 2;
    this.play(sound, sound === 'mist' ? 0.62 + 0.38 * attenuation : attenuation);
  }

  updateMotion(actors, time, camera, active) {
    if (!active || !this.enabled || this.volume === 0 || this.context.state !== 'running') {
      this.motion.reset();
      return;
    }
    this.motion.update(actors, time, camera, this.playMotion);
  }

  playMotion = (sound, strength, rate, id) => {
    const now = this.context.currentTime;
    this.motionVoices = this.motionVoices.filter((voice) => voice.end > now);
    const allowOverlap = sound === 'boil' || sound === 'warm' || sound === 'evaporate' ? 0 : 0.38;
    if (
      this.motionVoices.length >= 8 ||
      this.motionVoices.some(
        (voice) =>
          voice.id === id &&
          ((voice.sound === sound && voice.end > now + allowOverlap) ||
            (voice.sound === 'warm' && sound === 'evaporate')),
      )
    )
      return false;
    this.motionVoices.push({ id, sound, end: now + sounds[sound].duration });
    this.play(sound, strength * 0.85, 0.45 + 0.55 * rate, id);
    return true;
  };

  previewInflation() {
    if (this.enabled && this.volume > 0 && this.context.state === 'running')
      this.playMotion('inflate', 1, 1, 0);
  }

  play(sound, strength, pitch = 1, id = 0, pace = 1) {
    const profile = sounds[sound];
    const now = this.context.currentTime;
    if (profile.notes) {
      for (const note of profile.notes)
        this.playProfile(note, strength, pitch, id, now + note.delay * pace, pace);
    } else {
      this.playProfile(profile, strength, pitch, id, now, pace);
    }
  }

  playProfile(profile, strength, pitch, id, now, pace) {
    const { context, output } = this;
    const end = now + profile.duration * pace;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(
      profile.level * strength,
      now + (profile.attack ?? 0.008) * pace,
    );
    if (profile.sustain)
      envelope.gain.linearRampToValueAtTime(
        profile.level * strength * 0.8,
        now + profile.sustain * pace,
      );
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(output);

    for (const frequencies of [profile.tone, profile.overtone]) {
      if (!frequencies) continue;
      const tone = context.createOscillator();
      tone.frequency.setValueAtTime(frequencies[0] * pitch, now);
      tone.frequency.exponentialRampToValueAtTime(frequencies[1] * pitch, end);
      tone.connect(envelope);
      tone.start(now);
      tone.stop(end);
    }
    if (!profile.noise) return;
    const spray = context.createBufferSource();
    const filter = context.createBiquadFilter();
    spray.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(profile.noise[0] * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(profile.noise[1] * pitch, end);
    spray.connect(filter).connect(envelope);
    spray.start(now, ((id * 0.618) % 1) * 0.8);
    spray.stop(end);
  }
}
