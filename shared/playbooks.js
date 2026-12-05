// Qualitative mechanics only. Capacities, unlocks and levels always come from the player.
export function buildPlaybook(army = {}, village = {}, style = 'ground', entry = 'South', objects = []) {
  const units=(army.units||[]).filter(u=>u.count>0);
  const spells=(army.spells||[]).filter(u=>u.count>0);
  const has = name=>units.some(u=>u.name.toLowerCase().includes(name));
  const spell = name=>spells.find(s=>s.name.toLowerCase().includes(name));
  const dragon = has('dragon'), balloon = has('balloon'), giant = has('giant'), wizard = has('wizard');
  const lalo=has('lava hound')&&balloon;
  const enemyQueen=objects.some(o=>o.label==='Enemy Archer Queen');
  const names=units.map(u=>`${u.count} ${u.name}${u.level?' (L'+u.level+')':''}`).join(', ');
  let main='Deploy your confirmed main force only after checking its actual preferred targets and the funnel.';
  let family='Player-defined army';
  if(lalo&&style==='air'){family='Lava Hound / Balloon air sweep';main='Resolve a visible enemy Queen and revealed Clan Castle threats with suitable available heroes or troops first. Send the planned Lava Hound toward a chosen Air Defense, then support with measured Balloon groups aimed at the next defenses. Avoid releasing all Balloons into one splash zone; watch where the defense-targeting groups actually turn.';}
  else if(dragon && style==='air') {family=balloon?'Dragon / Balloon air push':'Dragon-led air push';main='After both exterior funnel targets are cleared, deploy the main Dragons across a controlled entry line rather than a single corner. Watch for side drift.'+(balloon?' Balloons target defenses; send the planned support group where the main force can protect it. Recheck the next defense they will select.':'');}
  else if(giant && wizard && style==='ground') {family='Giant / Wizard ground push';main='Let Giants take defensive attention, then place Wizards behind them. Giants prefer defenses; Wizards can peel toward exterior buildings. Confirm a wall opening before committing support.';}
  else if(style==='air')main='Confirm which of your selected troops target defenses and which target general buildings. Air troops can pass over walls, but still face air-targeting defenses and can split toward different targets.';
  else if(style==='hybrid')main='Stage the air and ground groups separately. Confirm a reachable ground entrance and align their intended targets; one marker cannot guarantee synchronized pathing.';
  const timing=[];
  if(spell('rage'))timing.push('Rage: place ahead of the main damage group when it is engaging a valuable compartment, so troops remain inside the area.');
  if(spell('freeze'))timing.push('Freeze: reserve for a visible high-impact threat while it is engaging your force; do not pre-cast on empty terrain.');
  if(spell('heal'))timing.push('Heal: place where the relevant ground group is taking sustained damage and will remain in the area. Confirm troop eligibility.');
  if(spell('poison'))timing.push('Poison: consider revealed enemy Clan Castle troops; their presence and contents are not assumed.');
  if(spell('jump'))timing.push('Jump: confirm an actual wall connection and the compartments it can bridge before placing it.');
  if(spell('haste'))timing.push('Haste: consider a Balloon group crossing between defenses; place along its actual next route rather than assuming a fixed timer.');
  return {family,hasSpell:spells.length>0,hasHeroes:village.heroesReady===true&&Boolean(village.heroNotes?.trim()),
    steps:[
      {at:'Prepare · objective & threats',text:`Review ${names||'your actual army'}. Confirm the objective, enemy Clan Castle uncertainty, and the ${entry.toLowerCase()} deployment boundary.`},
      {at:'1 · Shape the approach',text: lalo?'Use available heroes or appropriate troops to remove key air threats before the air sweep. General-targeting funnel troops can clear exterior buildings; Balloons themselves prefer defenses. Confirm enemy Queen handling and your selected Air Defense target.':'Clear suitable exterior buildings on BOTH sides of the intended entry using available troops or heroes. Wait for those targets to fall before the main push; do not spend the entire army on the funnel.'},
      {at:'2 · Commit the main force',text:main},
      {at:'3 · Respond with spells',text:timing.join(' ')||'No recognized spell timing is available for the supplied composition. Check spell descriptions in game and react to visible events.'},
      {at:'4 · Heroes & cleanup',text:village.heroNotes?`Review your selected heroes and equipment: ${village.heroNotes}. Monitor actual health, ability effects and remaining buildings. Hold suitable cleanup troops only if included in your army.`:'Hero names, equipment and pets have not been supplied. Confirm these in game; no hero-specific ability timing is inferred. Check remaining corner buildings and battle time.'},
    ],
    risks:[...(enemyQueen&&balloon?['Enemy Archer Queen is marked: Balloons cannot be relied on to eliminate her. Verify a suitable Queen-handling plan before committing them.']:[]),...(dragon?['Dragons can follow exterior targets if either funnel edge survives.']:[]),...(balloon?['Balloons prefer defenses and can diverge from general-targeting troops.']:[]),...(style!=='air'?['Ground wall openings and access are unverified.']:['Air Sweeper facing, air-targeting modes and active defense effects need manual review.']),...(units.some(u=>!u.level)?['Some troop levels are unknown; damage and survival are not estimated.']:[])]};
}
