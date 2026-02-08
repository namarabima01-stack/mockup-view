import { useRouter } from 'next/router'
import { useState, useEffect } from 'react'
import DynamicPage from '../components/DynamicPage'
import { getCurrentYear } from '../config/app.config'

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

// FolderView component untuk menampilkan isi folder
function FolderView({ pageData, allPages }) {
  const router = useRouter()
  const [folders, setFolders] = useState([])
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newPageName, setNewPageName] = useState('')
  const [selectedIcon, setSelectedIcon] = useState('📊')
  const [iconCategory, setIconCategory] = useState('all')
  const [pageType, setPageType] = useState('dashboard')
  const [itemType, setItemType] = useState('file')
  
  // Configuration states
  const [hasDashboard, setHasDashboard] = useState(true)
  const [dashboardFields, setDashboardFields] = useState([])
  const [entryFields, setEntryFields] = useState([])
  const [newFieldName, setNewFieldName] = useState('')
  const [newFieldType, setNewFieldType] = useState('text')
  const [newFieldHint, setNewFieldHint] = useState('')
  const [newFieldRequired, setNewFieldRequired] = useState(false)
  const [newFieldOptions, setNewFieldOptions] = useState('')
  
  // Dashboard feature toggles
  const [showCharts, setShowCharts] = useState(true)
  const [showEvidence, setShowEvidence] = useState(true)
  const [showRecentEntries, setShowRecentEntries] = useState(true)
  const [showMonitoring, setShowMonitoring] = useState(true)
  const [statusOptions, setStatusOptions] = useState('Pending, Done')
  
  // File upload toggle (works for both Simple & Dashboard)
  const [enableFileUpload, setEnableFileUpload] = useState(true)

  useEffect(() => {
    // Filter items yang ada di dalam folder ini berdasarkan parentPath = pageData.route
    const childItems = allPages.filter(page => {
      const parentPath = page.parentPath || ''
      // Match berdasarkan route untuk konsistensi dengan index.js
      return parentPath === pageData.route || parentPath === pageData.name
    })
    setFolders(childItems)
  }, [allPages, pageData])

  const addDashboardField = () => {
    if (!newFieldName.trim()) return
    const newField = {
      id: Date.now().toString(),
      name: newFieldName.trim(),
      type: newFieldType,
      icon: '📊'
    }
    setDashboardFields([...dashboardFields, newField])
    setNewFieldName('')
  }

  const addEntryField = () => {
    if (!newFieldName.trim()) return
    const newField = {
      id: Date.now().toString(),
      name: newFieldName.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
      label: newFieldName.trim(),
      type: newFieldType,
      required: newFieldRequired,
      hint: newFieldHint.trim() || undefined,
      options: newFieldType === 'select' 
        ? (newFieldOptions.trim() 
            ? newFieldOptions.split(',').map(o => o.trim()).filter(o => o) 
            : ['Option 1', 'Option 2', 'Option 3'])
        : undefined
    }
    setEntryFields([...entryFields, newField])
    setNewFieldName('')
    setNewFieldHint('')
    setNewFieldRequired(false)
    setNewFieldOptions('')
  }

  const removeDashboardField = (fieldId) => {
    setDashboardFields(dashboardFields.filter(f => f.id !== fieldId))
  }

  const removeEntryField = (fieldId) => {
    setEntryFields(entryFields.filter(f => f.id !== fieldId))
  }

  const resetForm = () => {
    setNewPageName('')
    setSelectedIcon('📊')
    setPageType('dashboard')
    setItemType('file')
    setHasDashboard(true)
    setDashboardFields([])
    setEntryFields([])
    setNewFieldName('')
    setNewFieldType('text')
    setNewFieldHint('')
    setNewFieldRequired(false)
    setNewFieldOptions('')
    // Reset dashboard toggles
    setShowCharts(true)
    setShowEvidence(true)
    setShowRecentEntries(true)
    setShowMonitoring(true)
    setStatusOptions('Pending, Done')
    setEnableFileUpload(true)
  }

  const filteredIcons = iconCategory === 'all' 
    ? ICON_OPTIONS 
    : ICON_OPTIONS.filter(icon => icon.category === iconCategory)

  const createNewItem = async () => {
    if (!newPageName.trim()) {
      alert('Mohon masukkan nama item')
      return
    }

    const routeName = newPageName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
    const route = `${pageData.route}/${routeName}`
    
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
      itemType: itemType,
      parentPath: pageData.route, // Use route for consistent parent tracking
      parentName: pageData.name,  // Keep name for display
      ...(itemType === 'folder' ? {
        parentId: pageData.id || ''
      } : {
        folderId: pageData.id || ''
      }),
      config: {
        hasDashboard: itemType === 'file' ? hasDashboard : false,
        dashboardFields: finalDashboardFields,
        entryFields: finalEntryFields,
        // Dashboard feature toggles
        showCharts: showCharts,
        showEvidence: showEvidence,
        showRecentEntries: showRecentEntries,
        showMonitoring: showMonitoring,
        statusOptions: statusOptions.split(',').map(s => s.trim()).filter(s => s),
        enableFileUpload: enableFileUpload
      },
      createdAt: new Date().toISOString()
    }

    try {
      // Use the appropriate API based on itemType
      const apiEndpoint = itemType === 'folder' ? '/api/folders' : '/api/files';
      
      // 1. Create page/folder entry
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPage)
      })

      if (res.ok) {
        // 2. Generate actual page files (jika file)
        if (itemType === 'file') {
          try {
            // Determine which API to call based on page type
            const generateApiEndpoint = pageType === 'simple' 
              ? '/api/generate-custom-page' 
              : '/api/generate-dashboard-simple';
            
            const generateRes = await fetch(generateApiEndpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pageId: pageId,
                pageName: newPageName.trim(),
                icon: selectedIcon,
                routeName: route, // Use full route for nested pages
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
            } else {
              console.error('⚠️ File generation failed, but page created');
            }
          } catch (genError) {
            console.error('Error generating files:', genError);
          }

          // 3. Save config to config API
          await fetch(`/api/custom-pages/config?pageId=${pageId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              dashboardFields: finalDashboardFields,
              entryFields: finalEntryFields
            })
          })
        }
        
        setIsAddModalOpen(false)
        resetForm()
        router.reload()
      } else {
        alert('Gagal membuat item baru')
      }
    } catch (error) {
      console.error('Error creating item:', error)
      alert('Terjadi kesalahan')
    }
  }

  const deleteItem = async (itemId, itemType) => {
    if (!confirm('Apakah Anda yakin ingin menghapus item ini?')) return

    try {
      // Use appropriate API based on item type
      const apiEndpoint = itemType === 'folder' ? '/api/folders' : '/api/files'
      const res = await fetch(`${apiEndpoint}?id=${itemId}`, {
        method: 'DELETE'
      })

      if (res.ok) {
        router.reload()
      } else {
        const errorData = await res.json()
        alert(errorData.error || 'Gagal menghapus item')
      }
    } catch (error) {
      console.error('Error deleting item:', error)
      alert('Terjadi kesalahan')
    }
  }

  return (
    <div className="app-root">
      <div className="app-header">
        <div className="header-content">
          <h1>{pageData.icon} {pageData.name}</h1>
          <p>Folder berisi {folders.length} item</p>
        </div>
        <div className="header-actions">
          <button className="back-btn" onClick={() => router.push('/')}>
            <span>←</span>
            <span>Kembali</span>
          </button>
          <button className="add-new-btn" onClick={() => setIsAddModalOpen(true)}>
            <span>➕</span>
            <span>Add New Item</span>
          </button>
        </div>
      </div>

      <div className="folders-grid">
        {folders.map(folder => (
          <div key={folder.id} className="folder-card" onClick={() => router.push(`/${folder.route}`)}>
            <div className="folder-actions">
              <button
                className="action-btn delete"
                onClick={(e) => {
                  e.stopPropagation()
                  deleteItem(folder.id, folder.itemType || 'file')
                }}
                title="Hapus"
              >
                🗑️
              </button>
            </div>
            <span className="folder-icon">{folder.icon}</span>
            <div className="folder-name">{folder.name}</div>
            <div className="folder-type">
              {folder.itemType === 'folder' ? '📁 Folder' : '📊 Dashboard'}
            </div>
          </div>
        ))}

        {folders.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">📂</div>
            <h3>File / Folder masih kosong</h3>
            <p>Pilih "Add New Item" yang ada di pojok kanan atas</p>
          </div>
        )}
      </div>

      {/* Add New Page Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => { setIsAddModalOpen(false); resetForm(); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>➕ Tambah Item Baru</h3>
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
                      Office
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

                  <div className="checkbox-field" onClick={() => setHasDashboard(!hasDashboard)} style={{ marginTop: '20px' }}>
                    <input
                      type="checkbox"
                      checked={hasDashboard}
                      onChange={(e) => setHasDashboard(e.target.checked)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <label>📊 Aktifkan Kartu Monitoring Custom</label>
                  </div>

                  {hasDashboard && (
                    <>
                      <div className="form-field" style={{ marginTop: '20px' }}>
                        <label>Kartu Monitoring (Opsional)</label>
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
                    </>
                  )}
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
                    
                    {/* File Upload Toggle untuk Simple Page */}
                    {pageType === 'simple' && (
                      <div className="checkbox-field" onClick={() => setEnableFileUpload(!enableFileUpload)} style={{ marginBottom: '20px' }}>
                        <input
                          type="checkbox"
                          checked={enableFileUpload}
                          onChange={(e) => setEnableFileUpload(e.target.checked)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <label>📤 Aktifkan File Upload di Form Entry</label>
                      </div>
                    )}
                    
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
              <button className="btn-primary" onClick={createNewItem}>
                ✨ Buat Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Main component - handles routing untuk dynamic pages
export default function DynamicPageHandler({ pageData, allPages }) {
  const router = useRouter()
  
  if (!pageData) {
    return (
      <div className="app-root">
        <div className="error-page">
          <h1>404</h1>
          <p>Halaman tidak ditemukan</p>
          <button onClick={() => router.push('/')} className="btn-primary">
            Kembali ke Home
          </button>
        </div>
      </div>
    )
  }

  // If it's a file (dashboard), show DynamicPage component
  if (pageData.itemType === 'file' || pageData.type === 'dashboard') {
    return <DynamicPage pageConfig={pageData} />
  }

  // If it's a folder, show folder contents (existing FolderView code can stay)
  return <FolderView pageData={pageData} allPages={allPages} />
}
export async function getServerSideProps({ params }) {
  const { slug } = params
  const route = slug.join('/')

  // Skip internal Next.js routes
  if (route.startsWith('_next/') || route.includes('.hot-update.')) {
    return { notFound: true }
  }

  // Handle default dashboard routes
  const defaultRoutes = ['rekap-rcb', 'pendingan-ptr', 'usulan-aktivitas-infra']
  if (defaultRoutes.includes(route)) {
    return {
      redirect: {
        destination: `/?view=${route}`,
        permanent: false,
      },
    }
  }

  try {
    // Read both folders and files data
    const fs = require('fs')
    const path = require('path')
    const foldersFile = path.join(process.cwd(), 'data', 'folders.json')
    const filesFile = path.join(process.cwd(), 'data', 'files.json')
    const configDir = path.join(process.cwd(), 'data', 'page-configs')

    let allItems = []
    
    // Load folders
    if (fs.existsSync(foldersFile)) {
      const foldersData = JSON.parse(fs.readFileSync(foldersFile, 'utf8'))
      allItems = [...allItems, ...foldersData]
    }
    
    // Load files
    if (fs.existsSync(filesFile)) {
      const filesData = JSON.parse(fs.readFileSync(filesFile, 'utf8'))
      allItems = [...allItems, ...filesData]
    }

    if (allItems.length === 0) {
      return { notFound: true }
    }

    let pageData = allItems.find(page => page.route === route)

    if (!pageData) {
      return { notFound: true }
    }

    // Load config from page-configs if exists (untuk custom pages)
    if (pageData.id && pageData.itemType === 'file') {
      const configFile = path.join(configDir, `${pageData.id}.json`)
      if (fs.existsSync(configFile)) {
        try {
          const configData = JSON.parse(fs.readFileSync(configFile, 'utf8'))
          // Merge config dengan pageData
          pageData = {
            ...pageData,
            config: {
              ...pageData.config,
              dashboardFields: configData.dashboardFields || pageData.config?.dashboardFields || [],
              entryFields: configData.entryFields || pageData.config?.entryFields || []
            }
          }
        } catch (err) {
          console.error('Error reading config file:', err)
        }
      }
    }

    return {
      props: {
        pageData,
        allPages: allItems
      }
    }
  } catch (error) {
    console.error('Error fetching page data:', error)
    return { notFound: true }
  }
}