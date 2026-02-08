import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { APP_CONFIG, getCurrentYear, getNextYear, getYearRange } from '../config/app.config';

const ICON_OPTIONS = [
  { value: '📊', label: 'Dashboard', category: 'general' },
  { value: '📈', label: 'Chart', category: 'general' },
  { value: '📉', label: 'Trending Down', category: 'general' },
  { value: '📁', label: 'Folder', category: 'general' },
  { value: '📄', label: 'Document', category: 'general' },
  { value: '📋', label: 'Clipboard', category: 'general' },
  { value: '📝', label: 'Memo', category: 'general' },
  { value: '📑', label: 'Bookmark', category: 'general' },
  { value: '🗂️', label: 'Card Index', category: 'general' },
  { value: '📓', label: 'Notebook', category: 'general' },
  { value: '📊', label: 'Excel Style', category: 'office' },
  { value: '📗', label: 'Excel Green', category: 'office' },
  { value: '📘', label: 'Word Blue', category: 'office' },
  { value: '📙', label: 'PowerPoint Orange', category: 'office' },
  { value: '📕', label: 'PDF Red', category: 'office' },
  { value: '💼', label: 'Briefcase', category: 'business' },
  { value: '🏢', label: 'Office Building', category: 'business' },
  { value: '📞', label: 'Phone', category: 'business' },
  { value: '📧', label: 'Email', category: 'business' },
  { value: '🔔', label: 'Bell', category: 'business' },
  { value: '⭐', label: 'Star', category: 'special' },
  { value: '🎯', label: 'Target', category: 'special' },
  { value: '🚀', label: 'Rocket', category: 'special' },
  { value: '💎', label: 'Diamond', category: 'special' },
  { value: '🏆', label: 'Trophy', category: 'special' }
];

// Menggunakan konfigurasi dari app.config.js - Ganti tahun di config untuk update seluruh aplikasi!
const DEFAULT_FOLDERS = APP_CONFIG.DEFAULT_FOLDERS;

export default function Dashboard() {
  const router = useRouter();
  const [folders, setFolders] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [newPageName, setNewPageName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('📊');
  const [iconCategory, setIconCategory] = useState('all');
  const [pageType, setPageType] = useState('dashboard');
  const [itemType, setItemType] = useState('file');
  const [currentPath, setCurrentPath] = useState([]);
  
  // Configuration states
  const [hasDashboard, setHasDashboard] = useState(true);
  const [dashboardFields, setDashboardFields] = useState([]);
  const [entryFields, setEntryFields] = useState([]);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState('text');
  const [newFieldHint, setNewFieldHint] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [editMode, setEditMode] = useState('dashboard');
  
  // Dashboard feature toggles
  const [showCharts, setShowCharts] = useState(true);
  const [showEvidence, setShowEvidence] = useState(true);
  const [showRecentEntries, setShowRecentEntries] = useState(true);
  const [showMonitoring, setShowMonitoring] = useState(true);
  const [statusOptions, setStatusOptions] = useState('Pending, Done');
  
  // File upload toggle (works for both Simple & Dashboard)
  const [enableFileUpload, setEnableFileUpload] = useState(true);

  useEffect(() => {
    loadFolders();
  }, []);

  const loadFolders = async () => {
    try {
      // Load both folders and files from separate APIs
      const [foldersRes, filesRes] = await Promise.all([
        fetch('/api/folders'),
        fetch('/api/files')
      ]);
      
      let customItems = [];
      
      if (foldersRes.ok) {
        const foldersData = await foldersRes.json();
        customItems = [...customItems, ...foldersData];
      }
      
      if (filesRes.ok) {
        const filesData = await filesRes.json();
        customItems = [...customItems, ...filesData];
      }
      
      setFolders([...DEFAULT_FOLDERS, ...customItems]);
    } catch (error) {
      console.error('Error loading folders and files:', error);
      setFolders(DEFAULT_FOLDERS);
    }
  };

  const saveFolders = (newFolders) => {
    setFolders(newFolders);
  };

  const createNewPage = async () => {
    if (!newPageName.trim()) {
      alert('Mohon masukkan nama halaman');
      return;
    }

    // Generate URL-friendly route from page name
    const routeName = newPageName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    // Build full route with parent path
    const parentRoute = currentPath.map(p => p.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')).join('/');
    const route = parentRoute ? `${parentRoute}/${routeName}` : routeName;
    
    const pageId = Date.now().toString()

    // Prepare default fields jika user belum setup
    const defaultDashboardFields = [
      { id: 'total', name: 'Total Data', type: 'count', icon: '📊' },
      { id: 'pending', name: 'Pending', type: 'status-count', icon: '⏳', statusValue: 'Pending' },
      { id: 'completed', name: 'Completed', type: 'status-count', icon: '✅', statusValue: 'Done' }
    ]
    
    const defaultEntryFields = [
      { id: 'title', name: 'Judul', type: 'text', required: true },
      { id: 'description', name: 'Deskripsi', type: 'textarea', required: false },
      { id: 'status', name: 'Status', type: 'select', options: ['Pending', 'Done'], required: true },
      { id: 'date', name: 'Tanggal', type: 'date', required: false }
    ]

    const finalDashboardFields = dashboardFields.length > 0 ? dashboardFields : defaultDashboardFields
    const finalEntryFields = entryFields.length > 0 ? entryFields : defaultEntryFields

    const newPage = {
      id: pageId,
      name: newPageName.trim(),
      route: route,
      icon: selectedIcon,
      type: pageType,
      itemType: itemType, // 'folder' or 'file'
      parentPath: parentRoute, // Store parent route for nested structure (consistent with [...slug].js)
      parentName: currentPath.join('/'), // Store parent name for display
      ...(itemType === 'folder' ? {
        parentId: currentPath.length > 0 ? currentPath[currentPath.length - 1] : ''
      } : {
        folderId: currentPath.length > 0 ? currentPath[currentPath.length - 1] : ''
      }),
      config: {
        hasDashboard: itemType === 'file' ? hasDashboard : false,
        dashboardFields: finalDashboardFields,
        entryFields: finalEntryFields,
        // Dashboard feature settings - persisted for regeneration
        showCharts: showCharts,
        showEvidence: showEvidence,
        showRecentEntries: showRecentEntries,
        showMonitoring: showMonitoring,
        statusOptions: statusOptions.split(',').map(s => s.trim()).filter(s => s),
        enableFileUpload: enableFileUpload
      },
      createdAt: new Date().toISOString(),
      entries: []
    };

    try {
      // Use the appropriate API based on itemType
      const apiEndpoint = itemType === 'folder' ? '/api/folders' : '/api/files';
      
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPage)
      });

      if (res.ok) {
        // Generate physical page file and API for custom pages (only for files, not folders)
        if (itemType === 'file') {
          try {
            // Use different API based on pageType
            const apiEndpoint = pageType === 'dashboard' 
              ? '/api/generate-dashboard-simple' 
              : '/api/generate-custom-page';
            
            const generateRes = await fetch(apiEndpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pageId: pageId,
                pageName: newPageName.trim(),
                icon: selectedIcon,
                routeName: routeName,
                entryFields: finalEntryFields,
                dashboardFields: finalDashboardFields,
                hasDashboard: hasDashboard,
                pageType: pageType,
                // Dashboard feature toggles
                showCharts: showCharts,
                showEvidence: showEvidence,
                showRecentEntries: showRecentEntries,
                showMonitoring: showMonitoring,
                statusOptions: statusOptions.split(',').map(s => s.trim()).filter(s => s),
                // File upload toggle
                enableFileUpload: enableFileUpload
              })
            });
            
            if (generateRes.ok) {
              const result = await generateRes.json();
              console.log('✅ Generated files:', result.results);
              
              // Show success message with file details
              if (pageType === 'simple') {
                console.log(`📄 Page: pages/${routeName}.js`);
                console.log(`🔌 API: pages/api/custom-pages/${pageId}.js`);
              }
            } else {
              console.error('⚠️ File generation failed, but page created');
            }
          } catch (genError) {
            console.error('Error generating files:', genError);
            // Continue even if file generation fails
          }

          // Save config to config API
          try {
            await fetch(`/api/custom-pages/config?pageId=${pageId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                dashboardFields: finalDashboardFields,
                entryFields: finalEntryFields
              })
            });
          } catch (configError) {
            console.error('Error saving config:', configError);
          }
        }

        const updatedFolders = [...folders, newPage];
        setFolders(updatedFolders);
        
        setIsAddModalOpen(false);
        resetForm();
        
        // Navigate to the new page/folder route
        router.push(`/${route}`);
      } else {
        alert('Gagal membuat halaman baru');
      }
    } catch (error) {
      console.error('Error creating page:', error);
      alert('Terjadi kesalahan saat membuat halaman');
    }
  };

  const deleteFolder = async (folderId, itemType) => {
    const folder = folders.find(f => f.id === folderId);
    if (folder?.isDefault) {
      alert('Tidak dapat menghapus folder default');
      return;
    }

    if (!confirm('Apakah Anda yakin ingin menghapus halaman ini?')) return;

    try {
      // Use appropriate API based on item type
      const apiEndpoint = itemType === 'folder' ? '/api/folders' : '/api/files'
      const res = await fetch(`${apiEndpoint}?id=${folderId}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        const updatedFolders = folders.filter(f => f.id !== folderId);
        setFolders(updatedFolders);
        alert('Halaman berhasil dihapus!');
      } else {
        const error = await res.json();
        alert('Gagal menghapus halaman: ' + (error.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error deleting page:', error);
      alert('Terjadi kesalahan saat menghapus halaman');
    }
  };

  const openConfigModal = (folder) => {
    setSelectedFolder(folder);
    setHasDashboard(folder.config?.hasDashboard ?? true);
    setDashboardFields(folder.config?.dashboardFields || []);
    setEntryFields(folder.config?.entryFields || []);
    setIsConfigModalOpen(true);
  };

  const saveConfiguration = async () => {
    if (!selectedFolder) return;

    const updatedConfig = {
      ...selectedFolder.config,
      hasDashboard,
      dashboardFields,
      entryFields
    };

    try {
      // 1. Update config di files.json
      const res = await fetch(`/api/custom-pages/${selectedFolder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: updatedConfig })
      });

      if (!res.ok) {
        alert('Gagal menyimpan konfigurasi');
        return;
      }

      // 2. Regenerate page file dan API dengan config baru (untuk simple pages)
      if (selectedFolder.type === 'simple' || selectedFolder.type === 'dashboard' || selectedFolder.itemType === 'file') {
        try {
          // Build dashboardConfig from folder's existing config
          const dashboardConfig = {
            showCharts: selectedFolder.config?.showCharts ?? true,
            showEvidence: selectedFolder.config?.showEvidence ?? true,
            showRecentEntries: selectedFolder.config?.showRecentEntries ?? true,
            showMonitoring: selectedFolder.config?.showMonitoring ?? true,
            statusOptions: selectedFolder.config?.statusOptions ?? ['Pending', 'Done'],
            enableFileUpload: selectedFolder.config?.enableFileUpload ?? true
          };

          const updateRes = await fetch('/api/update-page-config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pageId: selectedFolder.id,
              pageName: selectedFolder.name,
              routeName: selectedFolder.route,
              entryFields: entryFields,
              pageType: selectedFolder.type || 'dashboard',
              dashboardConfig: dashboardConfig
            })
          });

          if (updateRes.ok) {
            const result = await updateRes.json();
            console.log('✅ Files regenerated:', result.results);
          } else {
            console.warn('⚠️ Config saved but file regeneration failed');
          }
        } catch (regenError) {
          console.error('Error regenerating files:', regenError);
          // Continue anyway since config is saved
        }
      }

      if (res.ok) {
        const updatedFolders = folders.map(f => {
          if (f.id === selectedFolder.id) {
            return { ...f, config: updatedConfig };
          }
          return f;
        });
        setFolders(updatedFolders);
        setIsConfigModalOpen(false);
        alert('Konfigurasi berhasil disimpan!');
      } else {
        alert('Gagal menyimpan konfigurasi');
      }
    } catch (error) {
      console.error('Error saving config:', error);
      alert('Terjadi kesalahan saat menyimpan');
    }
  };

  const addDashboardField = () => {
    if (!newFieldName.trim()) return;

    const newField = {
      id: Date.now().toString(),
      name: newFieldName.trim(),
      type: newFieldType,
      icon: '📊'
    };

    setDashboardFields([...dashboardFields, newField]);
    setNewFieldName('');
  };

  const addEntryField = () => {
    if (!newFieldName.trim()) return;

    const newField = {
      id: Date.now().toString(),
      key: newFieldName.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
      name: newFieldName.trim(),
      label: newFieldName.trim(),
      type: newFieldType,
      required: newFieldRequired,
      hint: newFieldHint.trim() || '',
      options: newFieldType === 'select' ? (newFieldOptions.split(',').map(o => o.trim()).filter(o => o)) : undefined
    };

    setEntryFields([...entryFields, newField]);
    setNewFieldName('');
    setNewFieldHint('');
    setNewFieldRequired(false);
    setNewFieldOptions('');
  };

  const removeDashboardField = (fieldId) => {
    setDashboardFields(dashboardFields.filter(f => f.id !== fieldId));
  };

  const removeEntryField = (fieldId) => {
    setEntryFields(entryFields.filter(f => f.id !== fieldId));
  };

  const resetForm = () => {
    setNewPageName('');
    setSelectedIcon('📊');
    setPageType('dashboard');
    setItemType('file');
    setHasDashboard(true);
    setDashboardFields([]);
    setEntryFields([]);
    setNewFieldName('');
    setNewFieldType('text');
    setNewFieldHint('');
    setNewFieldRequired(false);
    setNewFieldOptions('');
    setShowCharts(true);
    setShowEvidence(true);
    setShowRecentEntries(true);
    setShowMonitoring(true);
    setStatusOptions('Pending, Done');
    setEnableFileUpload(true);
  };

  const filteredIcons = iconCategory === 'all' 
    ? ICON_OPTIONS 
    : ICON_OPTIONS.filter(icon => icon.category === iconCategory);

  // Get current folder items based on path
  const currentItems = useMemo(() => {
    // Convert currentPath (names) to route format
    const currentPathRoute = currentPath.map(p => p.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')).join('/');
    const currentPathStr = currentPath.join('/');
    return folders.filter(f => {
      const parentPath = f.parentPath || '';
      const isRootDefault = currentPath.length === 0 && f.isDefault;
      // Match by route OR by name for backward compatibility
      return (parentPath === currentPathRoute || parentPath === currentPathStr) && !isRootDefault;
    });
  }, [folders, currentPath]);

  const navigateToFolder = (folder) => {
    // Push ke route (untuk folder maupun file)
    router.push(`/${folder.route}`);
  };

  const navigateBack = () => {
    setCurrentPath(currentPath.slice(0, -1));
  };

  return (
    <div className="app-root">
      <div className="app-header">
        <div className="header-content">
          <h1>✨ {APP_CONFIG.APP_NAME} {getCurrentYear()}</h1>
          <p>{APP_CONFIG.APP_DESCRIPTION} - Tahun Ajaran {getYearRange()} 🚀</p>
        </div>
        <div className="header-actions">
          {currentPath.length > 0 && (
            <button className="back-btn" onClick={navigateBack}>
              <span>←</span>
              <span>Kembali</span>
            </button>
          )}
          <button className="add-new-btn" onClick={() => setIsAddModalOpen(true)}>
            <span>➕</span>
            <span>Add New Item</span>
          </button>
        </div>
      </div>

      {/* Breadcrumb */}
      {currentPath.length > 0 && (
        <div className="breadcrumb">
          <span className="breadcrumb-item" onClick={() => setCurrentPath([])}>🏠 Home</span>
          {currentPath.map((path, idx) => (
            <React.Fragment key={idx}>
              <span className="breadcrumb-separator">›</span>
              <span 
                className="breadcrumb-item"
                onClick={() => setCurrentPath(currentPath.slice(0, idx + 1))}
              >
                {path}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      <div className="folders-grid">
        {/* Show default folders only at root level */}
        {currentPath.length === 0 && DEFAULT_FOLDERS.map(folder => (
          <div key={folder.id} className="folder-card" onClick={() => router.push(`/${folder.route}`)}>
            <div className="folder-actions">
              {/* Default folders can't be deleted */}
            </div>
            <span className="folder-icon">{folder.icon}</span>
            <div className="folder-name">{folder.name}</div>
            <div className="folder-type">
              {folder.type === 'dashboard' ? '📊 Dashboard' : '📄 Simple Page'}
            </div>
          </div>
        ))}

        {/* Show current level items */}
        {currentItems.map(folder => (
          <div key={folder.id} className="folder-card" onClick={() => navigateToFolder(folder)}>
            <div className="folder-actions">
              {!folder.isDefault && (
                <>
                  {folder.itemType === 'file' && (
                    <button
                      className="action-btn config"
                      onClick={(e) => {
                        e.stopPropagation();
                        openConfigModal(folder);
                      }}
                      title="Konfigurasi"
                    >
                      ⚙️
                    </button>
                  )}
                  <button
                    className="action-btn delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteFolder(folder.id, folder.itemType || 'file');
                    }}
                    title="Hapus"
                  >
                    🗑️
                  </button>
                </>
              )}
            </div>
            <span className="folder-icon">{folder.icon}</span>
            <div className="folder-name">{folder.name}</div>
            <div className="folder-type">
              {folder.itemType === 'folder' ? '📁 Folder' : 
               folder.type === 'dashboard' ? '📊 Dashboard' : '📄 Simple Page'}
            </div>
          </div>
        ))}

        {currentItems.length === 0 && currentPath.length === 0 && folders.length === DEFAULT_FOLDERS.length && (
          <div className="empty-state">
            <div className="empty-state-icon">📂</div>
            <h3>Belum Ada Custom Page</h3>
            <p>Klik "Add New Item" untuk membuat halaman atau folder baru</p>
          </div>
        )}

        {currentItems.length === 0 && currentPath.length > 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">📂</div>
            <h3>Folder Kosong</h3>
            <p>Klik "Add New Item" untuk menambahkan item di folder ini</p>
          </div>
        )}
      </div>

      {/* Add New Page Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>➕ Tambah Halaman Baru</h3>
              <button onClick={() => { setIsAddModalOpen(false); resetForm(); }} className="close-btn">✕</button>
            </div>

            <div className="modal-body">
              <div className="form-section">
                <h4>📝 Informasi Dasar</h4>

                <div className="form-field">
                  <label>Tipe Item *</label>
                  <div className="page-type-selector">
                    <div
                      className={`type-option ${itemType === 'file' ? 'selected' : ''}`}
                      onClick={() => setItemType('file')}
                    >
                      <div className="type-option-icon">📄</div>
                      <div className="type-option-title">File/Page</div>
                      <div className="type-option-desc">Halaman dengan data</div>
                    </div>
                    <div
                      className={`type-option ${itemType === 'folder' ? 'selected' : ''}`}
                      onClick={() => setItemType('folder')}
                    >
                      <div className="type-option-icon">📁</div>
                      <div className="type-option-title">Folder</div>
                      <div className="type-option-desc">Untuk mengelompokkan item</div>
                    </div>
                  </div>
                </div>
                
                <div className="form-field">
                  <label>{itemType === 'folder' ? 'Nama Folder' : 'Nama Halaman'} *</label>
                  <input
                    type="text"
                    value={newPageName}
                    onChange={(e) => setNewPageName(e.target.value)}
                    placeholder={itemType === 'folder' ? 'Contoh: Dokumen Penting, Laporan...' : 'Contoh: Data Analytics, Laporan Bulanan...'}
                    className="form-input"
                    autoFocus
                  />
                </div>

                <div className="form-field">
                  <label>Pilih Icon *</label>
                  <div className="category-tabs">
                    <button
                      className={`category-tab ${iconCategory === 'all' ? 'active' : ''}`}
                      onClick={() => setIconCategory('all')}
                    >
                      Semua
                    </button>
                    <button
                      className={`category-tab ${iconCategory === 'general' ? 'active' : ''}`}
                      onClick={() => setIconCategory('general')}
                    >
                      General
                    </button>
                    <button
                      className={`category-tab ${iconCategory === 'office' ? 'active' : ''}`}
                      onClick={() => setIconCategory('office')}
                    >
                      Office (Excel/Word)
                    </button>
                    <button
                      className={`category-tab ${iconCategory === 'business' ? 'active' : ''}`}
                      onClick={() => setIconCategory('business')}
                    >
                      Business
                    </button>
                    <button
                      className={`category-tab ${iconCategory === 'special' ? 'active' : ''}`}
                      onClick={() => setIconCategory('special')}
                    >
                      Special
                    </button>
                  </div>
                  <div className="icon-selector">
                    {filteredIcons.map(icon => (
                      <button
                        key={icon.value}
                        className={`icon-option ${selectedIcon === icon.value ? 'selected' : ''}`}
                        onClick={() => setSelectedIcon(icon.value)}
                        title={icon.label}
                      >
                        {icon.value}
                      </button>
                    ))}
                  </div>
                </div>

                {itemType === 'file' && (
                  <div className="form-field">
                    <label>Tipe Halaman *</label>
                    <div className="page-type-selector">
                      <div
                        className={`type-option ${pageType === 'dashboard' ? 'selected' : ''}`}
                        onClick={() => setPageType('dashboard')}
                      >
                        <div className="type-option-icon">📊</div>
                        <div className="type-option-title">Dashboard</div>
                        <div className="type-option-desc">Dengan monitoring & chart</div>
                      </div>
                      <div
                        className={`type-option ${pageType === 'simple' ? 'selected' : ''}`}
                        onClick={() => setPageType('simple')}
                      >
                        <div className="type-option-icon">📄</div>
                        <div className="type-option-title">Simple Page</div>
                        <div className="type-option-desc">Hanya tabel data</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Dashboard Configuration - only for dashboard type */}
              {itemType === 'file' && pageType === 'dashboard' && (
                <div className="form-section">
                  <h4>📊 Konfigurasi Dashboard</h4>
                  
                  <div className="dashboard-features-grid">
                    <div className="checkbox-field" onClick={() => setEnableFileUpload(!enableFileUpload)}>
                      <input
                        type="checkbox"
                        checked={enableFileUpload}
                        onChange={(e) => setEnableFileUpload(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label>📤 Evidence Files Upload</label>
                    </div>

                    <div className="checkbox-field" onClick={() => setShowCharts(!showCharts)}>
                      <input
                        type="checkbox"
                        checked={showCharts}
                        onChange={(e) => setShowCharts(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label>📈 Tampilkan Charts (Bar & Pie)</label>
                    </div>

                    <div className="checkbox-field" onClick={() => setShowEvidence(!showEvidence)}>
                      <input
                        type="checkbox"
                        checked={showEvidence}
                        onChange={(e) => setShowEvidence(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label>📁 Tampilkan File Evidence</label>
                    </div>

                    <div className="checkbox-field" onClick={() => setShowRecentEntries(!showRecentEntries)}>
                      <input
                        type="checkbox"
                        checked={showRecentEntries}
                        onChange={(e) => setShowRecentEntries(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label>🕒 Tampilkan Entri Terbaru</label>
                    </div>

                    <div className="checkbox-field" onClick={() => setShowMonitoring(!showMonitoring)}>
                      <input
                        type="checkbox"
                        checked={showMonitoring}
                        onChange={(e) => setShowMonitoring(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label>📊 Tampilkan Kartu Monitoring Status</label>
                    </div>
                  </div>

                  <div className="form-field" style={{ marginTop: '20px' }}>
                    <label>🏷️ Status Options (pisahkan dengan koma)</label>
                    <input
                      type="text"
                      value={statusOptions}
                      onChange={(e) => setStatusOptions(e.target.value)}
                      placeholder="Pending, In Progress, Done"
                      className="form-input"
                    />
                    <small style={{ color: '#6b7280', fontSize: '12px' }}>Contoh: Pending, In Progress, Done, Cancelled</small>
                  </div>

                  <div className="form-field" style={{ marginTop: '20px' }}>
                    <label>📊 Kartu Monitoring (Opsional)</label>
                    <div className="fields-list">
                      {dashboardFields.map(field => (
                        <div key={field.id} className="field-item">
                          <div className="field-info">
                            <span className="field-icon">{field.icon}</span>
                            <div className="field-details">
                              <span className="field-name">{field.name}</span>
                              <span className="field-type">{field.type}</span>
                            </div>
                          </div>
                          <button
                            className="remove-field-btn"
                            onClick={() => removeDashboardField(field.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="add-field-section">
                      <input
                        type="text"
                        value={newFieldName}
                        onChange={(e) => setNewFieldName(e.target.value)}
                        placeholder="Nama kartu monitoring..."
                        className="form-input"
                        onKeyPress={(e) => e.key === 'Enter' && addDashboardField()}
                      />
                      <select
                        value={newFieldType}
                        onChange={(e) => setNewFieldType(e.target.value)}
                        className="form-select"
                      >
                        <option value="count">Count (Total)</option>
                        <option value="status-count">Status Count</option>
                        <option value="sum">Sum</option>
                        <option value="average">Average</option>
                      </select>
                      <button className="add-field-btn" onClick={addDashboardField}>
                        ➕ Tambah
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {itemType === 'file' && (
                <div className="form-section config-section-entry">
                  <div className="config-section-header">
                    <div className="config-icon-wrap">
                      <span className="config-icon-glow">📋</span>
                    </div>
                    <div className="config-header-text">
                      <h4>Konfigurasi Entry Form</h4>
                      <p className="config-subtitle">
                        ✨ Buat kolom seperti Excel - tambahkan kolom dengan label, hint, dan tipe data
                      </p>
                    </div>
                  </div>
                  
                  <div className="config-body">
                    <div className="simple-page-info">
                      <div className="info-banner">
                        <span className="info-icon">💡</span>
                        <div className="info-text">
                          <strong>Template mirip Usulan Aktivitas Infra</strong>
                          <p>Setiap kolom dapat memiliki label, emoji, hint/placeholder, dan tipe data. Cocok untuk form seperti Excel!</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="fields-container">
                      <div className="fields-header">
                        <span className="fields-count">{entryFields.length} Kolom</span>
                        <span className="fields-hint">Mirip tabel Excel dengan kolom yang dapat dikustomisasi</span>
                      </div>
                      
                      <div className="fields-list-modern">
                        {entryFields.length === 0 ? (
                          <div className="empty-fields">
                            <span className="empty-icon">📭</span>
                            <span className="empty-text">Belum ada kolom. Mulai buat tabel Excel-mu!</span>
                          </div>
                        ) : (
                          entryFields.map((field, index) => (
                            <div key={field.id} className="field-card">
                              <div className="field-card-left">
                                <span className="field-number">{index + 1}</span>
                                <span className="field-type-icon">
                                  {field.type === 'text' ? '📝' : 
                                   field.type === 'textarea' ? '📄' :
                                   field.type === 'select' ? '📋' :
                                   field.type === 'date' ? '📅' :
                                   field.type === 'number' ? '🔢' :
                                   field.type === 'file' ? '📎' : '📝'}
                                </span>
                              </div>
                              <div className="field-card-content">
                                <span className="field-card-name">{field.label || field.name}</span>
                                <div className="field-card-meta">
                                  <span className="field-card-type">{field.type}</span>
                                  {field.required && <span className="field-required-badge">Wajib</span>}
                                  {field.hint && <span className="field-hint-badge" title={field.hint}>💬 Hint</span>}
                                </div>
                                {field.hint && (
                                  <div className="field-hint-preview">{field.hint}</div>
                                )}
                              </div>
                              <button
                                className="field-remove-btn"
                                onClick={() => removeEntryField(field.id)}
                                title="Hapus field"
                              >
                                ✕
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                    
                    <div className="add-field-modern">
                      <div className="add-field-title">
                        <span>✨</span> Tambah Kolom Baru (Excel-Style)
                      </div>
                      <div className="add-field-form">
                        <div className="add-field-input-group">
                          <label>🏷️ Label Kolom (dengan emoji opsional)</label>
                          <input
                            type="text"
                            value={newFieldName}
                            onChange={(e) => setNewFieldName(e.target.value)}
                            placeholder="Contoh: 📝 Usulan/Aktivitas, 📅 Tanggal, 👤 Pengusul..."
                            className="add-field-input"
                            onKeyPress={(e) => e.key === 'Enter' && addEntryField()}
                          />
                        </div>
                        
                        <div className="add-field-input-group">
                          <label>💬 Hint/Placeholder (Opsional)</label>
                          <textarea
                            value={newFieldHint}
                            onChange={(e) => setNewFieldHint(e.target.value)}
                            placeholder="Contoh: Isi Usulan Aktivitas Infra&#10;Atau: INSERT LINK DMP DAN SHARE ACCESS TO VIEW"
                            className="add-field-textarea"
                            rows="2"
                          />
                        </div>
                        
                        <div className="add-field-input-group">
                          <label>Tipe Data</label>
                          <select
                            value={newFieldType}
                            onChange={(e) => setNewFieldType(e.target.value)}
                            className="add-field-select"
                          >
                            <option value="text">📝 Text (Single Line)</option>
                            <option value="textarea">📄 Textarea (Multiple Lines)</option>
                            <option value="select">📋 Select/Dropdown</option>
                            <option value="date">📅 Date</option>
                            <option value="number">🔢 Number</option>
                            <option value="file">📎 File Upload</option>
                          </select>
                        </div>
                        
                        {newFieldType === 'select' && (
                          <div className="add-field-input-group">
                            <label>📋 Opsi Dropdown (pisahkan dengan koma)</label>
                            <input
                              type="text"
                              value={newFieldOptions}
                              onChange={(e) => setNewFieldOptions(e.target.value)}
                              placeholder="Contoh: Open, In Progress, Done"
                              className="add-field-input"
                            />
                          </div>
                        )}
                        
                        <div className="add-field-checkbox">
                          <label className="checkbox-label">
                            <input
                              type="checkbox"
                              checked={newFieldRequired}
                              onChange={(e) => setNewFieldRequired(e.target.checked)}
                            />
                            <span>✅ Field Wajib Diisi</span>
                          </label>
                        </div>
                        
                        <button className="add-field-btn-modern" onClick={addEntryField}>
                          <span className="btn-icon">➕</span>
                          <span>Tambah Kolom</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => { setIsAddModalOpen(false); resetForm(); }}>
                Batal
              </button>
              <button className="btn-primary" onClick={createNewPage}>
                ✨ Buat Halaman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configuration Modal */}
      {isConfigModalOpen && selectedFolder && (
        <div className="modal-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚙️ Konfigurasi: {selectedFolder.name}</h3>
              <button onClick={() => setIsConfigModalOpen(false)} className="close-btn">✕</button>
            </div>

            <div className="modal-body">
              <div className="config-tabs">
                <button
                  className={`config-tab ${editMode === 'dashboard' ? 'active' : ''}`}
                  onClick={() => setEditMode('dashboard')}
                >
                  📊 Dashboard
                </button>
                <button
                  className={`config-tab ${editMode === 'entry' ? 'active' : ''}`}
                  onClick={() => setEditMode('entry')}
                >
                  📋 Entry Form
                </button>
              </div>

              {editMode === 'dashboard' && (
                <div className="form-section">
                  <div className="checkbox-field" onClick={() => setHasDashboard(!hasDashboard)}>
                    <input
                      type="checkbox"
                      checked={hasDashboard}
                      onChange={(e) => setHasDashboard(e.target.checked)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <label>Aktifkan Dashboard Monitoring</label>
                  </div>

                  {hasDashboard && (
                    <div className="form-field" style={{ marginTop: '20px' }}>
                      <label>Field Dashboard (Kartu Monitoring)</label>
                      <div className="fields-list">
                        {dashboardFields.map(field => (
                          <div key={field.id} className="field-item">
                            <div className="field-info">
                              <span className="field-icon">{field.icon}</span>
                              <div className="field-details">
                                <span className="field-name">{field.name}</span>
                                <span className="field-type">{field.type}</span>
                              </div>
                            </div>
                            <button
                              className="remove-field-btn"
                              onClick={() => removeDashboardField(field.id)}
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="add-field-section">
                        <input
                          type="text"
                          value={newFieldName}
                          onChange={(e) => setNewFieldName(e.target.value)}
                          placeholder="Nama field dashboard..."
                          className="form-input"
                          onKeyPress={(e) => e.key === 'Enter' && addDashboardField()}
                        />
                        <select
                          value={newFieldType}
                          onChange={(e) => setNewFieldType(e.target.value)}
                          className="form-select"
                        >
                          <option value="count">Count</option>
                          <option value="sum">Sum</option>
                          <option value="average">Average</option>
                        </select>
                        <button className="add-field-btn" onClick={addDashboardField}>
                          ➕ Tambah
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editMode === 'entry' && (
                <div className="form-section">
                  <div className="form-field">
                    <label>Field untuk Entry Data</label>
                    <div className="fields-list">
                      {entryFields.map(field => (
                        <div key={field.id} className="field-item">
                          <div className="field-info">
                            <span className="field-icon">
                              {field.type === 'text' ? '📝' : 
                               field.type === 'textarea' ? '📄' :
                               field.type === 'select' ? '📋' :
                               field.type === 'date' ? '📅' :
                               field.type === 'number' ? '🔢' :
                               field.type === 'file' ? '📎' : '📝'}
                            </span>
                            <div className="field-details">
                              <span className="field-name">
                                {field.name} {field.required && '(Wajib)'}
                              </span>
                              <span className="field-type">{field.type}</span>
                            </div>
                          </div>
                          <button
                            className="remove-field-btn"
                            onClick={() => removeEntryField(field.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="add-field-section">
                      <input
                        type="text"
                        value={newFieldName}
                        onChange={(e) => setNewFieldName(e.target.value)}
                        placeholder="Nama field entry..."
                        className="form-input"
                        onKeyPress={(e) => e.key === 'Enter' && addEntryField()}
                      />
                      <select
                        value={newFieldType}
                        onChange={(e) => setNewFieldType(e.target.value)}
                        className="form-select"
                      >
                        <option value="text">Text</option>
                        <option value="textarea">Textarea</option>
                        <option value="select">Select</option>
                        <option value="date">Date</option>
                        <option value="number">Number</option>
                        <option value="file">File Upload</option>
                      </select>
                      <button className="add-field-btn" onClick={addEntryField}>
                        ➕ Tambah
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setIsConfigModalOpen(false)}>
                Batal
              </button>
              <button className="btn-primary" onClick={saveConfiguration}>
                💾 Simpan Konfigurasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}