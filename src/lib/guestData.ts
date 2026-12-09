import { Timestamp } from "firebase/firestore";
import type { Attempt, StudentPreferences, StudyNote, StudyPlanItem, TopicProgress } from "./userData";
export const GUEST_KEY = "y-paper:guest:v3";
export type GuestData = { preferences:StudentPreferences|null; attempts:Attempt[]; notes:StudyNote[]; plan:StudyPlanItem[]; topicProgress:TopicProgress[]; progress?:Array<{id:string;data:Record<string,unknown>}> };
const empty = ():GuestData => ({preferences:null,attempts:[],notes:[],plan:[],topicProgress:[]});
function revive(value:unknown):Timestamp|null { if(!value || typeof value!=="object")return null;const v=value as {seconds?:number;nanoseconds?:number};return typeof v.seconds==="number"?new Timestamp(v.seconds,v.nanoseconds??0):null; }
export function readGuestData():GuestData {
  if(typeof window === "undefined")return empty();
  try {const raw=window.localStorage.getItem(GUEST_KEY);if(!raw)return empty();const parsed=JSON.parse(raw) as GuestData;return {preferences:parsed.preferences??null, attempts:(parsed.attempts??[]).map(item=>({...item,createdAt:revive(item.createdAt)})),notes:(parsed.notes??[]).map(item=>({...item,createdAt:revive(item.createdAt)})),plan:(parsed.plan??[]).map(item=>({...item,createdAt:revive(item.createdAt)})),topicProgress:(parsed.topicProgress??[]).map(item=>({...item,updatedAt:revive(item.updatedAt)})),progress:parsed.progress??[]};}catch{return empty();}
}
export function writeGuestData(value:GuestData){try{const progress=value.progress ?? readGuestData().progress ?? [];window.localStorage.setItem(GUEST_KEY,JSON.stringify({...value,progress}));return true;}catch{return false;}}
