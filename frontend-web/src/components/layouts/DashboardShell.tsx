import React, { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import DarkModeToggle from "@/components/ui/DarkModeToggle";

export interface MenuItem {
    id: string;
    label: string;
    icon: React.ReactNode | string;
    path: string;
}

interface DashboardShellProps {
    title: string;
    menuItems: MenuItem[];
    basePath: string; // Ej: '/panel/cliente'
}

export const DashboardShell: React.FC<DashboardShellProps> = ({ title, menuItems, basePath }) => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <div className="flex bg-gray-50 dark:bg-gray-900 overflow-hidden font-sans">
            {/* Mobile Sidebar Overlay */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm transition-opacity"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={`
        fixed inset-y-0 left-0 z-50 bg-[#1e293b] text-white flex flex-col shadow-2xl transition-all duration-300 ease-in-out
        md:relative md:translate-x-0
        ${mobileMenuOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'}
        ${sidebarOpen ? 'md:w-64' : 'md:w-20'}
      `}>
                {/* Header/Logo */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-gray-700/50 bg-[#0f172a]/50">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded bg-gradient-to-tr from-green-500 to-emerald-400 flex items-center justify-center shrink-0">
                            <span className="font-bold text-white text-lg">A</span>
                        </div>
                        <h1 className={`font-bold text-lg tracking-wide whitespace-nowrap transition-opacity duration-300 ${sidebarOpen || mobileMenuOpen ? 'opacity-100' : 'opacity-0 md:hidden'}`}>
                            {title}
                        </h1>
                    </div>
                    <button onClick={() => setMobileMenuOpen(false)} className="md:hidden text-gray-400 hover:text-white p-1">
                        ✕
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto custom-scrollbar">
                    {menuItems.map((item) => {
                        // Check active state, including base path exact match for the first item
                        const isActive = location.pathname.includes(item.path) || (location.pathname === basePath && item.path === 'explorar') || (location.pathname === basePath && item.path === 'dashboard');

                        return (
                            <NavLink
                                key={item.id}
                                to={item.path}
                                onClick={() => setMobileMenuOpen(false)}
                                className={`
                  flex items-center gap-3.5 px-3 py-2.5 rounded-xl transition-all duration-200 group relative
                  ${isActive
                                        ? 'bg-gradient-to-r from-green-500/20 to-emerald-500/10 text-green-400 shadow-[inset_2px_0_0_0_#22c55e]'
                                        : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100'
                                    }
                `}
                                title={!sidebarOpen ? item.label : undefined}
                            >
                                <span className={`text-xl transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`}>
                                    {item.icon}
                                </span>
                                <span className={`text-sm font-medium whitespace-nowrap transition-opacity duration-300 ${(sidebarOpen || mobileMenuOpen) ? 'opacity-100' : 'opacity-0 md:hidden'}`}>
                                    {item.label}
                                </span>
                            </NavLink>
                        )
                    })}
                </nav>

                {/* User Profile Footer */}
                <div className="p-4 border-t border-gray-700/50 bg-[#0f172a]/30">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shrink-0 uppercase font-bold text-sm shadow-inner">
                            {user?.username?.[0] || 'U'}
                        </div>
                        <div className={`overflow-hidden transition-opacity duration-300 ${(sidebarOpen || mobileMenuOpen) ? 'opacity-100' : 'opacity-0 md:hidden'}`}>
                            <p className="text-sm font-semibold text-gray-200 truncate">{user?.username}</p>
                            <p className="text-xs text-gray-500 truncate capitalize">{user?.rol}</p>
                        </div>
                    </div>

                    <button
                        onClick={handleLogout}
                        className={`
              w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors
              text-red-400 hover:bg-red-500/10 hover:text-red-300
              ${!sidebarOpen && !mobileMenuOpen ? 'px-0' : 'px-4'}
            `}
                        title="Cerrar Sesión"
                    >
                        <span className="text-lg">🚪</span>
                        <span className={`whitespace-nowrap transition-opacity duration-300 ${(sidebarOpen || mobileMenuOpen) ? 'opacity-100' : 'opacity-0 hidden'}`}>
                            Cerrar Sesión
                        </span>
                    </button>
                </div>

                {/* Desktop Toggle Button */}
                <button
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="hidden md:flex absolute -right-3 top-20 w-6 h-6 bg-gray-800 border border-gray-700 rounded-full items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700 shadow-md transition-colors z-10"
                >
                    {sidebarOpen ? '◀' : '▶'}
                </button>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* Top Header */}
                <header className="h-16 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700/60 px-4 md:px-8 flex justify-between items-center shrink-0 shadow-sm z-10">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setMobileMenuOpen(true)}
                            className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        >
                            ☰
                        </button>
                        <div className="hidden sm:block">
                            <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                {title} Overview
                            </h2>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 border-l pl-4 border-gray-200 dark:border-gray-700">
                        <DarkModeToggle />
                    </div>
                </header>

                {/* Scrollable Content */}
                <main className="flex-1 overflow-auto bg-gray-50 dark:bg-gray-900 relative">
                    <div className="container mx-auto max-w-7xl p-4 md:p-6 pb-24">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default DashboardShell;
