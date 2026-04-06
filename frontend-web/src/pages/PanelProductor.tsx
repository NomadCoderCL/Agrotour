import React from 'react';
import { DashboardShell, MenuItem } from '@/components/layouts/DashboardShell';

const menuItems: MenuItem[] = [
  { id: 'inventario', label: 'Gestionar Inventario', icon: '📦', path: 'inventario' },
  { id: 'historial', label: 'Historial de Ventas', icon: '📊', path: 'historial' },
  { id: 'envio', label: 'Envío a Domicilio', icon: '🚚', path: 'envio' },
  { id: 'agenda', label: 'Agenda de Visitas', icon: '📅', path: 'agenda' },
  { id: 'notificaciones', label: 'Notificaciones', icon: '🔔', path: 'notificaciones' },
  { id: 'estadisticas', label: 'Estadísticas', icon: '📈', path: 'estadisticas' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙️', path: 'ajustes' },
];

const PanelProductor: React.FC = () => {
  return (
    <DashboardShell
      title="Panel Productor"
      menuItems={menuItems}
      basePath="/panel/productor"
    />
  );
};

export default PanelProductor;
