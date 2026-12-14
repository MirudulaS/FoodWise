import { useState } from 'react'
import FoodWiseNavigation from '../components/FoodWiseNavigation'
import Overview from '../features/dashboard/Overview'
import Ledger from '../features/ledger/Ledger'
import ActionCentre from '../features/actions/ActionCentre'
import Stock from '../features/stock/Stock'
import Recipes from '../features/recipes/Recipes'
import InventoryDashboard from '../features/inventory/InventoryDashboard'
import RecordsDashboard from '../features/records/RecordsDashboard'
import DemandEstimator from '../features/records/DemandEstimator'

export default function AuthenticatedApp({ token, user, onSignOut }) {
  const [activeView, setActiveView] = useState('overview')

  return (
    <main className="authenticated-app">
      <FoodWiseNavigation
        activeView={activeView}
        onChangeView={setActiveView}
        onSignOut={onSignOut}
        user={user}
      />
      {activeView === 'overview' && (
        <Overview token={token} user={user} onNavigate={setActiveView} />
      )}
      {activeView === 'inventory' && (
        <InventoryDashboard token={token} onSignOut={onSignOut} user={user} embedded />
      )}
      {activeView === 'actions' && <ActionCentre token={token} onNavigate={setActiveView} />}
      {activeView === 'stock' && <Stock token={token} />}
      {activeView === 'ledger' && <Ledger token={token} />}
      {activeView === 'recipes' && <Recipes token={token} />}
      {activeView === 'records' && (
        <RecordsDashboard token={token} />
      )}
      {activeView === 'estimation' && (
        <DemandEstimator token={token} />
      )}
    </main>
  )
}
