/**
 * Ajustes - Panel de configuración unificado
 * Muestra secciones según el rol del usuario autenticado
 *
 * Secciones:
 * - Todos:        Perfil | Seguridad | Notificaciones | Apariencia
 * - Productor:    + Configuración de campo/negocio
 * - Admin/Super:  + Configuración del sistema
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDarkMode } from '@/contexts/DarkModeContext';
import { apiClient } from '@/services';
import {
  User, Lock, Bell, Palette, Settings, Store, Shield,
  Save, Eye, EyeOff, Trash2, AlertTriangle, CheckCircle,
  Mail, Phone, MapPin, Building
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────
type Tab = 'perfil' | 'seguridad' | 'notificaciones' | 'apariencia' | 'negocio' | 'sistema';

interface NotifSettings {
  pedidos: boolean;
  visitas: boolean;
  ofertas: boolean;
  sistema: boolean;
  email: boolean;
  push: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const getToken = (): string | null => {
  try {
    const stored = localStorage.getItem('auth_tokens');
    if (!stored) return null;
    return JSON.parse(stored)?.access ?? null;
  } catch { return null; }
};

const Alert: React.FC<{ type: 'error' | 'success'; msg: string }> = ({ type, msg }) => (
  <div className={`flex items-center gap-2 p-3 rounded-lg text-sm mb-4 ${type === 'error'
    ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
    : 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800'
    }`}>
    {type === 'error' ? <AlertTriangle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle className="w-4 h-4 flex-shrink-0" />}
    {msg}
  </div>
);

const SectionCard: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden mb-5 shadow-sm">
    <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center gap-2 bg-gray-50 dark:bg-gray-750">
      <span className="text-green-600 dark:text-green-400">{icon}</span>
      <h3 className="font-semibold text-gray-800 dark:text-white text-sm">{title}</h3>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

const InputField: React.FC<{
  label: string; id: string; type?: string; value: string;
  onChange: (v: string) => void; placeholder?: string; icon?: React.ReactNode;
  readOnly?: boolean;
}> = ({ label, id, type = 'text', value, onChange, placeholder, icon, readOnly }) => (
  <div className="mb-4">
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
    <div className="relative">
      {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">{icon}</span>}
      <input
        id={id}
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        className={`
          w-full ${icon ? 'pl-10' : 'pl-4'} pr-4 py-2.5 border rounded-lg text-sm transition-all
          bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600
          text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500
          focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent
          ${readOnly ? 'bg-gray-50 dark:bg-gray-600 cursor-not-allowed opacity-70' : ''}
        `}
      />
    </div>
  </div>
);

const Toggle: React.FC<{ label: string; desc?: string; checked: boolean; onChange: () => void }> = ({ label, desc, checked, onChange }) => (
  <div className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-700 last:border-0">
    <div>
      <p className="text-sm font-medium text-gray-800 dark:text-white">{label}</p>
      {desc && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{desc}</p>}
    </div>
    <button
      onClick={onChange}
      className={`relative inline-flex w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${checked ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
      role="switch"
      aria-checked={checked}
    >
      <span className={`inline-block w-5 h-5 bg-white rounded-full shadow transform transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0.5'} mt-0.5`} />
    </button>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
const Ajustes: React.FC = () => {
  const { user, logout } = useAuth();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const navigate = useNavigate();
  const token = getToken();

  const [activeTab, setActiveTab] = useState<Tab>('perfil');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Perfil
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');

  // Seguridad
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Notificaciones
  const [notif, setNotif] = useState<NotifSettings>({
    pedidos: true,
    visitas: true,
    ofertas: false,
    sistema: true,
    email: true,
    push: false,
  });

  // Negocio (productor)
  const [nombreNegocio, setNombreNegocio] = useState('');
  const [descripcionNegocio, setDescripcionNegocio] = useState('');
  const [ubicacionNegocio, setUbicacionNegocio] = useState('');

  // Cargar info del usuario
  useEffect(() => {
    if (!token) { navigate('/login'); return; }
    apiClient.get('/auth/userinfo/')
      .then((data: any) => {
        setUsername(data.username ?? '');
        setEmail(data.email ?? '');
        setTelefono(data.telefono ?? '');
        setDireccion(data.direccion ?? '');
      })
      .catch(() => setFeedback({ type: 'error', msg: 'No se pudo cargar la información del perfil.' }));
  }, [token, navigate]);

  // Limpiar feedback después de 4 segundos
  useEffect(() => {
    if (feedback) {
      const t = setTimeout(() => setFeedback(null), 4000);
      return () => clearTimeout(t);
    }
  }, [feedback]);

  const showFeedback = (type: 'error' | 'success', msg: string) => setFeedback({ type, msg });

  // ── HANDLERS ──────────────────────────────────────────────────────────────

  const handleSavePerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.put('/auth/ajustes-usuario/', { username, email, telefono, direccion });
      showFeedback('success', 'Perfil actualizado correctamente.');
    } catch {
      showFeedback('error', 'No se pudo guardar el perfil.');
    } finally { setSaving(false); }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) { showFeedback('error', 'Las contraseñas no coinciden.'); return; }
    if (newPass.length < 6) { showFeedback('error', 'La contraseña debe tener al menos 6 caracteres.'); return; }
    setSaving(true);
    try {
      await apiClient.post('/auth/password/change/', {
        old_password: currentPass, new_password1: newPass, new_password2: confirmPass
      });
      showFeedback('success', 'Contraseña cambiada exitosamente.');
      setCurrentPass(''); setNewPass(''); setConfirmPass('');
    } catch {
      showFeedback('error', 'Error al cambiar la contraseña. Revisa la contraseña actual.');
    } finally { setSaving(false); }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiClient.delete('/auth/user/');
      await apiClient.logout();
      navigate('/');
    } catch {
      showFeedback('error', 'No se pudo eliminar la cuenta. Intenta más tarde.');
      setShowDeleteModal(false);
    }
  };

  // ── TABS DEFINITION ────────────────────────────────────────────────────────
  const rol = user?.rol ?? 'cliente';

  const tabs: { id: Tab; label: string; icon: React.ReactNode; roles?: string[] }[] = (
    [
      { id: 'perfil' as Tab, label: 'Mi Perfil', icon: <User className="w-4 h-4" /> },
      { id: 'seguridad' as Tab, label: 'Seguridad', icon: <Lock className="w-4 h-4" /> },
      { id: 'notificaciones' as Tab, label: 'Notificaciones', icon: <Bell className="w-4 h-4" /> },
      { id: 'apariencia' as Tab, label: 'Apariencia', icon: <Palette className="w-4 h-4" /> },
      { id: 'negocio' as Tab, label: 'Mi Negocio', icon: <Store className="w-4 h-4" />, roles: ['productor'] },
      { id: 'sistema' as Tab, label: 'Sistema', icon: <Shield className="w-4 h-4" />, roles: ['admin', 'superuser'] },
    ] as { id: Tab; label: string; icon: React.ReactNode; roles?: string[] }[]
  ).filter(t => !t.roles || t.roles.includes(rol));

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-green-600" />
          Configuración
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Personaliza tu experiencia en Agrotour
          {user && <span className="ml-1 capitalize text-green-600 dark:text-green-400 font-medium">· {rol}</span>}
        </p>
      </div>

      {/* Feedback global */}
      {feedback && <Alert type={feedback.type} msg={feedback.msg} />}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-6 bg-gray-100 dark:bg-gray-800 p-1.5 rounded-xl">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center sm:flex-none ${activeTab === tab.id
              ? 'bg-white dark:bg-gray-700 text-green-700 dark:text-green-400 shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ── TAB: PERFIL ─────────────────────────────────────────────────────── */}
      {activeTab === 'perfil' && (
        <form onSubmit={handleSavePerfil}>
          <SectionCard title="Información Personal" icon={<User className="w-4 h-4" />}>
            <InputField label="Nombre de usuario" id="username" value={username}
              onChange={setUsername} placeholder="Tu nombre de usuario" icon={<User className="w-4 h-4" />} />
            <InputField label="Correo electrónico" id="email" type="email" value={email}
              onChange={setEmail} placeholder="tu@email.com" icon={<Mail className="w-4 h-4" />} />
            <InputField label="Teléfono (opcional)" id="telefono" value={telefono}
              onChange={setTelefono} placeholder="+56 9 XXXX XXXX" icon={<Phone className="w-4 h-4" />} />
            {rol === 'cliente' && (
              <InputField label="Dirección de envío" id="direccion" value={direccion}
                onChange={setDireccion} placeholder="Tu dirección principal" icon={<MapPin className="w-4 h-4" />} />
            )}
            <InputField label="Rol de cuenta" id="rol" value={rol} onChange={() => { }}
              readOnly icon={<Shield className="w-4 h-4" />} />
          </SectionCard>

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-lg transition-all"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </form>
      )}

      {/* ── TAB: SEGURIDAD ──────────────────────────────────────────────────── */}
      {activeTab === 'seguridad' && (
        <>
          <SectionCard title="Cambiar Contraseña" icon={<Lock className="w-4 h-4" />}>
            <form onSubmit={handleChangePassword}>
              <div className="relative mb-4">
                <label htmlFor="currentPass" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Contraseña actual
                </label>
                <div className="relative">
                  <input
                    id="currentPass"
                    type={showPass ? 'text' : 'password'}
                    value={currentPass}
                    onChange={e => setCurrentPass(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-4 pr-10 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <InputField label="Nueva contraseña" id="newPass" type={showPass ? 'text' : 'password'}
                value={newPass} onChange={setNewPass} placeholder="Mínimo 6 caracteres" />
              <InputField label="Confirmar contraseña" id="confirmPass" type={showPass ? 'text' : 'password'}
                value={confirmPass} onChange={setConfirmPass} placeholder="Repite la contraseña" />
              <button type="submit" disabled={saving}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-lg transition-all text-sm">
                <Lock className="w-4 h-4" />
                {saving ? 'Cambiando...' : 'Cambiar Contraseña'}
              </button>
            </form>
          </SectionCard>

          <SectionCard title="Zona Peligrosa" icon={<Trash2 className="w-4 h-4 text-red-500" />}>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Al eliminar tu cuenta, perderás permanentemente todos tus datos, historial de pedidos y configuraciones.
              Esta acción <strong>no se puede deshacer</strong>.
            </p>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-4 rounded-lg transition-all text-sm"
            >
              <Trash2 className="w-4 h-4" />
              Eliminar mi Cuenta
            </button>
          </SectionCard>

          {/* Modal confirmación */}
          {showDeleteModal && (
            <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4">
              <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
                <div className="text-center mb-4">
                  <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">¿Eliminar cuenta?</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                    Esta acción es irreversible. Se eliminarán todos tus datos.
                  </p>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowDeleteModal(false)}
                    className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all">
                    Cancelar
                  </button>
                  <button onClick={handleDeleteAccount}
                    className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 rounded-lg text-sm font-bold text-white transition-all">
                    Sí, eliminar
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── TAB: NOTIFICACIONES ─────────────────────────────────────────────── */}
      {activeTab === 'notificaciones' && (
        <>
          <SectionCard title="Alertas de Actividad" icon={<Bell className="w-4 h-4" />}>
            <Toggle label="Pedidos y Órdenes" desc="Cuando tu pedido cambie de estado"
              checked={notif.pedidos} onChange={() => setNotif(p => ({ ...p, pedidos: !p.pedidos }))} />
            <Toggle label="Visitas Guiadas" desc="Confirmaciones y recordatorios de visitas"
              checked={notif.visitas} onChange={() => setNotif(p => ({ ...p, visitas: !p.visitas }))} />
            {rol !== 'admin' && (
              <Toggle label="Ofertas y Descuentos" desc="Promociones y cupones disponibles"
                checked={notif.ofertas} onChange={() => setNotif(p => ({ ...p, ofertas: !p.ofertas }))} />
            )}
            <Toggle label="Avisos del Sistema" desc="Actualizaciones importantes de la plataforma"
              checked={notif.sistema} onChange={() => setNotif(p => ({ ...p, sistema: !p.sistema }))} />
            {(rol === 'productor') && (
              <Toggle label="Nuevas Ventas" desc="Cuando recibas un nuevo pedido"
                checked={notif.pedidos} onChange={() => setNotif(p => ({ ...p, pedidos: !p.pedidos }))} />
            )}
          </SectionCard>

          <SectionCard title="Canales de Notificación" icon={<Bell className="w-4 h-4" />}>
            <Toggle label="Correo Electrónico" desc={`Notificaciones a ${email || 'tu email'}`}
              checked={notif.email} onChange={() => setNotif(p => ({ ...p, email: !p.email }))} />
            <Toggle label="Notificaciones Push" desc="Notificaciones en el navegador (requiere permiso)"
              checked={notif.push} onChange={() => setNotif(p => ({ ...p, push: !p.push }))} />
          </SectionCard>

          <button
            onClick={() => showFeedback('success', 'Preferencias de notificación guardadas.')}
            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-all"
          >
            <Save className="w-4 h-4" /> Guardar Preferencias
          </button>
        </>
      )}

      {/* ── TAB: APARIENCIA ─────────────────────────────────────────────────── */}
      {activeTab === 'apariencia' && (
        <SectionCard title="Personalización Visual" icon={<Palette className="w-4 h-4" />}>
          <div className="space-y-5">
            {/* Dark Mode Toggle grande */}
            <div className="flex items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{isDarkMode ? '🌙' : '☀️'}</span>
                <div>
                  <p className="font-semibold text-gray-800 dark:text-white text-sm">
                    Modo {isDarkMode ? 'Oscuro' : 'Claro'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {isDarkMode ? 'Tema oscuro activo, ideal para ambientes tenues.' : 'Tema claro activo, mayor legibilidad con luz natural.'}
                  </p>
                </div>
              </div>
              <button
                onClick={toggleDarkMode}
                className={`relative inline-flex w-14 h-7 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${isDarkMode ? 'bg-blue-600' : 'bg-gray-300'}`}
                role="switch"
                aria-checked={isDarkMode}
              >
                <span className={`inline-block w-6 h-6 bg-white rounded-full shadow-md transform transition-transform duration-300 flex items-center justify-center text-xs mt-0.5 ${isDarkMode ? 'translate-x-7' : 'translate-x-0.5'}`}>
                  {isDarkMode ? '🌙' : '☀️'}
                </span>
              </button>
            </div>

            {/* Idioma */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Idioma</label>
              <select className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500">
                <option value="es">🇨🇱 Español (Chile)</option>
                <option value="en">🇺🇸 English</option>
              </select>
            </div>

            {/* Densidad */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Densidad de la interfaz</label>
              <div className="grid grid-cols-3 gap-2">
                {['Compacta', 'Normal', 'Amplia'].map(d => (
                  <button key={d} className={`py-2 border rounded-lg text-sm font-medium transition-all ${d === 'Normal' ? 'border-green-500 text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20' : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-green-400'}`}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>
      )}

      {/* ── TAB: NEGOCIO (solo productor) ───────────────────────────────────── */}
      {activeTab === 'negocio' && rol === 'productor' && (
        <form onSubmit={e => { e.preventDefault(); showFeedback('success', 'Datos del negocio guardados.'); }}>
          <SectionCard title="Información del Negocio" icon={<Store className="w-4 h-4" />}>
            <InputField label="Nombre del negocio / campo" id="nombreNegocio" value={nombreNegocio}
              onChange={setNombreNegocio} placeholder="Ej: Granja El Roble" icon={<Building className="w-4 h-4" />} />
            <div className="mb-4">
              <label htmlFor="descripcion" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Descripción del negocio
              </label>
              <textarea
                id="descripcion"
                value={descripcionNegocio}
                onChange={e => setDescripcionNegocio(e.target.value)}
                rows={3}
                placeholder="Cuéntanos sobre tu campo o negocio..."
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
              />
            </div>
            <InputField label="Ubicación del campo" id="ubicacion" value={ubicacionNegocio}
              onChange={setUbicacionNegocio} placeholder="Región, Comuna" icon={<MapPin className="w-4 h-4" />} />
          </SectionCard>

          <SectionCard title="Configuración de Ventas" icon={<Settings className="w-4 h-4" />}>
            <Toggle label="Aceptar pedidos automáticamente" desc="Los pedidos se confirman sin aprobación manual"
              checked={true} onChange={() => { }} />
            <Toggle label="Mostrar en mapa de productores" desc="Tu ubicación aparece en el mapa público"
              checked={true} onChange={() => { }} />
            <Toggle label="Permitir visitas guiadas" desc="Los clientes pueden agendar visitas a tu campo"
              checked={true} onChange={() => { }} />
          </SectionCard>

          <button type="submit"
            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-all">
            <Save className="w-4 h-4" /> Guardar Configuración
          </button>
        </form>
      )}

      {/* ── TAB: SISTEMA (admin/superuser) ──────────────────────────────────── */}
      {activeTab === 'sistema' && (rol === 'admin' || rol === 'superuser') && (
        <>
          <SectionCard title="Estado del Sistema" icon={<Shield className="w-4 h-4" />}>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Backend API', status: '✅ Activo', color: 'text-green-600' },
                { label: 'Base de Datos', status: '✅ Activo', color: 'text-green-600' },
                { label: 'WebSockets', status: '🟡 Local', color: 'text-yellow-600' },
                { label: 'Redis Cache', status: '⚪ Inactivo', color: 'text-gray-500' },
              ].map(item => (
                <div key={item.label} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700">
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.label}</p>
                  <p className={`text-sm font-semibold mt-0.5 ${item.color}`}>{item.status}</p>
                </div>
              ))}
            </div>
          </SectionCard>

          {rol === 'superuser' && (
            <SectionCard title="Feature Flags" icon={<Settings className="w-4 h-4" />}>
              <Toggle label="Modo Mantenimiento" desc="Bloquea acceso al público mientras se realizan cambios"
                checked={false} onChange={() => { }} />
              <Toggle label="Registro abierto" desc="Permite que cualquier persona cree una cuenta"
                checked={true} onChange={() => { }} />
              <Toggle label="Pagos habilitados (Stripe)" desc="Activa o desactiva el flujo de pagos"
                checked={false} onChange={() => { }} />
              <Toggle label="Notificaciones push (FCM)" desc="Envío de push notifications a dispositivos"
                checked={false} onChange={() => { }} />
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
};

export default Ajustes;
