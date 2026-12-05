import asyncio
import json
from pathlib import Path
from backend.agents.team import advise, configured

ROOT = Path(__file__).resolve().parents[2]

async def rules(action: str, payload: dict):
    # A single rule implementation prevents Python and preview adapters diverging.
    process = await asyncio.create_subprocess_exec('node', str(ROOT / 'scripts' / 'engine.mjs'),
        stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE, cwd=ROOT)
    try:
        stdout, stderr = await asyncio.wait_for(process.communicate(json.dumps({'action':action,'payload':payload}).encode()), 10)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise ValueError('Rules engine timed out')
    if process.returncode:
        raise ValueError(stderr.decode()[:500])
    return json.loads(stdout)

async def analyze(payload: dict):
    result = await rules('analyze', payload)
    if not configured():
        return result
    advisories = {}
    # Agent work is explicit and bounded. No claim of parallel autonomous execution.
    # Context narrows by specialty; final reviewer sees all previous advisories.
    for agent in ['scout','tactician','critic','defense','economy','war','live','reviewer']:
        context = {'source':result['source'],'blocked':result['blocked'],'warnings':result['warnings']}
        if agent in ['scout','tactician','critic','defense']:
            context.update(objects=result['objects'], army=payload.get('army',{}), plans=result['plans'])
        if agent in ['economy','war','reviewer']:
            context.update(economy=result['economy'], readiness=result['readiness'])
        if agent in ['critic','reviewer']:
            context['previous_advisories'] = advisories
        try:
            advisory = await advise(agent, context)
            advisories[agent] = advisory
            result['events'].append({'agent':agent,'name':agent.title()+' · model advisory','summary':advisory['summary'],
                'evidence':advisory['evidence']+['Uncertainty: '+x for x in advisory['uncertainties']],
                'status':'advisory','timestamp':result['createdAt']})
        except Exception:
            result['events'].append({'agent':agent,'name':agent.title(),'summary':'Model advisory unavailable; deterministic checks remain active.',
                'evidence':['Check backend configuration or provider availability.'],'status':'fallback','timestamp':result['createdAt']})
            # Do not repeat a failing provider call seven more times.
            break
    result['mode'] = 'ai_advisory_and_rules' if advisories else 'rules_fallback'
    result['advisories'] = advisories
    return result
