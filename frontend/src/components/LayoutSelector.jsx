function LayoutSelector({ layout, onChange }) {
  const layouts = [
    { id: '1x1', label: '1x1', icon: '▢' },
    { id: '2x2', label: '2x2', icon: '⊞' },
    { id: '3x3', label: '3x3', icon: '▦' },
    { id: '4x4', label: '4x4', icon: '▩' }
  ]

  return (
    <div className="flex gap-1">
      {layouts.map(l => (
        <button
          key={l.id}
          onClick={() => onChange(l.id)}
          className={`flex-1 py-2 px-3 rounded text-sm font-medium transition-colors ${
            layout === l.id
              ? 'bg-blue-600 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
          }`}
          title={`${l.label} grid`}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}

export default LayoutSelector
