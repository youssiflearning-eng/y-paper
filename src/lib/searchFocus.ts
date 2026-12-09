"use client";
import { useEffect } from "react";

/** Focus a search destination after its view has mounted, without interpolating user IDs into selectors. */
export function useSearchFocus(id:string|undefined, ready:unknown=true, version:unknown=0) {
  useEffect(()=>{
    if(!id || !ready)return;
    const frame=requestAnimationFrame(()=>{
      const node=[...document.querySelectorAll<HTMLElement>("[data-search-id]")].find(item=>item.dataset.searchId===id);
      if(node){node.scrollIntoView({block:"center",behavior:"instant"});node.focus({preventScroll:true});}
    });
    return ()=>cancelAnimationFrame(frame);
  },[id,ready,version]);
}
