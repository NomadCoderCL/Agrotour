import React from "react";
import { DashboardShell, MenuItem } from "@/components/layouts/DashboardShell";

const menuItems: MenuItem[] = [
  { id: "explorar", label: "Explorar Productos", icon: "🛒", path: "explorar" },
  { id: "favoritos", label: "Favoritos", icon: "❤️", path: "favoritos" },
  { id: "visitas", label: "Visitas Guiadas", icon: "🚜", path: "visitas" },
  { id: "carro", label: "Mi Carrito", icon: "🛍️", path: "carro" },
  { id: "seguimiento", label: "Seguimiento", icon: "📦", path: "seguimiento" },
  { id: "historial", label: "Mis Pedidos", icon: "📜", path: "historial" },
  { id: "notificaciones", label: "Notificaciones", icon: "🔔", path: "notificaciones" },
  { id: "ajustes", label: "Ajustes", icon: "⚙️", path: "ajustes" },
];

const ClientePanel: React.FC = () => {
  return (
    <DashboardShell
      title="Panel Cliente"
      menuItems={menuItems}
      basePath="/panel/cliente"
    />
  );
};

export default ClientePanel;

