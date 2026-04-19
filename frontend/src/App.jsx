import { useState, useEffect } from 'react'
import CameraGrid from './components/CameraGrid'
import Sidebar from './components/Sidebar'
import AddCameraModal from './components/AddCameraModal'

function App() {
  const [cameras, setCameras] = useState([])
  const [groups, setGroups] = useState([])
  const [streamStatus, setStreamStatus] = useState({})
  const [layout, setLayout] = useState('2x2')
  const [selectedCameras, setSelectedCameras] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingCamera, setEditingCamera] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  useEffect(() => {
    fetchCameras()
    fetchGroups()
    const statusInterval = setInterval(fetchStreamStatus, 3000)
    return () => clearInterval(statusInterval)
  }, [])

  useEffect(() => {
    if (cameras.length > 0 && selectedCameras.length === 0) {
      const layoutCount = getLayoutCount(layout)
      setSelectedCameras(cameras.slice(0, layoutCount).map(c => c.id))
    }
  }, [cameras, layout])

  const getLayoutCount = (l) => {
    const counts = { '1x1': 1, '2x2': 4, '3x3': 9, '4x4': 16 }
    return counts[l] || 4
  }

  const fetchCameras = async () => {
    try {
      const res = await fetch('/api/cameras')
      const data = await res.json()
      setCameras(data)
    } catch (err) {
      console.error('Failed to fetch cameras:', err)
    }
  }

  const fetchGroups = async () => {
    try {
      const res = await fetch('/api/groups')
      const data = await res.json()
      setGroups(data)
    } catch (err) {
      console.error('Failed to fetch groups:', err)
    }
  }

  const fetchStreamStatus = async () => {
    try {
      const res = await fetch('/api/streams/status')
      const data = await res.json()
      setStreamStatus(data)
    } catch (err) {
      console.error('Failed to fetch stream status:', err)
    }
  }

  const handleAddCamera = async (cameraData) => {
    try {
      const res = await fetch('/api/cameras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cameraData)
      })
      if (res.ok) {
        fetchCameras()
        setShowAddModal(false)
      }
    } catch (err) {
      console.error('Failed to add camera:', err)
    }
  }

  const handleEditCamera = async (cameraData) => {
    try {
      const res = await fetch(`/api/cameras/${editingCamera.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cameraData)
      })
      if (res.ok) {
        fetchCameras()
        setEditingCamera(null)
        setShowAddModal(false)
      }
    } catch (err) {
      console.error('Failed to edit camera:', err)
    }
  }

  const handleDeleteCamera = async (cameraId) => {
    if (!confirm('Are you sure you want to delete this camera?')) return
    try {
      const res = await fetch(`/api/cameras/${cameraId}`, {
        method: 'DELETE'
      })
      if (res.ok) {
        fetchCameras()
        setSelectedCameras(prev => prev.filter(id => id !== cameraId))
      }
    } catch (err) {
      console.error('Failed to delete camera:', err)
    }
  }

  const handleRestartStream = async (cameraId) => {
    try {
      await fetch(`/api/streams/${cameraId}/restart`, { method: 'POST' })
    } catch (err) {
      console.error('Failed to restart stream:', err)
    }
  }

  const handleToggleStream = async (cameraId, useSubstream) => {
    try {
      const res = await fetch(`/api/cameras/${cameraId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ substream: useSubstream })
      })
      if (res.ok) {
        fetchCameras()
      }
    } catch (err) {
      console.error('Failed to toggle stream:', err)
    }
  }

  const handleSelectCamera = (cameraId) => {
    const layoutCount = getLayoutCount(layout)
    setSelectedCameras(prev => {
      if (prev.includes(cameraId)) {
        return prev.filter(id => id !== cameraId)
      }
      if (prev.length >= layoutCount) {
        return [...prev.slice(1), cameraId]
      }
      return [...prev, cameraId]
    })
  }

  const handleSelectGroup = (group) => {
    const layoutCount = getLayoutCount(layout)
    setSelectedCameras(group.cameras.slice(0, layoutCount))
  }

  const handleLayoutChange = (newLayout) => {
    setLayout(newLayout)
    const newCount = getLayoutCount(newLayout)
    if (selectedCameras.length > newCount) {
      setSelectedCameras(prev => prev.slice(0, newCount))
    }
  }

  const openEditModal = (camera) => {
    setEditingCamera(camera)
    setShowAddModal(true)
  }

  return (
    <div className="flex h-screen bg-gray-900 text-white">
      <Sidebar
        cameras={cameras}
        groups={groups}
        streamStatus={streamStatus}
        selectedCameras={selectedCameras}
        layout={layout}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        onSelectCamera={handleSelectCamera}
        onSelectGroup={handleSelectGroup}
        onLayoutChange={handleLayoutChange}
        onAddCamera={() => { setEditingCamera(null); setShowAddModal(true) }}
        onEditCamera={openEditModal}
        onDeleteCamera={handleDeleteCamera}
        onRestartStream={handleRestartStream}
      />

      <main className="flex-1 p-2 overflow-hidden">
        <CameraGrid
          cameras={cameras.filter(c => selectedCameras.includes(c.id))}
          streamStatus={streamStatus}
          layout={layout}
          onRestartStream={handleRestartStream}
          onToggleStream={handleToggleStream}
        />
      </main>

      {showAddModal && (
        <AddCameraModal
          camera={editingCamera}
          onClose={() => { setShowAddModal(false); setEditingCamera(null) }}
          onSubmit={editingCamera ? handleEditCamera : handleAddCamera}
        />
      )}
    </div>
  )
}

export default App
