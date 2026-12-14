import Icon from './Icon'

const VIEWS = [
  ['overview', 'Overview'],
  ['actions', 'Action Centre'],
  ['inventory', 'Inventory'],
  ['stock', 'Stock & Alerts'],
  ['recipes', 'Recipes'],
  ['records', 'Food Records'],
  ['estimation', 'Demand Estimation'],
  ['ledger', 'Financial Impact'],
]

export default function FoodWiseNavigation({ activeView, onChangeView, onSignOut, user }) {
  return (
    <aside className="app-navigation">
      <button className="app-brand" onClick={() => onChangeView('overview')} type="button">
        <span className="app-brand-icon" aria-hidden="true">F</span>
        <span>FoodWise</span>
      </button>
      <nav className="app-nav-links" aria-label="Main navigation">
        {VIEWS.map(([key, label]) => (
          <button
            aria-current={activeView === key ? 'page' : undefined}
            className={activeView === key ? 'app-nav-link active' : 'app-nav-link'}
            key={key}
            onClick={() => onChangeView(key)}
            type="button"
          >
            <Icon name={key === 'inventory' ? 'box' : key} size={18} />
            {label}
          </button>
        ))}
      </nav>
      <div className="app-account">
        <span>{user?.name}</span>
        <button className="app-signout" onClick={onSignOut} type="button">Sign out</button>
      </div>
    </aside>
  )
}
