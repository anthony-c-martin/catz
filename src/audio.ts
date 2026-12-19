let context: AudioContext;
let mix: GainNode;
let meow: AudioBuffer | undefined;
let woof: AudioBuffer | undefined;
let beat = 0, lastVoice = 0;

function tone(start: number, end: number, duration: number, volume: number, delay = 0, type: OscillatorType = 'sine', output: AudioNode = mix) {
  const t = context.currentTime + delay;
  const wave = context.createOscillator();
  const gain = context.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(start, t);
  wave.frequency.exponentialRampToValueAtTime(end, t + duration * .7);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
  wave.connect(gain).connect(output);
  wave.start(t);
  wave.stop(t + duration);
}

const melody = [72,76,79,83,81,79,76,74,69,72,76,79,81,76,72,76,
                65,69,72,76,79,76,72,69,67,71,74,79,81,79,74,71];
function lullaby() {
  if (context.state !== 'running') return;
  const pitch = 440 * 2 ** ((melody[beat] - 69) / 12);
  tone(pitch, pitch, 2.3, .043);
  if (beat % 8 === 0) tone(pitch / 4, pitch / 4, 4.8, .055);
  beat = (beat + 1) % melody.length;
}

async function sample(name: string) {
  const response = await fetch(`assets/${name}.mp3`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

function resume() {
  context.resume().catch(error => console.warn('Could not resume game audio', error));
}

export function unlock() {
  if (!context) {
    // iOS otherwise treats Web Audio as ambient sound, subject to the silent switch.
    const device: Navigator & { audioSession?: { type: string } } = navigator;
    if (device.audioSession) {
      try {
        device.audioSession.type = 'playback';
      } catch (error) {
        console.warn('Playback mode unavailable; using default audio session', error);
      }
    }
    context = new AudioContext();
    mix = context.createGain();
    mix.connect(context.destination);
    sample('meow')
      .then(buffer => { meow = buffer; })
      .catch(error => console.warn('Using synthesized meows', error));
    sample('woof')
      .then(buffer => { woof = buffer; })
      .catch(error => console.warn('Using synthesized bark', error));
    setInterval(lullaby, 540);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) context.suspend();
      else resume();
    });
  }
  if (context.state !== 'running') resume();
}

export function play(mode: number, index: number, size: number, toot: boolean) {
  if (mode === 0) {
    const drum = [110, 58, 210][index];
    tone(drum * 3, drum, .36, .34, 0, 'triangle');
    tone(drum * 5, drum * 2, .09, .13);
    if (index === 2) {
      for (const f of [2130, 3074, 4990, 5751]) tone(f, f, .14, .024, 0, 'square');
    }
  } else if (mode === 1) {
    if (size === 3) tone(970, 96, .19, .28);
    else tone(190 * size, 400 * size, .29, .15);
  } else if (mode === 3) {
    [650,460,320,220].forEach((f,i) => tone(f/2,f,.16,.13,i*.085,'triangle'));
  } else if (mode === 4) tone(150,900,.25,.16);
  else if (mode === 5) tone(1050,140,.37,.12);
  else if (mode === 6 || mode === 10) {
    tone(370,95,.12,.2,0,'triangle');
    tone(132,56,.42,.12,.36,'triangle');
    if (mode === 10) [523,659,784].forEach((f,i) => tone(f,f*1.5,.25,.09,.26+i*.07));
  } else if (mode === 7) tone(370,780,.25,.09);
  else if (mode === 8) {
    for (let i=0;i<6;i++) tone(160+i*42,80,.17,.12,i*.065,'triangle');
  } else if (mode === 9) {
    tone(520,65,.85,.1,0,'triangle');
    for (let i=0;i<10;i++) {
      const pitch = 220+Math.random()*480;
      tone(pitch,pitch*1.8,.12,.09,i*.074);
    }
  }
  else tone(490, 115, .19, .16, 0, 'triangle');

  if (toot) {
    for (let i=0;i<11;i++) tone(160-i*8,55,.095,.105,i*.037,'sawtooth');
    tone(95,44,.56,.19,0,'triangle');
    return 0;
  }
  if (performance.now() - lastVoice < 270) return 0;
  lastVoice = performance.now();
  const rate = [.8, 1.12, 1.45, .93, 1.28, 1.62][index] * (.91 + Math.random() * .18);
  voice(rate);
  return meow ? meow.duration*1000/rate : 520;
}

function playSample(buffer: AudioBuffer, rate: number, volume: number, output: AudioNode, delay = 0) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(output);
  source.start(context.currentTime + delay);
}

function voice(rate: number) {
  if (meow) {
    playSample(meow,rate,.88,mix);
  } else {
    tone(310 * rate, 580 * rate, .18, .11, 0, 'triangle');
    tone(580 * rate, 250 * rate, .42, .1, .1, 'triangle');
  }
}

export function cheer() {
  [523,659,784,1047].forEach((f,i) => tone(f, f, .9, .14, i * .105));
}

export type Surprise = 'mega' | 'choir' | 'dog' | 'rainbow' | 'flip' | 'kittens';

export function specialSound(kind: Surprise | 'snore', imitation = false) {
  if (kind === 'mega') voice(.52);
  if (kind === 'choir') [.75,.945,1.125,1.5].forEach(voice);
  if (kind === 'dog') {
    const now = context.currentTime;
    mix.gain.setTargetAtTime(0,now,.04);
    mix.gain.setTargetAtTime(1,now+1.1,.06);
    // The dog barks outside the muted music and cat mix as it peeks up.
    if (woof) playSample(woof,1,.32,context.destination,.25);
    else tone(320,85,.26,.17,.25,'triangle',context.destination);
    if (imitation) {
      if (meow) playSample(meow,.77,.74,context.destination,.69);
      else tone(280,620,.48,.12,.69,'triangle',context.destination);
    }
  }
  if (kind === 'snore') {
    tone(90,144,.56,.06,0,'triangle');
    tone(185,98,.45,.05,.56);
  }
}
