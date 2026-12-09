"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Settings = { textSize: "100" | "115" | "130"; dyslexia: boolean; contrast: boolean; motion: "system" | "0" | "1" | "2"; transparency: boolean; language: "en" | "ar" };
const defaults: Settings = { textSize:"100", dyslexia:false, contrast:false, motion:"system", transparency:false, language:"en" };
const key = "y-paper:settings:v3";
const Context = createContext<{ settings:Settings; update:(next:Partial<Settings>)=>void }>({ settings:defaults, update:()=>{} });
export function AppSettings({ children }: { children:ReactNode }) {
  const [settings,setSettings] = useState(defaults);
  useEffect(() => { try { const stored = localStorage.getItem(key); if (stored) setSettings({...defaults,...JSON.parse(stored)}); } catch { /* private mode can disable storage */ } },[]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize;
    root.dataset.dyslexia = String(settings.dyslexia);
    root.dataset.contrast = String(settings.contrast);
    root.dataset.motion = settings.motion;
    root.dataset.reduceTransparency = String(settings.transparency);
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
  },[settings]);
  function update(next: Partial<Settings>) { setSettings(current => { const value = {...current,...next}; try { localStorage.setItem(key,JSON.stringify(value)); } catch {} return value; }); }
  return <Context.Provider value={{settings,update}}>{children}</Context.Provider>;
}
export const useSettings = () => useContext(Context);
