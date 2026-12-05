// JSON stdin/stdout bridge used by the FastAPI orchestration service.
import {orchestrate,planUpgrades,armyCheck} from '../shared/engine.js';
let raw='';for await(const chunk of process.stdin){raw+=chunk;if(raw.length>4_000_000)throw Error('Payload too large');}
try{const input=JSON.parse(raw);const fn={analyze:orchestrate,schedule:planUpgrades,army:armyCheck}[input.action];if(!fn)throw Error('Unknown action');process.stdout.write(JSON.stringify(fn(input.payload)));}
catch(e){process.stderr.write(e.message);process.exitCode=1;}
