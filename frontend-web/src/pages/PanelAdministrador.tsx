import React from 'react';
import { DashboardShell, MenuItem } from '@/components/layouts/DashboardShell';

const menuItems: MenuItem[] = [
  { id: 'dashboard', label: 'Panel Principal', icon: '📊', path: '/panel/admin' },
  { id: 'users', label: 'Gestionar Usuarios', icon: '👥', path: 'users' },
  { id: 'orders', label: 'Órdenes', icon: '📦', path: 'orders' },
  { id: 'disputes', label: 'Disputas', icon: '⚠️', path: 'disputes' },
  { id: 'settings', label: 'Configuración', icon: '⚙️', path: 'settings' },
];

const AdminPanel: React.FC = () => {
  return (
    <DashboardShell
      title="Panel Administrador"
      menuItems={menuItems}
      basePath="/panel/admin"
    />
  );
};

export default AdminPanel;