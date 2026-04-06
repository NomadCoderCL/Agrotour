/**
 * DarkModeToggle - Switch visual con pill animado
 * Muestra claramente el estado actual: ☀️ Claro | 🌙 Oscuro
 */

import React from 'react';
import { useDarkMode } from '@/contexts/DarkModeContext';

interface DarkModeToggleProps {
  className?: string;
}

export const DarkModeToggle: React.FC<DarkModeToggleProps> = ({ className = '' }) => {
  const { isDarkMode, toggleDarkMode } = useDarkMode();

  return (
    <button
      onClick={toggleDarkMode}
      title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      aria-label={isDarkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
      className={`
        relative flex items-center gap-1.5 px-2 py-1.5 rounded-full border transition-all duration-300
        ${isDarkMode
          ? 'bg-slate-700 border-slate-500 text-yellow-300 hover:bg-slate-600'
          : 'bg-white/20 border-white/30 text-white hover:bg-white/30'
        }
        ${className}
      `}
    >
      {/* Track pill */}
      <span className={`
        relative inline-flex items-center w-10 h-5 rounded-full transition-colors duration-300 flex-shrink-0
        ${isDarkMode ? 'bg-slate-500' : 'bg-white/40'}
      `}>
        {/* Thumb */}
        <span className={`
          absolute w-4 h-4 rounded-full shadow transition-all duration-300 flex items-center justify-center text-xs
          ${isDarkMode
            ? 'translate-x-5 bg-yellow-300'
            : 'translate-x-0.5 bg-white'
          }
        `}>
          {isDarkMode ? '🌙' : '☀️'}
        </span>
      </span>
      {/* Label - visible en panels, oculto en navbar compacto */}
      <span className="hidden sm:inline text-xs font-medium whitespace-nowrap">
        {isDarkMode ? 'Oscuro' : 'Claro'}
      </span>
    </button>
  );
};

export default DarkModeToggle;
