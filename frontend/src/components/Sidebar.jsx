import { Camera, FolderOpen, Grid, Plus, ChevronLeft, ChevronRight, Edit2, Trash2, RefreshCw } from 'lucide-react'
import LayoutSelector from './LayoutSelector'

function Sidebar({
  cameras,
  groups,
  streamStatus,
  selectedCameras,
  layout,
  collapsed,
  onToggleCollapse,
  onSelectCamera,
  onSelectGroup,
  onLayoutChange,
  onAddCamera,
  onEditCamera,
  onDeleteCamera,
  onRestartStream
}) {
  if (collapsed) {
    return (
      <aside className="w-12 bg-gray-800 border-r border-gray-700 flex flex-col">
        <button
          onClick={onToggleCollapse}
          className="p-3 hover:bg-gray-700 border-b border-gray-700"
          title="Expand sidebar"
        >
          <ChevronRight size={20} />
        </button>

        <div className="flex-1 flex flex-col items-center py-2 gap-2">
          {cameras.slice(0, 8).map(camera => (
            <button
              key={camera.id}
              onClick={() => onSelectCamera(camera.id)}
              className={`w-8 h-8 rounded flex items-center justify-center text-xs font-bold ${
                selectedCameras.includes(camera.id)
                  ? 'bg-blue-600'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
              title={camera.name}
            >
              {camera.name.charAt(0)}
            </button>
          ))}
        </div>
      </aside>
    )
  }

  return (
    <aside className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col">
      <div className="p-4 border-b border-gray-700 flex items-center justify-between">
        <h1 className="text-lg font-bold flex items-center gap-2">
          <Camera size={20} />
          CCTV Dashboard
        </h1>
        <button
          onClick={onToggleCollapse}
          className="p-1 hover:bg-gray-700 rounded"
          title="Collapse sidebar"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      <div className="p-4 border-b border-gray-700">
        <h2 className="text-sm font-semibold text-gray-400 mb-2 flex items-center gap-2">
          <Grid size={14} />
          Layout
        </h2>
        <LayoutSelector layout={layout} onChange={onLayoutChange} />
      </div>

      <div className="flex-1 overflow-auto">
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-gray-400 flex items-center gap-2">
              <Camera size={14} />
              Cameras ({cameras.length})
            </h2>
            <button
              onClick={onAddCamera}
              className="p-1 hover:bg-gray-700 rounded text-blue-400"
              title="Add camera"
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="space-y-1">
            {cameras.map(camera => {
              const isSelected = selectedCameras.includes(camera.id)
              const isOnline = streamStatus[camera.id]?.running

              return (
                <div
                  key={camera.id}
                  className={`group flex items-center gap-2 p-2 rounded cursor-pointer ${
                    isSelected ? 'bg-blue-600/30 border border-blue-500' : 'hover:bg-gray-700'
                  }`}
                >
                  <button
                    onClick={() => onSelectCamera(camera.id)}
                    className="flex items-center gap-2 flex-1 text-left"
                  >
                    <span className={`status-indicator ${isOnline ? 'online' : 'offline'}`}></span>
                    <span className="truncate text-sm">{camera.name}</span>
                  </button>

                  <div className="hidden group-hover:flex items-center gap-1">
                    <button
                      onClick={(e) => { e.stopPropagation(); onRestartStream(camera.id) }}
                      className="p-1 hover:bg-gray-600 rounded"
                      title="Restart stream"
                    >
                      <RefreshCw size={12} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onEditCamera(camera) }}
                      className="p-1 hover:bg-gray-600 rounded"
                      title="Edit camera"
                    >
                      <Edit2 size={12} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteCamera(camera.id) }}
                      className="p-1 hover:bg-red-600 rounded text-red-400"
                      title="Delete camera"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )
            })}

            {cameras.length === 0 && (
              <p className="text-gray-500 text-sm text-center py-4">
                No cameras configured
              </p>
            )}
          </div>
        </div>

        {groups.length > 0 && (
          <div className="p-4">
            <h2 className="text-sm font-semibold text-gray-400 mb-2 flex items-center gap-2">
              <FolderOpen size={14} />
              Groups
            </h2>

            <div className="space-y-1">
              {groups.map(group => (
                <button
                  key={group.id}
                  onClick={() => onSelectGroup(group)}
                  className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-700 text-left"
                >
                  <span className="text-sm">{group.name}</span>
                  <span className="text-xs text-gray-500">{group.cameras.length} cameras</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-gray-700">
        <div className="text-xs text-gray-500 text-center">
          {Object.values(streamStatus).filter(s => s.running).length} / {cameras.length} streams active
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
