import { specialSound, type Surprise } from './audio.ts';
import { bodies, cast, portraits } from './cats.ts';

type Point = { x: number; y: number };
type Reward = (x: number, y: number, index: number) => void;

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
  node.onpointerdown = event => {
    if (start || event.button !== 0) return;
    node.setPointerCapture(event.pointerId);
    start = event;
    move(event,start);
  };
  node.onpointermove = event => {
    if (start?.pointerId === event.pointerId) move(event,start);
  };
  node.onpointerup = node.onlostpointercapture = event => {
    if (start?.pointerId !== event.pointerId) return;
    start = null;
    release(event.type === 'pointerup');
  };
  node.onclick = event => {
    if (event.detail === 0) {
      move(center(node),center(node));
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
      reward(x,y,i);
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
    node.onclick = () => {
      const {x,y} = center(node);
      node.querySelector('.portrait')!.animate([
        {translate:'0 55%',scale:.3,opacity:0},
        {translate:'0 -10%',scale:1.1,opacity:1,offset:.19},
        {translate:'0 0',scale:1,opacity:1,offset:.7},
        {translate:'0 55%',scale:.3,opacity:0}
      ],{duration:1250});
      if (Math.random()<.15) kittens(x,y,20);
      reward(x,y,i);
    };
  });
}

function magnet(field: HTMLElement,reward: Reward) {
  const pad = button(field,'magnet','Hold to gather cats and release to scatter',
    cast(bodies,8).map(cat).join('')+'<span>🧲</span>');
  const cats = [...pad.querySelectorAll('img')];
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
      image.style.left = `${p.x-rect.left+Math.sin(i*2.4)*image.width*.35}px`;
      image.style.top = `${p.y-rect.top+Math.cos(i*2.4)*image.width*.35}px`;
    });
  },success => {
    if (success) reward(point.x,point.y,3);
    releaseTimer = setTimeout(scatter,180);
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
      reward(mouth.x,mouth.y,i);
    });
    return node;
  });
  eater.onpointerdown = () => foods[bites%3].click();
  eater.onclick = event => { if (!event.detail) foods[bites%3].click(); };
}

function sleep(field: HTMLElement,reward: Reward) {
  field.classList.add('trio');
  specialSound('snore');
  cast(portraits,3).forEach((id,i) => {
    const node = button(field,'sleeper',`Wake kitten ${i+1}`,kitty(id)+'<span class="dream">💤</span>');
    let timer: ReturnType<typeof setTimeout>;
    node.onclick = () => {
      clearTimeout(timer);
      node.classList.add('awake');
      const {x,y} = center(node);
      reward(x,y,i);
      timer = setTimeout(() => {
        node.classList.remove('awake');
        if (node.isConnected && !field.inert && !field.querySelector('.awake')) specialSound('snore');
      },1400);
    };
  });
}

export const games = [
  {name:'Stretchy Cats',setup:stretch},
  {name:'Peek-a-Meow',setup:peek},
  {name:'Cat Magnet',setup:magnet},
  {name:'Hungry Kitties',setup:hungry},
  {name:'Sleepy Kitties',setup:sleep}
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

let deck: Surprise[] = [];
export function surprise(field: HTMLElement) {
  if (!deck.length) deck = ['mega','kittens','rainbow','flip','choir','dog'];
  const [kind] = deck.splice(Math.floor(Math.random()*deck.length),1);
  const x = innerWidth/2, y = innerHeight/2;
  specialSound(kind);
  if (kind === 'kittens') kittens(x,y,30);
  if (kind === 'mega') cameo(`cat${cast(portraits,1)[0]}`,x,y,56,[
    {scale:.1},{scale:1.1,offset:.27},{scale:1,offset:.65},{scale:0}
  ],1200);
  if (kind === 'dog') cameo('dog',x,innerHeight,42,[
    {transform:'translateY(55%)'},{transform:'translateY(-48%) rotate(10deg)',offset:.25},
    {transform:'translateY(-48%) rotate(-8deg)',offset:.76},{transform:'translateY(55%)'}
  ],1450);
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
