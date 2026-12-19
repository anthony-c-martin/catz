import { specialSound, type Surprise } from './audio.ts';
import { bodies, cast, portraits } from './cats.ts';
import { onPress } from './touch.ts';

type Point = { x: number; y: number };
type Reward = (x: number, y: number, index: number, target: HTMLElement) => void;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const cat = (id: number) => `<img class="face" src="assets/cat${id}.webp" alt="">`;
const center = (node: Element) => {
  const r = node.getBoundingClientRect();
  return {x:r.left+r.width/2, y:r.top+r.height/2};
};

function button(parent: HTMLElement, name: string, label: string, html: string) {
  const node = document.createElement('button');
  node.className = `toy ${name}`;
  node.ariaLabel = label;
  node.innerHTML = html;
  parent.append(node);
  return node;
}

// Capture the touch so a drag that ends outside the cat still works.
function gesture(node: HTMLButtonElement, move: (point: Point, start: Point) => void, release: (success: boolean) => void) {
  let start: PointerEvent | null = null;
  function finish(success: boolean) {
    if (!start) return;
    start = null;
    window.removeEventListener('blur',cancel);
    document.removeEventListener('visibilitychange',cancel);
    window.removeEventListener('touchend',endTouch);
    window.removeEventListener('touchcancel',cancel);
    release(success);
  }
  function cancel() { finish(false); }
  function endTouch(event: TouchEvent) {
    if (!event.touches.length && start?.pointerType === 'touch') finish(true);
  }
  node.onpointerdown = event => {
    if (event.button !== 0) return;
    // A system gesture can swallow both pointerup and lostpointercapture on iOS.
    cancel();
    node.setPointerCapture(event.pointerId);
    start = event;
    window.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',cancel);
    window.addEventListener('touchend',endTouch);
    window.addEventListener('touchcancel',cancel);
    move(event,start);
  };
  node.onpointermove = event => {
    if (start?.pointerId === event.pointerId) move(event,start);
  };
  node.onpointerup = node.onpointercancel = node.onlostpointercapture = event => {
    if (start?.pointerId !== event.pointerId) return;
    finish(event.type === 'pointerup');
  };
  node.onclick = event => {
    if (event.detail === 0) {
      const point = center(node);
      move(point,point);
      release(true);
    }
  };
}

function stretch(field: HTMLElement, reward: Reward) {
  field.classList.add('trio');
  cast(bodies,3).forEach((id,i) => {
    const node = button(field,'elastic',`Stretch cat ${i+1}`,cat(id));
    const image = node.querySelector('img')!;
    let length = 0;
    gesture(node,(point,start) => {
      const x = point.x-start.x, y = point.y-start.y;
      length = Math.hypot(x,y);
      const angle = Math.atan2(y,x);
      const scale = Math.min(3.6,1+length/node.offsetWidth);
      image.style.transform = `translate(${x/2}px,${y/2}px) rotate(${angle}rad) scale(${scale},${1/Math.sqrt(scale)}) rotate(${-angle}rad)`;
    },success => {
      const from = length < 8 ? 'scale(.7,1.65)' : image.style.transform;
      image.style.transform = '';
      if (!success) return;
      if (!reduced.matches) image.animate([
        {transform:from},{transform:'scale(1.27,.68)'},{transform:'scale(.88,1.18)'},{transform:'none'}
      ],{duration:520,easing:'ease-out'});
      const {x,y} = center(node);
      reward(x,y,i,node);
    });
  });
}

function kitty(id: number) {
  return `<span class="portrait cat${id}">${cat(id)}<i></i><i></i></span>`;
}

function peek(field: HTMLElement,reward: Reward) {
  field.classList.add('trio');
  cast(portraits,3).forEach((id,i) => {
    const node = button(field,'parcel',`Open box ${i+1}`,`${kitty(id)}
      <svg viewBox="0 0 160 90" stroke-width="4">
        <path fill="var(--gold)" d="M16 12H144V83H16Z"/>
        <path fill="var(--cream)" d="M68 12H92V42L80 35 68 42Z"/>
        <path fill="var(--shade)" d="M16 12H144L156 27H4Z"/>
        <use href="#paw" transform="translate(60 35) scale(.8)"/>
      </svg>`);
    onPress(node, () => {
      const {x,y} = center(node);
      node.querySelector('.portrait')!.animate([
        {translate:'0 55%',scale:.3,opacity:0},
        {translate:'0 -10%',scale:1.1,opacity:1,offset:.19},
        {translate:'0 0',scale:1,opacity:1,offset:.7},
        {translate:'0 55%',scale:.3,opacity:0}
      ],{duration:1250});
      if (Math.random()<.15) kittens(x,y,20);
      reward(x,y,i,node);
    });
  });
}

function magnet(field: HTMLElement,reward: Reward) {
  const pad = button(field,'magnet','Hold to gather cats and release to scatter',
    cast(bodies,8).map(id => `<span class="pull">${cat(id)}</span>`).join('')+'<span class="magnet-icon">🧲</span>');
  const cats = [...pad.querySelectorAll<HTMLElement>('.pull')];
  const home = [[17,18],[50,15],[83,18],[16,50],[84,50],[17,82],[50,85],[83,82]];
  function scatter() {
    const offset = Math.floor(Math.random()*cats.length);
    cats.forEach((image,i) => {
      const [x,y] = home[(i+offset)%cats.length];
      image.style.left = `${x}%`;
      image.style.top = `${y}%`;
      image.style.rotate = `${Math.random()*50-25}deg`;
    });
  }
  scatter();
  let point: Point, releaseTimer: ReturnType<typeof setTimeout>;
  gesture(pad,p => {
    clearTimeout(releaseTimer);
    point = p;
    const rect = pad.getBoundingClientRect();
    cats.forEach((image,i) => {
      image.style.left = `${p.x-rect.left+Math.sin(i*2.4)*image.offsetWidth*.35}px`;
      image.style.top = `${p.y-rect.top+Math.cos(i*2.4)*image.offsetWidth*.35}px`;
    });
  },success => {
    releaseTimer = setTimeout(scatter,success ? 180 : 0);
    if (success) reward(point.x,point.y,3,pad);
  });
}

function hungry(field: HTMLElement,reward: Reward) {
  const [id] = cast(portraits,1);
  const eater = button(field,`eater cat${id}`,'Feed kitty',`${cat(id)}<i></i>`);
  const jaw = eater.querySelector('i')!;
  const snacks = document.createElement('div');
  snacks.className = 'snacks';
  field.append(snacks);
  let bites = 0;
  const foods = ['🐟','🍕','🍌'].map((food,i) => {
    const node = button(snacks,'snack',['Fish','Pizza','Banana'][i],`<span>${food}</span>`);
    const icon = node.querySelector('span')!;
    gesture(node,(point,start) => {
      icon.style.translate = `${point.x-start.x}px ${point.y-start.y}px`;
    },success => {
      const from = center(icon);
      icon.style.translate = '';
      if (!success) return;
      const home = center(icon);
      const mouth = center(jaw);
      const bite = document.createElement('span');
      bite.textContent = food;
      bite.style.position = 'absolute';
      node.append(bite);
      bite.animate([
        {translate:`${from.x-home.x}px ${from.y-home.y}px`},
        {translate:`${mouth.x-home.x}px ${mouth.y-home.y}px`,scale:.25,opacity:1,offset:.65},
        {translate:`${mouth.x-home.x}px ${mouth.y-home.y}px`,scale:0,opacity:0}
      ],{duration:360}).onfinish = () => bite.remove();
      eater.style.scale = String(1 + (++bites%5)*.105);
      jaw.animate([{scale:1},{scale:2.4},{scale:.25},{scale:1}],450);
      reward(mouth.x,mouth.y,i,eater);
    });
    return node;
  });
  onPress(eater, () => foods[bites%3].click());
}

function rainbow(field: HTMLElement,reward: Reward) {
  field.classList.add('reef');
  let next = 0;
  const cats = cast(portraits,3).map((id,i) => {
    const node = button(field,`rainbow-cat cat${id}`,`Feed rainbow cat ${i+1}`,
      `${cat(id)}<span class="stripes" style="mask-image:url(assets/cat${id}.webp)"></span>`);
    onPress(node,() => feed(i));
    return node;
  });
  const fish = button(field,'big-fish','Feed the giant fish to a cat',`
    <svg viewBox="0 0 310 138" stroke-width="5" aria-hidden="true">
      <path fill="var(--pink)" d="M85 36Q130 -18 183 21L168 49M96 103Q133 151 179 116L160 94"/>
      <path fill="var(--gold)" d="M211 70Q270 8 303 12L282 69 303 126Q261 122 211 70Z"/>
      <path fill="var(--blue)" d="M8 69C45 -6 172 -8 242 69 172 146 45 144 8 69Z"/>
      <path fill="var(--cream)" d="M8 69Q32 26 91 16Q124 65 91 122Q32 112 8 69Z"/>
      <circle fill="var(--white)" cx="62" cy="55" r="23"/>
      <circle fill="var(--ink)" cx="56" cy="49" r="9"/>
      <path fill="none" d="M16 82Q40 99 52 83M174 41q24 13 0 26q24 13 0 26M202 56q24 13 0 26"/>
      <path fill="var(--pink)" d="M117 68Q174 32 152 91Q136 91 117 68Z"/>
    </svg>`);
  const sprite = fish.querySelector('svg')!;
  let travel: Animation | undefined;
  let target = 0;
  function feed(i: number) {
    const node = cats[i];
    const art = node.querySelector('.art')!;
    const bounds = art.getBoundingClientRect();
    const style = getComputedStyle(node);
    const x = bounds.left+bounds.width*parseFloat(style.getPropertyValue('--eye-x'))/100;
    const y = bounds.top+bounds.height*parseFloat(style.getPropertyValue('--mouth'))/100;
    const from = center(sprite);
    const home = center(fish);
    travel?.cancel();
    sprite.style.translate = '';
    if (!reduced.matches) {
      travel = sprite.animate([
        {translate:`${from.x-home.x}px ${from.y-home.y}px`},
        {translate:`${x-home.x}px ${y-home.y}px`,scale:.06,offset:.6},
        {translate:'0 0',scale:0,offset:.61},
        {translate:'0 0',scale:1}
      ],{duration:560,easing:'ease-out'});
      node.querySelector('.stripes')!.animate([{opacity:0},{opacity:1}],720);
    }
    next = (i+1)%cats.length;
    reward(x,y,i,node);
  }
  gesture(fish,(point,start) => {
    travel?.cancel();
    const dx = point.x-start.x, dy = point.y-start.y;
    sprite.style.translate = `${dx}px ${dy}px`;
    target = next;
    if (Math.hypot(dx,dy)<24) return;
    let nearest = Infinity;
    cats.forEach((node,i) => {
      const {x,y} = center(node);
      const distance = Math.hypot(point.x-x,point.y-y);
      if (distance < nearest) {
        nearest = distance;
        target = i;
      }
    });
  },success => {
    if (success) feed(target);
    else sprite.style.translate = '';
  });
}

function sleep(field: HTMLElement,reward: Reward) {
  field.classList.add('trio');
  specialSound('snore');
  cast(portraits,3).forEach((id,i) => {
    const node = button(field,'sleeper',`Wake kitten ${i+1}`,kitty(id)+'<span class="dream">💤</span>');
    let timer: ReturnType<typeof setTimeout>;
    onPress(node, () => {
      clearTimeout(timer);
      node.classList.add('awake');
      const {x,y} = center(node);
      reward(x,y,i,node);
      timer = setTimeout(() => {
        node.classList.remove('awake');
        if (node.isConnected && !field.inert && !field.querySelector('.awake')) specialSound('snore');
      },1400);
    });
  });
}

function spinGame(field: HTMLElement,reward: Reward,flush: boolean) {
  const pad = button(field,flush ? 'flush' : 'washer',flush ? 'Flush the cats' : 'Hold to spin, release to fling',`
    <span class="machine">
      <span class="controls">${flush ? '<b></b>' : '🫧'}</span>
      <span class="water"></span>
      <span class="wheel">${cast(bodies,5).map((id,i) =>
        `<span class="spoke" style="rotate:${i*72}deg"><span class="rider">${cat(id)}</span></span>`).join('')}</span>
    </span>`);
  const wheel = pad.querySelector<HTMLElement>('.wheel')!;
  const water = pad.querySelector<HTMLElement>('.water')!;
  const cats = [...wheel.querySelectorAll('.rider')];
  function stop() {
    for (const part of [wheel,water,...cats]) {
      for (const motion of part.getAnimations()) motion.cancel();
    }
  }
  function launch() {
    const {x,y} = center(pad);
    reward(x,y,flush ? 1 : 2,pad);
    if (reduced.matches) return;
    const angle = getComputedStyle(wheel).rotate;
    for (const motion of wheel.getAnimations()) motion.cancel();
    for (const motion of water.getAnimations()) motion.cancel();
    if (!flush) wheel.animate([{rotate:angle},{rotate:'720deg'}],{duration:750,easing:'ease-out'});
    water.animate([{rotate:'0deg'},{rotate:'540deg'}],1100);
    for (const image of cats) {
      image.animate([
        {translate:'0 0',rotate:'0deg'},
        {translate:`0 -${45+Math.random()*65}%`,rotate:'220deg',offset:.38},
        {translate:'0 0',rotate:'360deg'}
      ],{duration:720,easing:'ease-out',delay:flush ? 560 : 0});
    }
  }
  if (flush) {
    onPress(pad,() => {
      stop();
      launch();
      if (reduced.matches) return;
      wheel.animate([
        {rotate:'0deg',scale:1},{rotate:'490deg',scale:.04,offset:.53},
        {rotate:'695deg',scale:1.2,offset:.8},{rotate:'720deg',scale:1}
      ],1050);
    });
  } else {
    gesture(pad,(point,start) => {
      if (point !== start) return;
      stop();
      if (reduced.matches) return;
      wheel.animate([{rotate:'0deg'},{rotate:'720deg'}],{duration:1800,easing:'ease-in'});
      wheel.animate([{rotate:'0deg'},{rotate:'360deg'}],{delay:1800,duration:540,iterations:Infinity});
      water.animate([{rotate:'0deg'},{rotate:'-360deg'}],{duration:1200,iterations:Infinity});
    },success => {
      if (success) launch();
      else stop();
    });
  }
}

export const games = [
  {name:'Stretchy Cats',setup:stretch},
  {name:'Peek-a-Meow',setup:peek},
  {name:'Cat Magnet',setup:magnet},
  {name:'Hungry Kitties',setup:hungry},
  {name:'Sleepy Kitties',setup:sleep},
  {name:'Cat Washing Machine',setup:(field: HTMLElement,reward: Reward) => spinGame(field,reward,false)},
  {name:'Cat Flush',setup:(field: HTMLElement,reward: Reward) => spinGame(field,reward,true)},
  {name:'Rainbow Cats',setup:rainbow}
];

function cameo(id: string,x: number,y: number,width: number,frames: Keyframe[],duration: number) {
  const image = new Image();
  image.src = `assets/${id}.webp`;
  image.className = 'cameo face';
  image.alt = '';
  image.style.cssText = `left:${x}px;top:${y}px;--size:${width}vmin`;
  document.body.append(image);
  image.animate(reduced.matches ? [{opacity:1},{opacity:0}] : frames,
    {duration,easing:'ease-out'}).onfinish = () => image.remove();
}

export function kittens(x: number,y: number,count: number) {
  for (let i=0;i<(reduced.matches ? 3 : count);i++) {
    const angle = 2*Math.PI*i/count;
    cameo(`cat${bodies[i%bodies.length]}`,x,y,12,[
      {transform:'scale(.3)'},
      {transform:`translate(${Math.sin(angle)*52}vw,${Math.cos(angle)*55}vh) rotate(${i%2?270:-270}deg)`,opacity:0}
    ],1100);
  }
}

let visits = 0;
function casper() {
  const trick = visits++ % 5;
  specialSound('dog',trick === 2);
  const guest = document.createElement('div');
  guest.className = 'casper';
  guest.innerHTML = `<img class="face" src="assets/dog.webp" alt="Casper">`;
  if (trick === 1 || trick === 2) guest.insertAdjacentHTML('beforeend','<i></i><i></i>');
  if (trick === 4) guest.insertAdjacentHTML('beforeend','<span>📦</span>');
  document.body.append(guest);
  const chase = trick === 3 && !reduced.matches;
  if (chase) {
    for (const [i,id] of cast(bodies,3).entries()) {
      cameo(`cat${id}`,-innerWidth*(.55+i*.32),innerHeight*.69,24,[
        {transform:'translateX(0)'},{transform:'translateX(280vw)'}
      ],2100);
    }
  }
  const frames = chase ? [
    {transform:'translate(-85vw,-60%)'},{transform:'translate(85vw,-60%)'}
  ] : [
    {transform:'translateY(100%)'},{transform:'rotate(10deg)',offset:.22},
    {transform:'rotate(-8deg)',offset:.78},{transform:'translateY(100%)'}
  ];
  guest.animate(reduced.matches ? [{opacity:1},{opacity:0}] : frames,
    {duration:chase ? 1450 : 1950,easing:chase ? 'linear' : 'ease-out'}).onfinish = () => {
    guest.remove();
    if (trick === 4) kittens(innerWidth/2,innerHeight*.82,3);
  };
}

let deck: Surprise[] = [];
let dogNext = false;
export function surprise(field: HTMLElement) {
  if (!deck.length) deck = ['mega','kittens','rainbow','flip','choir'];
  const kind = dogNext || (!visits && Math.random()>.5) ? 'dog' : deck.splice(Math.floor(Math.random()*deck.length),1)[0];
  dogNext = kind !== 'dog';
  const x = innerWidth/2, y = innerHeight/2;
  if (kind === 'dog') casper();
  else specialSound(kind);
  if (kind === 'kittens') kittens(x,y,30);
  if (kind === 'mega') cameo(`cat${cast(portraits,1)[0]}`,x,y,56,[
    {scale:.1},{scale:1.1,offset:.27},{scale:1,offset:.65},{scale:0}
  ],1200);
  if (reduced.matches) return;
  for (const node of field.querySelectorAll('.face:not(.bubble img)')) {
    if (kind === 'rainbow') node.animate([
      {filter:'none'}, {filter:'drop-shadow(5px 5px var(--pink)) drop-shadow(6px 6px var(--gold)) drop-shadow(7px 7px var(--blue)) hue-rotate(360deg)'},
      {filter:'none'}
    ],1400);
    if (kind === 'flip') node.animate([{rotate:'0deg'},{rotate:'180deg',offset:.25},{rotate:'180deg',offset:.75},{rotate:'360deg'}],1350);
    if (kind === 'choir') node.animate([{scale:1},{scale:1.15},{scale:1}],{duration:310,iterations:3});
    if (kind === 'dog') node.animate([{}, {rotate:`${center(node).x<x?18:-18}deg`,offset:.2},{offset:.8,scale:1.06},{}],1300);
  }
}
