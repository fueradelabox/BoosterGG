
import React, { useState, useMemo, useEffect } from 'react';
import { UserProfile, PlatformSettings, MockUserCredentials } from '../types';
import RoleBadge from '../components/RoleBadge';
import {
  UsersIcon,
  InfoIconPhosphor,
  BriefcaseIcon,
  UserCircleIcon,
  AlertTriangleIcon,
} from '../components/icons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiService } from '../services/apiService.config';

const initialUserForm: MockUserCredentials = {
  username: '',
  name: '',
  email: '',
  role: 'Shipper',
  companyName: '',
  status: 'Active',
};

const SettingsPage: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<string>('profile');

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [userFormData, setUserFormData] = useState<MockUserCredentials>(initialUserForm);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteConfirmUserId, setDeleteConfirmUserId] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      if (currentUser?.role === 'Admin') {
        const [usersRes, settingsRes] = await Promise.all([
          apiService.getUsers(),
          apiService.getData<PlatformSettings>('settings')
        ]);
        if (usersRes.success) setUsersList(usersRes.data!);
        if (settingsRes.success) setPlatformSettings(settingsRes.data!);
      } else {
        const settingsRes = await apiService.getData<PlatformSettings>('settings');
        if (settingsRes.success) setPlatformSettings(settingsRes.data!);
      }
      setIsLoading(false);
    };
    loadData();
  }, [currentUser]);

  const cardBaseStyle = "bg-[#1a1f25] border border-[#40474f] shadow-lg rounded-xl p-4 sm:p-6 text-white";
  const inputStyle = "mt-1 block w-full px-3 py-2 border border-[#40474f] rounded-md shadow-sm focus:outline-none focus:ring-[#3f7fbf] focus:border-[#3f7fbf] sm:text-sm bg-[#1f2328] text-white placeholder-[#a2abb3]/70";
  const labelStyle = "block text-sm font-medium text-[#a2abb3]";
  const buttonPrimaryStyle = "w-full sm:w-auto bg-[#3f7fbf] hover:bg-[#3f7fbf]/80 text-white font-semibold py-2.5 px-4 rounded-xl shadow-md transition duration-150 disabled:opacity-60 flex items-center justify-center mobile-tap-target";
  const buttonSecondaryStyle = "w-full sm:w-auto bg-[#2c3035] hover:bg-[#40474f] text-white font-semibold py-2.5 px-4 rounded-xl shadow-md transition duration-150 disabled:opacity-60 flex items-center justify-center mobile-tap-target";

  const adminTabs = [
    { id: 'users', label: 'Gestión de Usuarios', icon: UsersIcon },
    { id: 'general', label: 'Info. Plataforma', icon: InfoIconPhosphor },
  ];
  const userTabs = [
    { id: 'profile', label: 'Mi Perfil', icon: UserCircleIcon },
    { id: 'tools', label: 'Herramientas Colab.', icon: BriefcaseIcon },
  ];
  const tabItems = currentUser?.role === 'Admin' ? adminTabs : userTabs;

  useEffect(() => {
    setActiveTab(currentUser?.role === 'Admin' ? 'users' : 'profile');
  }, [currentUser]);

  const handleOpenUserModal = (user: UserProfile | null = null) => {
    if (user) {
      setEditingUser(user);
      setUserFormData({ ...user, username: user.id, password: '' });
    } else {
      setEditingUser(null);
      setUserFormData({ ...initialUserForm, username: `newuser_${Math.random().toString(36).substring(2, 9)}` });
    }
    setIsUserModalOpen(true);
  };

  const handleCloseUserModal = () => setIsUserModalOpen(false);

  const handleUserFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setUserFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveUser = async () => {
    const { username, name, email, role, companyName, password } = userFormData;
    if (!username || !name || !email || !role || !companyName) {
      addToast("Complete los campos obligatorios.", 'error');
      return;
    }
    if (!editingUser && (!password || password.length < 8)) {
      addToast("La contraseña es obligatoria (mín. 8 caracteres) para nuevos usuarios.", 'error');
      return;
    }

    if (editingUser) {
      const res = await apiService.updateUser({ ...editingUser, ...userFormData });
      if (res.success) {
        setUsersList(prev => prev.map(u => u.id === editingUser.id ? res.data! : u));
        addToast("Usuario actualizado correctamente.", 'success');
      } else {
        addToast(res.message || "Error al actualizar.", 'error');
      }
    } else {
      const res = await apiService.register(userFormData);
      if (res.success) {
        setUsersList(prev => [...prev, res.data!]);
        addToast("Usuario creado correctamente.", 'success');
      } else {
        addToast(res.message || "Error al crear.", 'error');
      }
    }
    handleCloseUserModal();
  };

  const handleDeleteUser = (userId: string) => {
    if (userId === currentUser?.id) {
      addToast("No puedes eliminar tu propia cuenta.", "error");
      return;
    }
    // Open custom confirmation modal instead of window.confirm
    setDeleteConfirmUserId(userId);
  };

  const confirmDeleteUser = async () => {
    if (!deleteConfirmUserId) return;

    try {
      console.log('🗑️ Attempting to delete user:', deleteConfirmUserId);
      const res = await apiService.deleteUser(deleteConfirmUserId);
      console.log('🗑️ Delete response:', res);
      if (res.success) {
        setUsersList(prev => prev.filter(u => u.id !== deleteConfirmUserId));
        addToast("Usuario eliminado exitosamente.", "success");
      } else {
        console.error('🗑️ Delete failed:', res.message);
        addToast(res.message || "Error al eliminar usuario.", "error");
      }
    } catch (error) {
      console.error('🗑️ Network error deleting user:', error);
      addToast("Error de red al eliminar usuario. Revise la consola.", "error");
    }
    setDeleteConfirmUserId(null);
  };

  const handleApproveUser = async (userId: string) => {
    try {
      // Get auth token from localStorage (stored as JSON object { token, user })
      const authDataStr = localStorage.getItem('smartCargoApp_authToken');
      let bearerToken: string | null = null;

      if (authDataStr) {
        try {
          const authData = JSON.parse(authDataStr);
          bearerToken = authData?.token || null;
        } catch {
          // Not JSON, use as-is
          bearerToken = authDataStr;
        }
      }

      if (!bearerToken) {
        addToast("No se encontró token de autenticación. Por favor inicie sesión nuevamente.", "error");
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'}/api/users/${userId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'ACTIVE' }),
      });
      const data = await response.json();
      if (data.success) {
        setUsersList(prev => prev.map(u => u.id === userId ? { ...u, status: 'Active' } : u));
        addToast("Usuario aprobado exitosamente.", "success");
      } else {
        addToast(data.message || "Error al aprobar usuario.", "error");
      }
    } catch (error) {
      console.error('Error approving user:', error);
      addToast("Error de red al aprobar usuario.", "error");
    }
  };

  const filteredUsers = useMemo(() => usersList.filter(user =>
    Object.values(user).some(value =>
      String(value).toLowerCase().includes(searchTerm.toLowerCase())
    )
  ), [usersList, searchTerm]);

  if (isLoading || !platformSettings) return <div className="text-center p-10">Cargando configuración...</div>;

  const renderUserManagement = () => (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
        <input
          type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar usuarios..." className={`${inputStyle} w-full sm:w-2/3 lg:w-1/2 text-sm`}
        />
        <button onClick={() => handleOpenUserModal(null)} className={buttonPrimaryStyle}>
          Crear Usuario
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUsers.map(user => (
          <div key={user.id} className="bg-[#1f2328] p-4 rounded-xl border border-[#40474f] shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between">
                <img src={user.avatarUrl} alt={user.name} className="w-10 h-10 rounded-full mr-3" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-semibold text-indigo-300 truncate">{user.name}</h3>
                  <p className="text-xs text-[#a2abb3] truncate">{user.email}</p>
                </div>
                <span className={`px-2 py-0.5 text-xs rounded-full ${user.status === 'Active' ? 'bg-green-500/20 text-green-300' : user.status === 'Inactive' ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/20 text-yellow-300'}`}>
                  {user.status}
                </span>
              </div>
              <p className="text-xs text-[#a2abb3]/80 mt-1.5">{user.companyName} - {user.role}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => handleOpenUserModal(user)} className={`${buttonSecondaryStyle} !text-xs !py-1.5 flex-1`}>Editar</button>
              {((user.status as string) === 'PENDING_APPROVAL') && (
                <button onClick={() => handleApproveUser(user.id)} className={`${buttonSecondaryStyle} !bg-green-700 hover:!bg-green-600 !text-xs !py-1.5 flex-1`}>Aprobar</button>
              )}
              <button onClick={() => handleDeleteUser(user.id)} className={`${buttonSecondaryStyle} !bg-red-800 hover:!bg-red-700 !text-xs !py-1.5 flex-1`} disabled={user.id === currentUser?.id}>Eliminar</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );



  const renderProfile = () => {
    if (!currentUser) return null;
    return (
      <div className="space-y-6 max-w-2xl">
        <h3 className="text-lg font-medium text-white mb-4">Información de Perfil</h3>
        <div className="grid grid-cols-1 gap-y-4 gap-x-4">
          <div><label className={labelStyle}>Nombre Completo</label><div className={inputStyle}>{currentUser.name}</div></div>
          <div><label className={labelStyle}>Correo Electrónico</label><div className={inputStyle}>{currentUser.email}</div></div>
          <div><label className={labelStyle}>Empresa</label><div className={inputStyle}>{currentUser.companyName}</div></div>
          <div>
            <label className={labelStyle}>Rol</label>
            <div className="mt-1"><RoleBadge role={currentUser.role} /></div>
          </div>
          <div><label className={labelStyle}>ID de Usuario</label><div className="text-xs text-[#a2abb3] mt-1 font-mono">{currentUser.id}</div></div>
        </div>
        <div className="pt-4 border-t border-[#40474f]">
          <button className={buttonSecondaryStyle} disabled>
            Cambiar Contraseña
          </button>
          <p className="text-xs text-[#a2abb3] mt-2">Para modificar estos datos, contacte al administrador.</p>
        </div>
      </div>
    );
  };

  const renderTools = () => (
    <div className="text-center py-12">
      <BriefcaseIcon className="mx-auto h-12 w-12 text-[#40474f]" />
      <h3 className="mt-2 text-sm font-medium text-white">Próximamente</h3>
      <p className="mt-1 text-sm text-[#a2abb3]">Las herramientas de colaboración estarán disponibles en la próxima actualización.</p>
    </div>
  );

  return (
    <div className={cardBaseStyle}>
      <div className="mb-6 border-b border-[#40474f]">
        <nav className="-mb-px flex flex-wrap gap-x-4 gap-y-2" aria-label="Tabs">
          {tabItems.map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap pb-3 px-1 border-b-2 font-medium text-sm mobile-tap-target flex items-center gap-2 ${activeTab === tab.id ? 'border-blue-500 text-blue-400' : 'border-transparent text-[#a2abb3] hover:text-white hover:border-gray-500'}`}>
              <tab.icon className={`h-5 w-5 ${activeTab === tab.id ? 'text-blue-400' : 'text-[#a2abb3]'}`} /> {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div>
        {activeTab === 'users' && renderUserManagement()}
        {activeTab === 'profile' && renderProfile()}
        {activeTab === 'tools' && renderTools()}
        {activeTab === 'general' && (
          <div className="space-y-6">
            <h3 className="text-lg font-medium text-white mb-4">Información de la Plataforma</h3>

            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className={labelStyle}>Nombre Plataforma</label><div className={inputStyle}>{platformSettings.platformName}</div></div>
              <div><label className={labelStyle}>Versión</label><div className={`${inputStyle} flex items-center gap-2`}><span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400">v{platformSettings.platformVersion}</span></div></div>
              <div><label className={labelStyle}>Contacto Soporte</label><div className={inputStyle}>{platformSettings.adminContactEmail}</div></div>
              <div><label className={labelStyle}>Moneda Principal</label><div className={inputStyle}>{platformSettings.mainCurrency === 'CLP' ? 'CLP (Peso Chileno)' : platformSettings.mainCurrency}</div></div>
            </div>

            {/* Technical Info */}
            <div className="border-t border-[#40474f] pt-4">
              <h4 className="text-md font-medium text-white mb-3">Información Técnica</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelStyle}>Entorno</label><div className={inputStyle}>Producción (GCP Cloud Run)</div></div>
                <div><label className={labelStyle}>Región</label><div className={inputStyle}>southamerica-west1 (Santiago, Chile 🇨🇱)</div></div>
                <div><label className={labelStyle}>Base de Datos</label><div className={inputStyle}>PostgreSQL (Supabase)</div></div>
                <div><label className={labelStyle}>CDN / Frontend</label><div className={inputStyle}>Cloud Storage + Cloud CDN</div></div>
              </div>
            </div>

            {/* Compliance & Links */}
            <div className="border-t border-[#40474f] pt-4">
              <h4 className="text-md font-medium text-white mb-3">Documentación y Cumplimiento</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelStyle}>Política de Privacidad</label><a href={platformSettings.privacyPolicyLink} className={`${inputStyle} text-blue-400 hover:underline block`}>Ver documento →</a></div>
                <div><label className={labelStyle}>Términos de Servicio</label><a href={platformSettings.termsOfServiceLink} className={`${inputStyle} text-blue-400 hover:underline block`}>Ver documento →</a></div>
                <div><label className={labelStyle}>Última Mantención</label><div className={inputStyle}>{platformSettings.lastMaintenanceDate}</div></div>
                <div><label className={labelStyle}>Unidades</label><div className={inputStyle}>Peso: {platformSettings.weightUnit} | Volumen: {platformSettings.volumeUnit === 'm3' ? 'm³' : platformSettings.volumeUnit}</div></div>
              </div>
            </div>

            {/* Carbon Region Badge */}
            <div className="border-t border-[#40474f] pt-4">
              <div className="bg-green-900/20 border border-green-500/30 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🌱</span>
                  <div>
                    <p className="text-green-400 font-medium">Región de Bajo Carbono</p>
                    <p className="text-sm text-[#a2abb3]">Esta plataforma opera desde Santiago, Chile - una región con energía renovable certificada por Google Cloud.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={handleCloseUserModal}>
          <div className={`${cardBaseStyle} w-full max-w-lg max-h-[90vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-semibold text-white">{editingUser ? 'Editar Usuario' : 'Crear Usuario'}</h2>
            <div className="space-y-4 text-sm mt-4">
              <div><label htmlFor="user-name" className={labelStyle}>Nombre:</label><input id="user-name" type="text" name="name" value={userFormData.name} onChange={handleUserFormChange} className={inputStyle} /></div>
              <div><label htmlFor="user-username" className={labelStyle}>ID/Username:</label><input id="user-username" type="text" name="username" value={userFormData.username} onChange={handleUserFormChange} className={inputStyle} disabled={!!editingUser} /></div>
              {!editingUser && (<div><label htmlFor="user-password" className={labelStyle}>Contraseña:</label><input id="user-password" type="password" name="password" value={userFormData.password || ''} onChange={handleUserFormChange} className={inputStyle} /></div>)}
              <div><label htmlFor="user-email" className={labelStyle}>Email:</label><input id="user-email" type="email" name="email" value={userFormData.email} onChange={handleUserFormChange} className={inputStyle} /></div>
              <div><label htmlFor="user-company" className={labelStyle}>Compañía:</label><input id="user-company" type="text" name="companyName" value={userFormData.companyName} onChange={handleUserFormChange} className={inputStyle} /></div>
              <div><label htmlFor="user-role" className={labelStyle}>Rol:</label>
                <select id="user-role" name="role" value={userFormData.role} onChange={handleUserFormChange} className={inputStyle} aria-label="Seleccionar rol de usuario">
                  <option value="Shipper">Shipper</option><option value="Carrier">Carrier</option><option value="Admin">Admin</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex flex-col sm:flex-row justify-end gap-3">
              <button onClick={handleCloseUserModal} className={buttonSecondaryStyle}>Cancelar</button>
              <button onClick={handleSaveUser} className={buttonPrimaryStyle}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setDeleteConfirmUserId(null)}>
          <div className={`${cardBaseStyle} w-full max-w-md`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-500/20 rounded-full">
                <AlertTriangleIcon className="w-6 h-6 text-red-400" />
              </div>
              <h2 className="text-xl font-semibold text-white">Confirmar Eliminación</h2>
            </div>
            <p className="text-[#a2abb3] mb-6">
              ¿Estás seguro de que quieres eliminar este usuario? Esta acción es irreversible.
            </p>
            <div className="flex flex-col sm:flex-row justify-end gap-3">
              <button onClick={() => setDeleteConfirmUserId(null)} className={buttonSecondaryStyle}>Cancelar</button>
              <button onClick={confirmDeleteUser} className={`${buttonSecondaryStyle} !bg-red-600 hover:!bg-red-500`}>Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
