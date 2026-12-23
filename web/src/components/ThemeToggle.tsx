// Botón simple para cambiar tema. lo puedes estilizar como quieras.

import React from "react";
import { useTheme } from "../context/ThemeContext";

export const ThemeToggle: React.FC = () => {
    const { theme, toggle } = useTheme();

    return (
        <button
            aria-label="Toggle theme"
            onClick={toggle}
            className="btn"
            style={{ background: "transparent", color: "var(--text)", border: "1px solid rgba(255,255,255,0.06)" }}
        >
            {theme === "dark" ? "🌙 Dark" : "☀️ Light"}
        </button>
    );
};