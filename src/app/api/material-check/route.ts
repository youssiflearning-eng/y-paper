import { NextResponse } from "next/server";
import seed from "@/data/cambridge-subjects.json";

/** Retry only a URL already present in the Cambridge seed. Never proxy a PDF body. */
export async function POST(request:Request){
  let value:unknown;
  try{value=(await request.json()).url;}catch{return NextResponse.json({error:"Invalid request"},{status:400});}
  const urls=new Set(seed.subjects.flatMap(s=>[s.syllabus_page,s.syllabus_pdf,s.past_papers_page,s.grade_thresholds_page]));
  if(typeof value!=="string"||!urls.has(value))return NextResponse.json({error:"Unknown material"},{status:400});
  try{
    let current=value;
    for(let i=0;i<4;i++){
      const parsed=new URL(current);
      if(parsed.protocol!=="https:"||!["www.cambridgeinternational.org","cambridgeinternational.org"].includes(parsed.hostname))throw new Error("Untrusted redirect");
      const response=await fetch(current,{method:"HEAD",redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(5000)});
      if(response.status>=300&&response.status<400){const location=response.headers.get("location");if(!location)throw new Error("Missing redirect");current=new URL(location,current).href;continue;}
      return NextResponse.json({status:response.status,checkedAt:new Date().toISOString()});
    }
    throw new Error("Too many redirects");
  }catch{return NextResponse.json({status:null,checkedAt:new Date().toISOString(),error:"Could not check this link"},{status:503});}
}
