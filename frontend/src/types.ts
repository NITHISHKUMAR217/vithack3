export type EvidenceStatus = 'manual'|'sample'|'vision'|'yolo';
export interface Detection { id:string; label:string; x:number; y:number; confidence:number; status:EvidenceStatus; }
export interface AgentEvent { agent:string; name:string; summary:string; evidence:string[]; status:string; timestamp:string; }
export interface TacticalMarker { id:string; kind:'deploy'|'route'|'danger'|'spell'|'hero'; x:number; y:number; x2?:number; y2?:number; text:string; number?:number; }
export interface ArmyUnit { name:string; count:number; housing:number; unlocked:boolean; }
export interface Army { capacity:number; spellCapacity:number; confirmed:boolean; units:ArmyUnit[]; spells:ArmyUnit[]; }
export interface Upgrade { name:string; kind:'hero'|'building'|'lab'|'blacksmith'; cost:number; resource:string; hours:number; priority:number; }
export interface War { name:string; start:string; end:string; }
