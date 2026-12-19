import { unlock, play, cheer } from './audio.ts';
import { games, surprise, kittens } from './games.ts';
import { balloons, cast, mouths, poses } from './cats.ts';
import { offerInstall } from './install.ts';
import { allowNearMisses, onPress } from './touch.ts';

interface Toy {
  node: HTMLButtonElement;
  index: number;
  photo: number;
  size: number;
  beats: number;
  inflation: number;
  popping: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

function $(selector: string) {
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error(`Missing game element: ${selector}`);
  return node;
}
const field = $('#field');
const modes = ['Kitty Beats','Kitty Pop','Kitty Rain', ...games.map(game => game.name)];
const colors = ['pink','gold','blue'];
const symbols = ['heart','star','bolt'];
let fullBodies = cast(balloons);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
let mode = 0, score = 0, frame = 0, tilt = 0, lastTime = 0;
let toys: Toy[] = [];
let remaining: number[] = [];
let surpriseAt: number;
let tootAt: number;

function sticker(shape: string, color: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','-3 -3 56 56');
  svg.setAttribute('fill',`var(--${color})`);
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML = `<use href="#${shape}"/>`;
  return svg;
}

const sky = $('#sky');
for (let i = 0; i <= 10; i++) {
  const cloud = document.createElement('div');
  cloud.className = 'cloud';
  const height = 12 + 12 * Math.cos(i * Math.PI / 5) + (i % 2 ? 8 : 0);
  cloud.style.cssText = `left:${10*i-13}%;bottom:${height-50}%;width:27%;height:50%`;
  sky.append(cloud);
}
const decorations = [
  [7,22,6,'music','pink'],[19,32,3,'star','gold'],[22,17,3,'heart','pink'],
  [76,22,5,'music','blue'],[87,28,6,'star','gold'],[94,15,3,'heart','pink'],
  [3,56,3,'star','gold'],[92,61,5,'music','pink'],[30,41,4,'music','blue'],
  [65,45,3,'heart','pink'],[15,82,4,'music','pink'],[80,84,4,'star','gold']
] as const;
for (const [x,y,size,shape,color] of decorations) {
  const icon = sticker(shape,color);
  icon.style.cssText = `left:${x}%;top:${y}%;width:${size}vmin;color:var(--${color});stroke-width:3;rotate:${x%2?18:-18}deg;animation-delay:-${x/10}s`;
  sky.append(icon);
}

function burst(x: number,y: number,count: number) {
  for (let i = 0; i < (reduced.matches ? 3 : count); i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = reduced.matches ? 30 : 55 + Math.random() * 150;
    const node = sticker(['music','star','paw','heart'][i%4],colors[i%3]);
    document.body.append(node);
    node.setAttribute('class','spark');
    node.style.cssText = `left:${x}px;top:${y}px;color:var(--${colors[i%3]})`;
    node.animate([
      {transform:'translate(-50%,-50%) scale(.3)'},
      {opacity:1,offset:.55},
      {transform:`translate(${distance*Math.cos(angle)}px,${distance*Math.sin(angle)}px) rotate(${distance}deg)`,opacity:0}
    ],{duration:700+Math.random()*300,easing:'ease-out'}).onfinish = () => node.remove();
  }
}

function progress(value: number) {
  score = value;
  $('#meter').ariaValueNow = String(score);
  $('#fill').style.setProperty('--level',String(score / 100));
  if (score === surpriseAt) surprise(field);
  if (score < 100) return;
  field.inert = true;
  cheer();
  kittens(innerWidth/2,innerHeight*.55,10);
  for (const x of [.2,.5,.8]) burst(innerWidth*x,innerHeight*.35,20);
  setTimeout(() => {
    if (!remaining.length) remaining = modes.map((_,i) => i).filter(i => i !== mode);
    const [next] = remaining.splice(Math.floor(Math.random()*remaining.length),1);
    start(next);
  },1400);
}

function nextBody(toy: Toy) {
  toy.node.querySelector('.sing')?.remove();
  do {
    toy.photo = (toy.photo + 1) % fullBodies.length;
  } while (toys.some(other => other !== toy && other.photo === toy.photo));
  toy.node.querySelector('img')!.src = `assets/cat${fullBodies[toy.photo]}.webp`;
}

function inflate(toy: Toy, amount: number) {
  const {node,photo} = toy;
  const image = node.querySelector('img')!;
  if (!image.naturalWidth) return;
  const [belly,radius,knotX,knotY] = poses[fullBodies[photo]];
  const canvas = node.querySelector('canvas')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Balloon rendering requires a 2D canvas');
  const ratio = image.naturalWidth / image.naturalHeight;
  const height = Math.round(Math.min(.88,.8/ratio) * canvas.height * (1 + .12*amount));
  const width = height * ratio;
  const top = Math.round((canvas.height-height)/2);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // Widen horizontal slices most at the belly, tapering off at the chin and paws.
  for (let y = 0; y < height; y++) {
    const distance = (y/height-belly)/radius;
    const bulge = Math.sqrt(Math.max(0,1-distance*distance));
    const span = width + (1.32*canvas.height-width)*amount*bulge;
    ctx.drawImage(image,0,y*image.naturalHeight/height,image.naturalWidth,image.naturalHeight/height,
      (canvas.width-span)/2,top+y,span,1);
  }
  const knot = node.querySelector('svg')!;
  knot.style.left = `${50+(knotX-.5)*width/canvas.height*100}%`;
  knot.style.top = `${(top+knotY*height)/canvas.height*100-2}%`;
  toy.inflation = amount;
}

function react(node: HTMLElement,index: number,size = 0) {
  const art = node.querySelector<HTMLElement>('.art');
  const popping = mode === 1 && size === 3;
  const toot = !!art && score === tootAt && !popping;
  const duration = play(mode,index,size,toot);
  if (reduced.matches) return;
  const targets = art ? [art] : node.querySelectorAll<HTMLElement>('.pull,.rider');
  for (const target of targets) {
    for (const motion of target.getAnimations()) {
      if (motion.id === 'jelly') motion.cancel();
    }
    target.animate([
      {scale:'1.21 .74'},{scale:'.86 1.18'},{scale:'1.12 .9'},
      {scale:'.94 1.06'},{scale:'1.03 .97'},{scale:'1'}
    ],{id:'jelly',duration:860,easing:'ease-out'});
  }
  if (toot) {
    const rect = node.getBoundingClientRect();
    const side = rect.left+rect.width/2 < innerWidth/2 ? 1 : -1;
    const up = rect.top < innerHeight*.24 ? 1 : -1;
    const cloud = document.createElement('span');
    cloud.className = 'puff';
    cloud.textContent = '💨';
    cloud.style.cssText = `left:${rect.left+rect.width/2}px;top:${rect.top+rect.height*.7}px`;
    document.body.append(cloud);
    cloud.animate([{scale:.25},{scale:1.3,offset:.45},{scale:1.6,opacity:0}],750).onfinish = () => cloud.remove();
    art.animate([{}, {transform:`translate(${side*21}vmin,${up*33}vmin) rotate(${side*24}deg)`,offset:.36},{}],
      {duration:820,easing:'ease-out'});
  } else if (duration && !popping) {
    const singer = targets[Math.floor(Math.random()*targets.length)];
    const image = singer.querySelector('img')!;
    if (!image.naturalWidth) return;
    const id = Number(image.src.match(/cat(\d+)\.webp/)![1]);
    const [mx,my] = mouths[id];
    const balloon = mode === 1;
    const ratio = image.naturalWidth/image.naturalHeight;
    const height = balloon ? node.offsetHeight*Math.min(.88,.8/ratio)*(1+.06*size)
      : Math.min(image.offsetHeight,image.offsetWidth/ratio);
    const x = balloon ? node.offsetWidth/2 : image.offsetLeft+image.offsetWidth/2;
    const y = balloon ? node.offsetHeight/2 : image.offsetTop+image.offsetHeight/2;
    const parent = image.parentElement!;
    parent.querySelector('.sing')?.remove();
    const mouth = document.createElement('span');
    mouth.className = 'sing';
    mouth.style.cssText = `left:${x+(mx-.5)*height*ratio}px;top:${y+(my-.5)*height}px;width:${height*.21}px`;
    parent.append(mouth);
    mouth.animate([{scale:'.7 .1'},{scale:'1 1.3',offset:.22},{scale:'1.2 .72',offset:.5},
      {scale:'.86 1.15',offset:.7},{scale:'.6 .05'}],duration).onfinish = () => mouth.remove();
  }
}

function hit(toy: Toy) {
  if (score === 100 || toy.popping) return;
  const {node,index} = toy;
  const rect = node.getBoundingClientRect();
  const popping = mode === 1 && ++toy.size === 3;
  react(node,index,toy.size);
  burst(rect.left+rect.width/2,rect.top+rect.height*(mode === 0 ? .69 : .4),popping ? 24 : 8);
  if (mode === 0) {
    const paw = node.querySelectorAll('.foreleg')[toy.beats++ % 2];
    paw.animate([
      {transform:getComputedStyle(paw).transform},
      {transform:'none',offset:.14},
      {transform:'none',offset:.29,easing:'ease-out'},
      {}
    ],{duration:reduced.matches ? 120 : 320});
  } else if (mode === 1) {
    if (popping) {
      toy.popping = true;
      node.animate([{opacity:1},{opacity:0,scale:1.65}],{duration:220}).onfinish = () => {
        toy.size = 0;
        toy.inflation = 0;
        toy.popping = false;
        nextBody(toy);
      };
    }
  } else {
    toy.vy = -1.2;
    if (!reduced.matches) {
      node.animate([{scale:'1.12 .85'},{scale:'.91 1.13',rotate:`${index%2?12:-12}deg`},{scale:'1'}],{duration:380});
    }
  }
  progress(score + 10);
}

function drum(index: number) {
  return `<svg class="instrument" viewBox="0 0 200 118">
    <use href="#kit"/><use href="#${symbols[index]}" fill="var(--white)" x="75" y="51" stroke-width="3.5"/>
    </svg>
    <img class="foreleg left" alt="" src="assets/left${index}.webp">
    <img class="foreleg right" alt="" src="assets/right${index}.webp">`;
}

function start(next: number) {
  cancelAnimationFrame(frame);
  mode = next;
  progress(0);
  surpriseAt = (3 + Math.floor(Math.random()*5))*10;
  tootAt = (1+Math.floor(Math.random()*8))*10;
  if (tootAt === surpriseAt) tootAt = 10;
  field.inert = false;
  $('main').ariaLabel = modes[mode];
  sky.dataset.scene = ['disco','dots','waves','stripes','dots','disco','stripes','waves','dots','waves','disco'][mode];
  sky.style.setProperty('--sky-color',`var(--${['gold','pink','blue','gold','blue','pink','pink','blue','gold','blue','blue'][mode]})`);
  for (const icon of sky.querySelectorAll('svg')) {
    const shapes = ['paw','star','music','heart','bolt'];
    icon.querySelector('use')!.setAttribute('href',`#${shapes[Math.floor(Math.random()*shapes.length)]}`);
  }
  field.replaceChildren();
  if (mode >= 3) {
    field.className = 'playground';
    games[mode-3].setup(field, (x,y,index,target) => {
      if (score === 100) return;
      react(target,index);
      burst(x,y,9);
      progress(score+10);
    });
    wrapArtwork();
    return;
  }
  field.className = ['band','','shower'][mode];
  fullBodies = cast(balloons);
  toys = Array.from({length:[3,4,6][mode]},(_,index) => {
    const node = document.createElement('button');
    node.className = `toy ${['kit','bubble','drop'][mode]}`;
    node.ariaLabel = mode === 0 ? ['Tom cat','Bass drum cat','Cymbal cat'][index] : `Cat ${index+1}`;
    node.style.cssText = `--angle:${(index-1)*7}deg;--delay:-${index*.6}s;--paint:var(--${colors[index%3]});--trim:var(--${colors[(index+1)%3]})`;
    node.innerHTML = `<img class="face" alt="" src="assets/cat${mode === 0 ? index : fullBodies[index]}.webp">`;
    field.append(node);
    const toy: Toy = {node,index,photo:index,size:0,beats:0,inflation:0,popping:false,
      x:(index+.5)/6,y:.4-index*.19,vx:Math.random()*.24-.12,vy:.25};
    if (mode === 0) {
      node.insertAdjacentHTML('beforeend',drum(index));
    }
    if (mode === 1) {
      node.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 30 72"><path fill="none" d="M15 9C-11 35 40 37 10 69"/><path d="M15 0L7 11H23Z"/></svg>
        <canvas class="face" width="800" height="400"></canvas>`);
      node.querySelector('img')!.onload = () => inflate(toy,toy.size/2);
    }
    onPress(node, () => hit(toy));
    return toy;
  });
  wrapArtwork();
  if (mode !== 0) frame = requestAnimationFrame(move);
}

// Keep each button's hit box steady even when the cat squashes or flies away.
function wrapArtwork() {
  for (const node of field.querySelectorAll('.kit,.bubble,.drop,.elastic,.parcel,.eater,.sleeper,.rainbow-cat')) {
    const art = document.createElement('span');
    art.className = 'art';
    art.append(...node.childNodes);
    node.append(art);
  }
}

function move(time: number) {
  const dt = Math.min(.04,(time-lastTime)/1000) * (reduced.matches ? .55 : 1);
  lastTime = time;
  const w = field.clientWidth, h = field.clientHeight, size = toys[0].node.offsetWidth;
  for (const toy of toys) {
    const {node,index} = toy;
    if (mode === 1) {
      const target = Math.min(1,toy.size/2);
      if (toy.inflation < target) {
        inflate(toy,reduced.matches ? target : Math.min(target,toy.inflation + dt*2.6));
      }
      const col = portrait.matches ? index%2 : index;
      const row = portrait.matches ? Math.floor(index/2) : index%2;
      const t = reduced.matches ? 0 : time/1000+index*2;
      toy.x = (col+.5)/(portrait.matches ? 2 : 4) + .025*Math.sin(t) + tilt*.07;
      const travel = Math.min(.075, Math.max(0, .25-size/(2*h)));
      toy.y = .25 + row*.5 + travel*Math.cos(t);
    } else {
      toy.vy += dt*1.85;
      toy.y += toy.vy*dt;
      const floor = 1-size/(2*h);
      if (toy.y > floor) {
        toy.y = floor;
        toy.vy = -1.15-Math.random()*.58;
        if (Math.random()<.18) {
          toy.y = -.3;
          toy.vy = .3;
          nextBody(toy);
        }
      }
      toy.vx = Math.max(-.4,Math.min(.4,toy.vx + tilt*dt));
      toy.x += toy.vx*dt;
      const edge = size/(2*w);
      if (toy.x < edge || toy.x > 1-edge) {
        toy.vx *= -1;
        toy.x = Math.max(edge,Math.min(1-edge,toy.x));
      }
    }
    const margin = mode === 1 ? size*(.27*toy.inflation-.1) : 0;
    const x = Math.max(margin,Math.min(w-size-margin,toy.x*w-size/2));
    node.style.translate = `${x}px ${toy.y*h-size/2}px`;
  }
  frame = requestAnimationFrame(move);
}

allowNearMisses(field);
field.addEventListener('touchstart',unlock,{capture:true,passive:true});
field.addEventListener('pointerdown',unlock,true);
// Safari can defer audio until a completed touch. Retry without replaying the hit.
field.addEventListener('touchend',unlock,true);
field.addEventListener('pointerup',unlock,true);
field.addEventListener('click',unlock,true);
field.addEventListener('keydown',unlock,true);

const tiltButton = $('#tilt');
let neutral: number | undefined, lastTiltHit = 0, armed = true;
function orient(event: DeviceOrientationEvent) {
  if (event.gamma == null || event.beta == null) return;
  const angle = screen.orientation?.angle ?? window.orientation ?? 0;
  const value = angle%180 === 0 ? event.gamma : event.beta;
  neutral ??= value;
  tilt = Math.max(-1,Math.min(1,(value-neutral)/25)) * (angle === 270 || angle === -90 ? -1 : 1);
  if (Math.abs(tilt) < .3) armed = true;
  if (mode === 0 && armed && Math.abs(tilt) > .55 && performance.now()-lastTiltHit > 300) {
    hit(toys[tilt > 0 ? 2 : 0]);
    armed = false;
    lastTiltHit = performance.now();
  }
}
addEventListener('orientationchange', () => { neutral = undefined; });
function message(text: string) {
  $('output').textContent = text;
  setTimeout(() => $('output').textContent = '',2400);
}
tiltButton.hidden = !(isSecureContext && 'DeviceOrientationEvent' in window && navigator.maxTouchPoints);
tiltButton.onclick = async () => {
  unlock();
  if (tiltButton.ariaPressed === 'true') {
    removeEventListener('deviceorientation',orient);
    tilt = 0;
    tiltButton.ariaPressed = 'false';
    return;
  }
  try {
    const sensor: typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> } = DeviceOrientationEvent;
    if (sensor.requestPermission && await sensor.requestPermission() !== 'granted') {
      message('Tilt is off. Keep tapping!');
      return;
    }
    neutral = undefined;
    addEventListener('deviceorientation',orient);
    tiltButton.ariaPressed = 'true';
    message('Tilt left and right!');
  } catch (error) {
    console.warn('Tilt unavailable',error);
    message('Tilt unavailable. Keep tapping!');
  }
};
start(0);
if (import.meta.env.PROD) offerInstall();
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(error => {
  console.error('Offline setup failed', error);
  message('Offline play unavailable');
});
