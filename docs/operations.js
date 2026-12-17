const byId = id => document.getElementById(id);
const numbers = new Intl.NumberFormat('en-GB');
const buttons = [...document.querySelectorAll('.scenario')];
const clock = slot => {
  const minutes = 540 + slot * 20;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

function table(id, rows) {
  byId(id).replaceChildren(...rows.map(values => {
    const row = document.createElement('tr');
    values.forEach(value => row.insertCell().textContent = value);
    return row;
  }));
}

function surface(id) {
  const canvas = byId(id);
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return null;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return {ctx, width, height};
}

function line(ctx, points, color, width, dash = []) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.setLineDash([]);
}

const roads = model.routing;
const roadSelect = byId('road-select');
const closures = Object.keys(roads.scenarios);
roadSelect.replaceChildren(
  new Option('Roads open', ''),
  new Option('Close the roundabout', roads.example),
  ...closures.filter(id => id !== roads.example).map(id => new Option(
    `Way ${id}${roads.scenarios[id].meters === null ? ' · No detour' : ''}`, id))
);

function renderRoad() {
  const selected = roadSelect.value;
  const route = selected ? roads.scenarios[selected] : roads.base;
  const extra = route.meters - roads.base.meters;
  byId('road-metric').textContent = route.meters === null ? 'No route' : `${numbers.format(route.meters)} m`;
  byId('road-detail').textContent = !selected ? 'Shortest open-road distance. Choose a closure to recalculate.'
    : route.meters === null ? 'The approach is disconnected in this map extract.'
      : `+${extra} m compared with the open-road route.`;
  drawRoad();
}

function drawRoad() {
  const drawing = surface('road-map');
  if (!drawing) return;
  const {ctx, width, height} = drawing;
  const selected = roadSelect.value;
  const active = selected ? roads.scenarios[selected] : roads.base;
  const extent = [...roads.base.path, ...active.path];
  const lat = extent.map(p => p[0]);
  const lon = extent.map(p => p[1]);
  const latMin = Math.min(...lat), latMax = Math.max(...lat);
  const lonMin = Math.min(...lon), lonMax = Math.max(...lon);
  const projection = Math.cos(latMin * Math.PI / 180);
  const scale = Math.min((width-52) / ((lonMax-lonMin)*projection), (height-56)/(latMax-latMin));
  const xy = ([latitude, longitude]) => [
    width/2 + (longitude-(lonMin+lonMax)/2)*projection*scale,
    height/2 - (latitude-(latMin+latMax)/2)*scale
  ];
  for (const [a,b,id] of roads.roads) {
    if (id !== selected) line(ctx, [xy(a), xy(b)], '#526780', .8);
  }
  line(ctx, active.path.map(xy), '#f6a15f', 3.5);
  for (const [a,b,id] of roads.roads) {
    if (id === selected) line(ctx, [xy(a), xy(b)], '#ff8b89', 2, [4,3]);
  }
  const ends = [roads.base.path[0], roads.base.path.at(-1)];
  ends.forEach((point,i) => {
    const [x,y] = xy(point);
    ctx.beginPath();
    ctx.fillStyle = '#fff';
    ctx.arc(x,y,4,0,Math.PI*2);
    ctx.fill();
    ctx.font = '700 11px Avenir Next, sans-serif';
    ctx.textAlign = x > width * .7 ? 'right' : 'left';
    ctx.fillText(i ? 'Eix Transversal' : 'Francolí',x,y-9);
  });
}

roadSelect.addEventListener('change',renderRoad);
byId('reset-road').addEventListener('click',() => {
  roadSelect.value = '';
  renderRoad();
  roadSelect.focus();
});

const capacity = byId('capacity');
capacity.replaceChildren(...Array.from({length:6},(_,i) => new Option(i+1,i+1)));
capacity.value='3';
function renderBookings() {
  const plan = model.plans[`${capacity.value}-${Number(byId('disruption').checked)}`];
  byId('booking-metric').textContent = `${plan.score[0]} / ${model.jobs.length}`;
  byId('booking-detail').textContent =
    `Assigned within deadline. First come, first served assigns ${plan.baseline[0]}. Total weighted delay: ${plan.score[1]} min × priority.`;
  const slots = plan.limits.map((limit, index) => {
    const count = plan.optimal.filter(slot => slot === index).length;
    const row = document.createElement('div');
    row.className = 'slot';
    const name = document.createElement('strong');
    name.textContent = clock(index);
    const blocks = document.createElement('div');
    blocks.className = 'slot-blocks';
    blocks.setAttribute('aria-hidden','true');
    for (let i=0; i<6; i++) {
      const block = document.createElement('i');
      if (i<count) block.className = 'filled';
      else if (i>=limit) block.className = 'unavailable';
      blocks.append(block);
    }
    const label = document.createElement('span');
    label.textContent = `${count} / ${limit}`;
    label.setAttribute('aria-label',`${count} assigned, ${limit} spaces`);
    row.append(name,blocks,label);
    return row;
  });
  byId('slots').replaceChildren(...slots);
  table('jobs',model.jobs.map(([id,start,end,weight],i) =>
    [id,clock(start),clock(end),weight,plan.optimal[i] === null ? 'Manual review' : clock(plan.optimal[i])]));
}

capacity.addEventListener('change',renderBookings);
byId('disruption').addEventListener('change',renderBookings);
renderBookings();

function chartFrame(id, labels, min, max, ticks) {
  const drawing = surface(id);
  if (!drawing) return null;
  const {ctx,width,height} = drawing;
  const left=45, right=width-17, top=18, bottom=height-28;
  const x = i => left + i * (right-left)/(labels.length-1);
  const y = v => bottom - (v-min)/(max-min)*(bottom-top);
  ctx.font = '11px Avenir Next, sans-serif';
  ctx.fillStyle = '#4b5c6e';
  for (const tick of ticks) {
    line(ctx,[[left,y(tick)],[right,y(tick)]],'#dce2e8',1);
    ctx.textAlign='right';
    ctx.fillText(tick>=1000 ? `${tick/1000}k` : tick,left-6,y(tick)+3);
  }
  ctx.textAlign='center';
  labels.forEach((label,i) => {
    if (!label || (width<425 && i%2 && id==='forecast-chart')) return;
    ctx.fillText(label,x(i),height-9);
  });
  return {ctx,x,y,top,bottom};
}

const forecast = model.forecast;
const history = forecast.series;
byId('forecast-score').textContent = `Average error over 11 months · ${numbers.format(Math.round(forecast.baseline_mae))} vs ${numbers.format(Math.round(forecast.model_mae))} movements/month.`;
table('monthly-data',history.map(r => [r.slot,...[r.observed,forecast.baseline,r.forecast].map(v=>numbers.format(v))]));
function drawForecast() {
  const chart=chartFrame('forecast-chart',['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov'],50000,90000,[50000,60000,70000,80000,90000]);
  if (!chart) return;
  const {ctx,x,y}=chart;
  line(ctx,history.map((r,i)=>[x(i),y(r.forecast)]),'#748293',2,[5,4]);
  line(ctx,history.map((r,i)=>[x(i),y(forecast.baseline)]),'#a94116',2);
  line(ctx,history.map((r,i)=>[x(i),y(r.observed)]),'#174e83',3);
}

const wind=model.weather;
const threshold=byId('threshold');
const switchCost=byId('switch-cost');
function selectedAlarm() {return model.alarms[`${threshold.value}-${switchCost.value}`];}
table('wind-data',wind);
function drawWind() {
  const labels=wind.map(([time],i) => i%6===0 || i===wind.length-1 ? time.slice(-5) : '');
  const chart=chartFrame('wind-chart',labels,0,26,[0,5,10,15,20,25]);
  if (!chart) return;
  const {ctx,x,y,top,bottom}=chart;
  const alarm=selectedAlarm();
  const half=(x(1)-x(0))/2;
  for (const [i,active] of alarm.active.entries()) {
    if (!active) continue;
    const start=Math.max(x(0),x(i)-half), end=Math.min(x(wind.length-1),x(i)+half);
    ctx.fillStyle='#ffddc6';
    ctx.fillRect(start,top,end-start,bottom-top);
  }
  line(ctx,[[x(0),y(+threshold.value)],[x(wind.length-1),y(+threshold.value)]],'#a94116',1.5,[5,4]);
  line(ctx,wind.map(([,value],i)=>[x(i),y(value)]),'#174e83',2.8);
}

function renderWind() {
  byId('threshold-value').textContent=`${threshold.value} km/h`;
  const alarm=selectedAlarm();
  const episodes=[];
  let current=null;
  alarm.active.forEach((active,i) => {
    if (active && current===null) current=i;
    if (!active && current!==null) {
      episodes.push([current,i-1]);
      current=null;
    }
  });
  if (current!==null) episodes.push([current,wind.length-1]);
  byId('alert-metric').textContent=`${episodes.length} ${episodes.length===1 ? 'period' : 'periods'}`;
  byId('alert-detail').textContent=`${alarm.active.filter(Boolean).length} of ${wind.length} recorded hours selected for review. Review results reset when the scenario changes.`;
  byId('review-queue').replaceChildren(...episodes.map(([start,end]) => {
    const row=document.createElement('div');
    row.className='review';
    const label=document.createElement('span');
    label.textContent=`${wind[start][0].slice(5)} to ${wind[end][0].slice(5)} · last flagged hour`;
    const button=document.createElement('button');
    button.type='button';
    button.textContent='Assign to maintenance';
    button.addEventListener('click',() => {
      button.textContent='Mark reviewed';
      button.addEventListener('click',() => {
        button.textContent='Reviewed';
        button.disabled=true;
      },{once:true});
    },{once:true});
    row.append(label,button);
    return row;
  }));
  drawWind();
}

threshold.addEventListener('input',renderWind);
switchCost.addEventListener('change',renderWind);
renderWind();

for (const button of buttons) {
  button.addEventListener('click',() => {
    for (const item of buttons) {
      const active=item===button;
      item.setAttribute('aria-pressed',String(active));
      byId(item.dataset.module).hidden=!active;
    }
    requestAnimationFrame(() => {drawRoad();drawForecast();drawWind();});
  });
}
const canvasObserver=new ResizeObserver(() => {drawRoad();drawForecast();drawWind();});
['road-map','forecast-chart','wind-chart'].forEach(id => canvasObserver.observe(byId(id)));
renderRoad();
// Deep links let each challenge start directly on its own workbench module.
const initialTrack=new URLSearchParams(location.search).get('track');
if(initialTrack)buttons.find(button=>button.dataset.module===initialTrack)?.click();
