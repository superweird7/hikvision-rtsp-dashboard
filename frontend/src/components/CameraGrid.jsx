import CameraView from './CameraView'

function CameraGrid({ cameras, streamStatus, layout, onRestartStream, onToggleStream }) {
  const getGridClass = () => {
    const classes = {
      '1x1': 'grid-1x1',
      '2x2': 'grid-2x2',
      '3x3': 'grid-3x3',
      '4x4': 'grid-4x4'
    }
    return classes[layout] || 'grid-2x2'
  }

  const getExpectedCount = () => {
    const counts = { '1x1': 1, '2x2': 4, '3x3': 9, '4x4': 16 }
    return counts[layout] || 4
  }

  const displayCameras = [...cameras]
  const expectedCount = getExpectedCount()

  while (displayCameras.length < expectedCount) {
    displayCameras.push(null)
  }

  return (
    <div className={`camera-grid ${getGridClass()}`}>
      {displayCameras.slice(0, expectedCount).map((camera, index) => (
        <CameraView
          key={camera?.id || `empty-${index}`}
          camera={camera}
          isOnline={camera ? !!streamStatus[camera.id]?.running : false}
          onRestart={onRestartStream}
          onToggleStream={onToggleStream}
        />
      ))}
    </div>
  )
}

export default CameraGrid
