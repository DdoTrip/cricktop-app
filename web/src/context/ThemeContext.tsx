// ThemeContext.tsx
// Contexto y hook para manejar tema (light/dark) con persistencia y
// detección de preferencia del sistema.

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

type ThemeContextType = {
    theme: Theme;
    setTheme: (t: Theme | ((prev: Theme)=>Theme)) => void;
    toggle: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/* KEY en localStorage */
const STORAGE_KEY = "cricktop_theme";

/* Provider: envuelve la app */
export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({ children })=>{
    const [theme, setThemeState] = useState<Theme>(()=>{
        try{
            const stored = localStorage.getItem(STORAGE_KEY);
            if(stored === "light" || stored === "dark") return stored;
        }catch(e){}
        /* fallback según preferencia del sistema */
        if (typeof window !== "undefined" && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return "dark"
        }
        return "light";
    });

    /* wrapper que actualiza atributo en <html> y guarda en localStorage */
    const setTheme = (next: Theme | ((prev: Theme)=>Theme))=>{
        setThemeState(prev=>{
            const nextValue = typeof next === "function" ? (next as (p: Theme)=>Theme)(prev) : next;
            try{
                localStorage.setItem(STORAGE_KEY, nextValue);
            }catch(e){}
            /* aplicamos al root (hml) para que CSS variables funcionen */
            document.documentElement.setAttribute("data-theme", nextValue === "dark" ? "dark" : "light");
            return nextValue;
        });
    };

    const toggle = ()=> setTheme(t => t === "dark" ? "light" : "dark");

    /* en el primer render aseguramos que el attribute está sincronizado */
    useEffect(()=>{
        document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
    }, []); // solo al montar

    return (
        <ThemeContext.Provider value={{ theme, setTheme, toggle }}>
            {children}
        </ThemeContext.Provider>
    );
};

/* hook cómodo */
export const useTheme = ()=>{
    const ctx = useContext(ThemeContext);
    if(!ctx) throw new Error("useTheme must be used inside ThemeProvider");
    return ctx;
}
