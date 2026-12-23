import { useState } from 'react'
import { API } from './api'
import './AdminPanel.css'

type Provider = {
  id: number
  fullName: string
  phone: string
  email?: string | null
  profession: string
  city: string
  area?: string | null
  description: string
  price?: string | null
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
}

type Props = {
  onClose: () => void
}


function AdminPanel({ onClose }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [providers, setProviders] = useState<Provider[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  async function loadProviders(authToken: string) {
    const response = await fetch(`${API}/admin/providers`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Impossible de charger les inscriptions.')
    }

    setProviders(data.providers || [])
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(`${API}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await response.json()

      if (!response.ok || !data.token) {
        throw new Error(data.error || 'Identifiants incorrects.')
      }

      setToken(data.token)
      setPassword('')
      await loadProviders(data.token)
    } catch (error) {
      setToken('')
      setMessage(error instanceof Error ? error.message : 'Erreur de connexion.')
    } finally {
      setLoading(false)
    }
  }

  async function changeStatus(id: number, status: 'approved' | 'rejected') {
    setBusyId(id)
    setMessage('')

    try {
      const response = await fetch(`${API}/admin/providers/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Modification impossible.')
      }

      await loadProviders(token)
      setMessage(status === 'approved'
        ? 'Inscription validée avec succès.'
        : 'Inscription refusée.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Une erreur est survenue.')
    } finally {
      setBusyId(null)
    }
  }

  function logout() {
    setToken('')
    setProviders([])
    setUsername('')
    setPassword('')
    setMessage('')
  }

  const visibleProviders = providers.filter((provider) => {
    const matchesStatus = filter === 'all' || provider.status === filter
    const text = `${provider.fullName} ${provider.profession} ${provider.city} ${provider.phone}`.toLowerCase()
    return matchesStatus && text.includes(search.toLowerCase())
  })

  const pending = providers.filter((p) => p.status === 'pending').length
  const approved = providers.filter((p) => p.status === 'approved').length
  const rejected = providers.filter((p) => p.status === 'rejected').length

  return (
    <div className="admin-overlay">
      <section className="admin-panel">
        <header className="admin-header">
          <div>
            <span className="admin-eyebrow">FRANCKYSERVICES</span>
            <h1>Administration</h1>
          </div>
          <div className="admin-header-actions">
            {token && <button className="admin-logout" onClick={logout}>Déconnexion</button>}
            <button className="admin-close" onClick={onClose} aria-label="Fermer">✕</button>
          </div>
        </header>

        {!token ? (
          <form className="admin-login" onSubmit={handleLogin}>
            <div className="admin-login-icon">🔐</div>
            <h2>Espace administrateur</h2>
            <p>Connectez-vous pour gérer les inscriptions des prestataires.</p>

            <label>
              Identifiant
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
              />
            </label>

            <label>
              Mot de passe
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>

            {message && <p className="admin-message admin-error">{message}</p>}

            <button className="admin-primary" type="submit" disabled={loading}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        ) : (
          <div className="admin-content">
            <div className="admin-welcome">
              <div>
                <h2>Tableau de bord</h2>
                <p>Gestion des inscriptions des prestataires</p>
              </div>
              <button
                className="admin-refresh"
                onClick={() => loadProviders(token).catch((error) => setMessage(error.message))}
              >
                ↻ Actualiser
              </button>
            </div>

            <div className="admin-stats">
              <article><span>Total</span><strong>{providers.length}</strong></article>
              <article><span>En attente</span><strong>{pending}</strong></article>
              <article><span>Validés</span><strong>{approved}</strong></article>
              <article><span>Refusés</span><strong>{rejected}</strong></article>
            </div>

            <div className="admin-list-heading">
              <h2>Prestataires inscrits</h2>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un prestataire..."
                aria-label="Rechercher un prestataire"
              />
            </div>

            <div className="admin-filters">
              {[
                ['all', 'Tous'],
                ['pending', 'En attente'],
                ['approved', 'Validés'],
                ['rejected', 'Refusés'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={filter === value ? 'active' : ''}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            {message && <p className="admin-message">{message}</p>}

            <div className="admin-provider-list">
              {visibleProviders.length === 0 ? (
                <p className="admin-empty">Aucun prestataire dans cette catégorie.</p>
              ) : visibleProviders.map((provider) => (
                <article className="admin-provider" key={provider.id}>
                  <div className="admin-provider-top">
                    <div>
                      <h3>{provider.fullName}</h3>
                      <span className={`admin-status ${provider.status}`}>
                        {provider.status === 'pending' ? 'En attente' : provider.status === 'approved' ? 'Validé' : 'Refusé'}
                      </span>
                    </div>
                    <strong>{provider.profession}</strong>
                  </div>

                  <p>📍 {provider.city}{provider.area ? ` — ${provider.area}` : ''}</p>
                  <p>📞 {provider.phone}</p>
                  {provider.email && <p>✉️ {provider.email}</p>}
                  <p className="admin-description">{provider.description}</p>
                  {provider.price && <p>Tarif : {provider.price}</p>}

                  {provider.status === 'pending' && (
                    <div className="admin-provider-actions">
                      <button
                        className="admin-approve"
                        disabled={busyId === provider.id}
                        onClick={() => changeStatus(provider.id, 'approved')}
                      >
                        {busyId === provider.id ? 'Patientez...' : '✓ Valider'}
                      </button>
                      <button
                        className="admin-reject"
                        disabled={busyId === provider.id}
                        onClick={() => changeStatus(provider.id, 'rejected')}
                      >
                        ✕ Refuser
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminPanel
