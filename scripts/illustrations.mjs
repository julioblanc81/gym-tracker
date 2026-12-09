// Original vector schematics. No photographs, external fonts or third-party assets.
import { mkdir, writeFile } from 'node:fs/promises';
import { ILLUSTRATIONS } from '../js/catalog.js';
const esc = s => s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const line = (points, color = '#284f44', width = 10) => `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const head = (x,y) => `<circle cx="${x}" cy="${y}" r="15" fill="#284f44"/>`;
const db = (x,y,vertical=false) => `<g transform="translate(${x} ${y}) rotate(${vertical ? 90 : 0})" stroke="#ad7133" stroke-width="5"><path d="M-15 0H15"/><path d="M-17-8V8M17-8V8" stroke-width="8"/></g>`;
const bench = (incline = false) => line(incline ? '60,115 120,190 200,190' : '45,190 195,190', '#b6c8bc', 9) + line('75,192 65,225 200,225 180,192','#b6c8bc',6);
const ground = line('15,230 245,230','#d6e1da',3);
function front(final, kind) {
  const seated = ['seated-lateral','db-shoulders','shoulder-press','pulldown','db-triceps'].includes(kind);
  let art = (seated ? bench() : '') + head(130,65) + line(`130,88 130,${seated ? 166 : 160}`,'#284f44',18);
  art += line(seated ? '130,166 100,180 90,225' : '130,160 105,225');
  art += line(seated ? '130,166 160,180 170,225' : '130,160 155,225');
  let left, right;
  if (['lateral-raise','seated-lateral'].includes(kind)) {
    left = final ? [30,100] : [99,160]; right = final ? [230,100] : [161,160];
    art += line(final ? '120,100 75,94 30,100' : '120,100 110,130 99,160');
    art += line(final ? '140,100 185,94 230,100' : '140,100 150,130 161,160');
  } else if (['biceps','hammer-curl'].includes(kind)) {
    left = final ? [88,104] : [99,162]; right = final ? [172,104] : [161,162];
    art += line(final ? '120,100 100,135 88,104' : '120,100 110,135 99,162');
    art += line(final ? '140,100 160,135 172,104' : '140,100 150,135 161,162');
  } else if (kind === 'pulldown') {
    art += line('35,220 35,5 225,5 225,220','#b6c8bc',6);
    art += line(final ? '120,100 85,125 85,102' : '120,100 95,65 75,25');
    art += line(final ? '140,100 175,125 175,102' : '140,100 165,65 185,25');
    art += line(final ? '65,102 195,102' : '55,25 205,25','#ad7133',6);
    art += line(final ? '130,5 130,102' : '130,5 130,25','#ad7133',2); return art;
  } else if (kind === 'db-triceps') {
    art += line(final ? '120,100 105,60 122,20' : '120,100 105,60 130,75');
    art += line(final ? '140,100 155,60 138,20' : '140,100 155,60 140,75');
    return art + db(final ? 130 : 135, final ? 20 : 75);
  } else {
    left = final ? [85,25] : [67,100]; right = final ? [175,25] : [193,100];
    art += line(final ? '120,100 85,65 85,25' : '120,100 65,130 67,100');
    art += line(final ? '140,100 175,65 175,25' : '140,100 195,130 193,100');
  }
  return art + db(...left,kind==='hammer-curl') + db(...right,kind==='hammer-curl');
}
function pose(id, final) {
  if (['lateral-raise','seated-lateral','biceps','hammer-curl','shoulder-press','db-shoulders','pulldown','db-triceps'].includes(id)) return front(final,id);
  if (['chest-press','seated-row','triceps'].includes(id)) {
    let p = id === 'triceps' ? head(95,55) + line('95,78 95,155','#284f44',18) + line('95,155 75,225') + line('95,155 115,225') : bench() + head(90,65) + line('90,88 90,160','#284f44',18) + line('90,160 155,170 170,225');
    p += line('230,220 230,25 185,25','#b6c8bc',7);
    if(id === 'chest-press') p += line(final ? '95,105 145,105 190,105' : '95,105 120,135 145,100') + line('65,85 65,180','#b6c8bc',7) + db(final ? 190 : 145,final ? 105 : 100);
    if(id === 'seated-row') p += line(final ? '95,105 65,145 120,148' : '95,105 145,130 195,145') + line(final ? '120,148 230,180' : '195,145 230,180','#ad7133',2);
    if(id === 'triceps') p += line(final ? '100,100 130,135 130,182' : '100,100 130,135 150,100') + line(final ? '130,182 185,25' : '150,100 185,25','#ad7133',2) + line(final ? '115,182 145,182' : '135,100 165,100','#ad7133',5);
    return p;
  }
  if(['db-chest','incline-press','db-incline'].includes(id)) {
    const inclined = id !== 'db-chest';
    let p = bench(inclined) + head(inclined ? 65 : 50,inclined ? 100 : 165) + line(inclined ? '80,120 125,175' : '75,175 150,175','#284f44',17) + line(inclined ? '125,175 175,180 190,225' : '150,175 185,190 205,225');
    p += line(final ? (inclined ? '90,140 110,90 120,45' : '90,175 95,125 95,75') : (inclined ? '90,140 65,155 90,110' : '90,175 80,140 120,140'));
    return p + db(final ? inclined ? 120 : 95 : inclined ? 90 : 120, final ? inclined ? 45 : 75 : inclined ? 110 : 140);
  }
  if(id === 'db-row') return bench() + head(55,105) + line('78,120 165,130','#284f44',16) + line('85,123 90,188') + line('165,130 160,185 200,185') + line('165,130 195,225') + line(final ? '115,125 155,100 140,142' : '115,125 130,165 130,205') + db(final ? 140 : 130,final ? 142 : 205);
  if(['plank','knee-plank'].includes(id)) {
    const knees = id === 'knee-plank' || !final;
    return head(40,150) + line('63,160 155,180','#284f44',15) + line('70,162 65,218 30,218') + line(knees ? '155,180 190,220 230,190' : '155,180 230,218 245,218');
  }
  if(id === 'bird-dog') return head(50,115) + line('75,135 160,135','#284f44',15) + line('80,137 80,220') + line('160,137 160,200 205,200') + line(final ? '75,135 15,135' : '75,135 65,215','#538861',8) + line(final ? '160,135 240,135' : '160,135 180,200 225,200','#538861',8);
  if(id === 'dead-bug') return head(40,205) + line('65,215 145,215','#284f44',15) + line('75,210 85,125') + line('145,210 165,155 205,155') + line(final ? '75,210 20,180' : '75,210 60,125','#538861',8) + line(final ? '145,210 235,215' : '145,210 140,155 180,155','#538861',8);
  return head(130,65) + line('130,88 130,160','#284f44',18) + line('130,160 105,225') + line('130,160 155,225') + line('120,100 95,160') + line('140,100 165,160');
}
await mkdir('illustrations',{recursive:true});
for(const [id,name] of Object.entries(ILLUSTRATIONS)) {
  const hold = ['plank','knee-plank'].includes(id);
  const panel = (final,x) => `<g transform="translate(${x},62)">${ground}${pose(id,final)}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" role="img" aria-labelledby="title desc"><title id="title">${esc(name)}</title><desc id="desc">Esquema lateral o frontal de dos posiciones. Consultá la ficha textual para los apoyos, el recorrido y la alternancia de lados.</desc><rect width="640" height="340" rx="22" fill="#f0f5ef"/><rect x="16" y="16" width="298" height="308" rx="16" fill="white"/><rect x="326" y="16" width="298" height="308" rx="16" fill="white"/><g font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="#426b55"><text x="36" y="44">${id==='generic' ? 'PERSONALIZÁ' : 'INICIO'}</text><text x="346" y="44">${id==='generic' ? 'TU IMAGEN' : hold ? 'SOSTENER' : 'FINAL'}</text></g>${panel(false,32)}${panel(true,342)}<path d="M310 172h20m-6-5 6 5-6 5" stroke="#8aa57e" stroke-width="3" fill="none"/></svg>`;
  await writeFile(`illustrations/${id}.svg`,svg);
}
console.log(`${Object.keys(ILLUSTRATIONS).length} ilustraciones originales generadas.`);
