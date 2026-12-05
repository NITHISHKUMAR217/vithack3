// Deterministic, evidence-first domain engine. Shared by the local preview and UI.
import {buildPlaybook} from './playbooks.js';
export const AGENTS = [
  ['scout', 'Scout Agent', 'Visible base evidence'],
  ['tactician', 'Battle Tactician', 'Alternative attack plans'],
  ['critic', 'Critic Agent', 'Constraints & uncertainty'],
  ['live', 'Live Battle Assistant', 'Frame and event evidence'],
  ['defense', 'Defense Architect', 'Layout exposure'],
  ['economy', 'Upgrade & Economy', 'Builder and resource planning'],
  ['war', 'War Preparation', 'Readiness and conflicts'],
  ['reviewer', 'Chief Reviewer', 'Final evidence check'],
];
export const DEFENSES = ['Town Hall', 'Inferno Tower', 'Scattershot', 'Air Defense', 'Air Sweeper', 'Monolith', 'Firespitter', 'Ricochet Cannon', 'Multi-Archer Tower', 'Eagle Artillery', 'X-Bow', 'Wizard Tower', 'Enemy Archer Queen', 'Enemy Barbarian King', 'Clan Castle', 'Wall', 'Other'];
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function validateObjects(objects = []) {
  if (!Array.isArray(objects) || objects.length > 100) throw Error('Supply at most 100 base annotations.');
  return objects.map((o, i) => {
    if (!DEFENSES.includes(o.label) || !Number.isFinite(o.x) || !Number.isFinite(o.y) || o.x < 0 || o.x > 1 || o.y < 0 || o.y > 1) throw Error('Invalid defense label or normalized coordinates.');
    return {id: String(o.id || `object-${i}`), label: o.label, x: o.x, y: o.y, confidence: clamp(Number(o.confidence) || 0), status: ['manual', 'sample', 'vision', 'yolo'].includes(o.status) ? o.status : 'vision'};
  });
}
export function armyCheck(army = {}) {
  const units = Array.isArray(army.units) ? army.units : [];
  const spells = Array.isArray(army.spells) ? army.spells : [];
  const checkRows = rows => rows.every(u => typeof u.name === 'string' && Number.isInteger(u.count) && u.count >= 0 && Number.isInteger(u.housing) && u.housing > 0 && typeof u.unlocked === 'boolean');
  if (!checkRows(units) || !checkRows(spells)) throw Error('Army counts and housing must be whole numbers; confirm unlocks.');
  const used = units.reduce((s, u) => s + u.count * u.housing, 0);
  const spellUsed = spells.reduce((s, u) => s + u.count * u.housing, 0);
  const issues = [];
  if ([...units,...spells].some(u=>u.count>0&&!u.name.trim())) issues.push('Name every active troop and spell.');
  if (!units.some(u => u.count > 0)) issues.push('Enter your actual army.');
  if (!Number.isInteger(army.capacity) || army.capacity <= 0) issues.push('Confirm army housing capacity.');
  else if (used > army.capacity) issues.push(`Army exceeds capacity by ${used - army.capacity}.`);
  if (!Number.isInteger(army.spellCapacity) || army.spellCapacity < 0) issues.push('Confirm spell capacity.');
  else if (spellUsed > army.spellCapacity) issues.push(`Spells exceed capacity by ${spellUsed - army.spellCapacity}.`);
  for (const u of [...units, ...spells]) if (u.count > 0 && !u.unlocked) issues.push(`${u.name} is not confirmed unlocked.`);
  return {used, spellUsed, issues, valid: issues.length === 0};
}
export function readiness(village = {}, army = {}) {
  const checks = [
    ['Army confirmed within capacity', 25, armyCheck(army).valid && army.confirmed === true],
    ['Required heroes available', 25, village.heroesReady === true],
    ['Spells ready', 15, village.spellsReady === true],
    ['Clan Castle ready', 15, village.castleReady === true],
    ['Laboratory reviewed', 10, village.labReviewed === true],
    ['Defense preparation reviewed', 10, village.defenseReviewed === true],
  ];
  return {score: checks.reduce((s, [, weight, ok]) => s + (ok ? weight : 0), 0), checks: checks.map(([label, weight, ok]) => ({label, weight, ok})), note: 'A user-confirmed preparation checklist, not a predicted win rate.'};
}
export function planUpgrades(village = {}, now = Date.now()) {
  const builders = Number(village.builders ?? 0);
  if (!Number.isInteger(builders) || builders < 0 || builders > 10) throw Error('Builders must be between 0 and 10.');
  const times = Array.from({length: builders}, (_, i) => Math.max(now, Date.parse(village.builderAvailable?.[i] || '') || now));
  const reservations = times.map(()=>[]);
  let labTime = Math.max(now, Date.parse(village.labAvailable || '') || now);
  const resources = {...village.resources};
  const warnings = [], schedule = [];
  const wars = (village.wars || []).map(w => ({...w, start: Date.parse(w.start), end: Date.parse(w.end)}));
  if (wars.some(w => !Number.isFinite(w.start) || !Number.isFinite(w.end) || w.end <= w.start)) throw Error('War dates must contain a valid start and later end.');
  const candidates = [...(village.upgrades || [])].sort((a, b) => Number(b.priority) - Number(a.priority));
  if (candidates.length > 100) throw Error('At most 100 upgrades per schedule.');
  for (const u of candidates) {
    if (!u.name || !['building', 'hero', 'lab', 'blacksmith'].includes(u.kind) || !Number.isFinite(u.hours) || u.hours <= 0 || u.hours > 8760 || !Number.isFinite(u.cost) || u.cost < 0 || !Number.isFinite(u.priority)) throw Error('Upgrade name, kind, priority, cost and positive duration are required.');
    const available = resources[u.resource];
    if (!Number.isFinite(available) || available < u.cost) { warnings.push(`${u.name}: insufficient or unknown ${u.resource}. Future farming is not assumed.`); continue; }
    if (village.storage?.[u.resource] != null && u.cost > village.storage[u.resource]) { warnings.push(`${u.name}: cost exceeds confirmed storage.`); continue; }
    let builder = -1, start;
    if (u.kind === 'lab') start = labTime;
    else {
      if (!times.length) { warnings.push(`${u.name}: no builders supplied.`); continue; }
      const slots=times.map((free,index)=>{
        let at=free,changed=true;
        while(changed){changed=false;const end=at+u.hours*3600000;
          for(const interval of reservations[index])if(at<interval.end&&end>interval.start){at=interval.end;changed=true;break;}
          if(!changed&&u.kind==='hero')for(const war of wars)if(at<war.end&&end>war.start){at=war.end;changed=true;break;}
        }
        return {index,at};
      }).sort((a,b)=>a.at-b.at);
      builder=slots[0].index;start=slots[0].at;
      if(u.kind==='hero' && wars.some(w=>times[builder]<w.end&&times[builder]+u.hours*3600000>w.start)) warnings.push(`${u.name}: deferred past conflicting war windows to preserve hero availability.`);
    }
    let end = start + u.hours * 3600000;
    resources[u.resource] -= u.cost;
    if (u.kind === 'lab') labTime = end; else reservations[builder].push({start,end});
    schedule.push({...u, start: new Date(start).toISOString(), end: new Date(end).toISOString(), builder: builder < 0 ? 'Laboratory' : `Builder ${builder + 1}`});
  }
  if (times.some((t,i) => t <= now && !reservations[i].some(r=>r.start<=now&&r.end>now))) warnings.push('At least one builder is idle now.');
  if (labTime <= now) warnings.push('Laboratory has no scheduled work.');
  return {schedule, warnings: [...new Set(warnings)], remaining: resources, assumptions: ['Costs and durations are player supplied.', 'No farming income, magic-item effects or hero event exceptions assumed.', 'Blacksmith entries represent player-supplied building upgrades. Equipment recipes are not scheduled.', 'War windows use absolute times; required heroes are kept available.']};
}
function event(agent, summary, evidence = [], status = 'verified') {
  return {agent, name: AGENTS.find(a => a[0] === agent)?.[1] || agent, summary, evidence, status, timestamp: new Date().toISOString()};
}
export function defenseAssessment(objects) {
  const threats = objects.filter(o => o.label !== 'Wall' && o.label !== 'Town Hall');
  const hall = objects.find(o => o.label === 'Town Hall');
  const exposed = hall && Math.min(hall.x, hall.y, 1-hall.x, 1-hall.y) < .22;
  const air = objects.filter(o => o.label === 'Air Defense');
  return {
    summary: objects.length ? `${objects.length} marked structures reviewed. ${exposed ? 'Town Hall is near the image boundary; verify its actual tile exposure.' : 'No verified Town Hall exposure conclusion.'}` : 'Mark visible structures to begin layout review.',
    recommendations: [exposed ? 'Compare moving Town Hall inward with your chosen war or farming objective.' : 'Confirm Town Hall position and the playable base boundary.', air.length > 1 ? 'Air Defenses are marked; compare their spacing on the actual tile grid.' : 'Mark all visible Air Defenses before reviewing coverage.', 'Avoid grouping high-value defenses where one spell can affect them; confirm ranges in game.', 'Wall compartments, unseen traps and exact defensive ranges require manual review.'],
    markers: threats.map(o => ({...o, kind:'danger', text:o.label})),
    limitation: 'Image-distance heuristics only. Exact ranges, tile geometry and hidden traps are unknown.'
  };
}
export function orchestrate(input = {}) {
  const objects = validateObjects(input.objects);
  const sample = input.source === 'sample';
  if (!sample && objects.some(o => o.status === 'sample')) throw Error('Sample annotations cannot be used on a live or uploaded source.');
  const army = armyCheck(input.army);
  const confirmed = objects.filter(o => o.status === 'manual' || o.status === 'sample');
  const warnings = ['Hidden traps are unknown.', 'Routes illustrate intended direction, not simulated troop pathing.', 'Spell and ability markers are planning prompts; confirm live timing.'];
  if (sample) warnings.unshift('SAMPLE SCENARIO — synthetic map and player data.');
  if (confirmed.length < 3) warnings.unshift('Insufficient confirmed base evidence: mark at least three visible structures.');
  warnings.push(...army.issues);
  if (!input.army?.confirmed) warnings.push('Army availability is not confirmed.');
  const threats = objects.filter(o => o.label !== 'Wall');
  const gates = [{name:'South', x:.5,y:.91,fx:.31,fy:.83}, {name:'West',x:.09,y:.5,fx:.17,fy:.29}, {name:'North',x:.5,y:.09,fx:.71,fy:.17}, {name:'East',x:.91,y:.5,fx:.83,fy:.71}];
  const ranked = gates.map(g => ({...g, exposure:threats.reduce((s,o)=>s + (o.label === 'Air Defense' && input.style === 'air' ? 1.7 : 1) / (.1 + Math.hypot(g.x-o.x,g.y-o.y)),0)})).sort((a,b)=>a.exposure-b.exposure);
  const target = objects.find(o=>o.label === 'Town Hall') || {x:.5,y:.5};
  const blocked = confirmed.length < 3 || !army.valid || !input.army?.confirmed;
  const plans = ranked.slice(0,2).map((g,i) => {
    const playbook = buildPlaybook(input.army, input.village, input.style, g.name, objects);
    const markers = blocked ? [] : [
      {id:`funnel-${i}`,kind:'deploy',x:g.fx,y:g.fy,number:1,text:'Create funnel'},
      {id:`funnel-other-${i}`,kind:'deploy',x:g.x===.5?1-g.fx:g.fx,y:g.x===.5?g.fy:1-g.fy,number:1,text:'Other funnel edge'},
      {id:`deploy-${i}`,kind:'deploy',x:g.x,y:g.y,number:2,text:'Main army'},
      {id:`route-${i}`,kind:'route',x:g.x,y:g.y,x2:target.x,y2:target.y,text:'Intended direction'},
      ...(playbook.hasSpell?[{id:`spell-${i}`,kind:'spell',x:(g.x+target.x)/2,y:(g.y+target.y)/2,number:3,text:'Confirm spell timing'}]:[]),
      ...(playbook.hasHeroes?[{id:`hero-${i}`,kind:'hero',x:clamp(g.x+.06),y:clamp(g.y+.04),number:4,text:'Monitor hero'}]:[]),
      ...threats.filter(o=>o.label !== 'Town Hall').map(o=>({...o,kind:'danger',text:o.label})),
    ];
    return {id:`plan-${i}`,name:`${g.name} · ${playbook.family}`,entry:g.name,status:blocked?'needs_input':'reviewed_heuristic',rank:i+1,
      basis:`Ranked by normalized image distance to ${threats.length} marked structures. Lower local exposure is preferred; no calibrated success probability.`,
      steps:playbook.steps,
      risks:[`The ${g.name.toLowerCase()} edge may contain unseen traps.`, 'Wall connectivity and troop-specific pathing are not verified.',...playbook.risks],markers};
  });
  const defense = defenseAssessment(objects);
  const economy = planUpgrades(input.village || {});
  const war = readiness(input.village, input.army);
  const events = [
    event('scout',`${objects.length} structures supplied; ${confirmed.length} confirmed or sample annotations.`,objects.map(o=>`${o.label}: ${o.status}${o.status==='vision' ? ' (unconfirmed)' : ''}`),confirmed.length>=3?'verified':'needs_input'),
    event('tactician',`Compared ${plans.length} ${input.style || 'ground'} entry options using the entered army.`, plans.map(p=>p.name),blocked?'needs_input':'reviewed'),
    event('critic',blocked?'Attack blueprints rejected pending base and army confirmation.':'Both plans remain heuristic; exact pathing, traps and timing are unverified.',warnings,blocked?'rejected':'caution'),
    event('tactician','Revised plan: removed outcome predictions and added conditional spell and ability guidance.', ['No star or win probability is claimed.'],'revised'),
    event('live','Live callouts require a fresh reviewed frame or player-recorded event.', ['No troop deployment tracker is assumed.'],'needs_input'),
    event('defense',defense.summary,defense.recommendations,'caution'),
    event('economy',`${economy.schedule.length} upgrades scheduled from confirmed inputs.`,economy.warnings,'reviewed'),
    event('war',`Checklist readiness: ${war.score}/100.`,war.checks.filter(c=>!c.ok).map(c=>c.label),'reviewed'),
    event('reviewer',blocked?'Withholding tactical overlay until missing inputs are corrected.':`Selected ${plans[0].name} for lower marked-edge exposure.`,['Decision is conditional on the entered evidence.',...warnings],blocked?'rejected':'reviewed'),
  ];
  return {id:globalThis.crypto.randomUUID(),createdAt:new Date().toISOString(),source:input.source || 'manual',mode:sample?'sample':'rules',objects,plans,selected:plans[0]?.id,events,warnings,blocked,defense,economy,readiness:war};
}
