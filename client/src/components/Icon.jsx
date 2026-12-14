// Inline SVG icon set (24x24, stroke-based, inherits currentColor).
const PATHS = {
  box: ['M21 8 12 3 3 8v8l9 5 9-5V8Z', 'm3 8 9 5 9-5', 'M12 13v8'],
  layers: ['M12 3 3 8l9 5 9-5-9-5Z', 'm3 13 9 5 9-5', 'm3 17.5 9 5 9-5'],
  alert: ['M12 3 2.5 20h19L12 3Z', 'M12 10v4', 'M12 17.5v.01'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7v5l3 2'],
  overview: ['M4 4h7v7H4z', 'M13 4h7v4h-7z', 'M13 10h7v10h-7z', 'M4 13h7v7H4z'],
  recipes: ['M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5Z', 'M8 7h6', 'M8 11h6'],
  records: ['M9 3h6v4H9z', 'M7 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1', 'M9 12h6', 'M9 16h4'],
  actions: ['M13 2 4 14h7l-1 8 9-12h-7l1-8Z'],
  stock: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5', 'M12 8v4l3 2'],
  ledger: ['M12 3v18', 'M16 7.5C16 6 14.2 5 12 5S8 6 8 7.5 9.5 10 12 10.5s4 1 4 2.5-1.8 2.5-4 2.5-4-1-4-2.5'],
  estimation: ['m3 17 6-6 4 4 8-8', 'M15 7h6v6'],
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width={size}>
      {(PATHS[name] || []).map((d) => <path d={d} key={d} />)}
    </svg>
  )
}
