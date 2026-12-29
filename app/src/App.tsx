import { useEffect, useState } from 'react'
import { API } from './api'
import './App.css'
import AdminPanel from './AdminPanel'

type Language = 'fr' | 'ht'

const categories = [
  { id: 'all', icon: '✨', fr: 'Tous les services', ht: 'Tout sèvis yo' },
  { id: 'home', icon: '🏠', fr: 'Maison', ht: 'Kay' },
  { id: 'repair', icon: '🔧', fr: 'Réparation', ht: 'Reparasyon' },
  { id: 'beauty', icon: '💇', fr: 'Beauté', ht: 'Bote' },
  { id: 'food', icon: '🍲', fr: 'Cuisine', ht: 'Kizin' },
  { id: 'tech', icon: '💻', fr: 'Informatique', ht: 'Enfòmatik' },
  { id: 'transport', icon: '🚗', fr: 'Transport', ht: 'Transpò' },
  { id: 'education', icon: '📚', fr: 'Éducation', ht: 'Edikasyon' },
]

type PublicProvider = {
  id: number
  fullName: string
  phone: string
  profession: string
  city: string
  area?: string | null
  description: string
  price?: string | null
}

type Service = {
  id: number
  category: string
  icon: string
  name: string
  detail: string
  location: string
  price: string
  whatsappNumber: string
}

function getWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')

  if (digits.length === 8) return `509${digits}`
  if (digits.length === 11 && digits.startsWith('509')) return digits
  if (digits.length >= 11 && digits.length <= 15) return digits

  return ''
}

function getServiceCategory(profession: string): string {
  const value = profession.toLowerCase()

  if (/plomb|électric|electric|mécan|mecan|construction|répar|repar/.test(value)) return 'repair'
  if (/coiff|beaut|beauté|esthétique|esthetique/.test(value)) return 'beauty'
  if (/cuisin|traiteur|restaur/.test(value)) return 'food'
  if (/informatique|ordinateur|technologie/.test(value)) return 'tech'
  if (/transport|livraison|chauffeur/.test(value)) return 'transport'
  if (/éduc|educ|formation|cours/.test(value)) return 'education'
  if (/nettoyage|ménage|menage|entretien/.test(value)) return 'home'

  return 'all'
}

function getServiceIcon(category: string): string {
  const icons: Record<string, string> = {
    home: '🏠',
    repair: '🔧',
    beauty: '💇',
    food: '🍲',
    tech: '💻',
    transport: '🚗',
    education: '📚',
    all: '⭐',
  }

  return icons[category] || '⭐'
}

function App() {
  const [language, setLanguage] = useState<Language>('fr')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [formMessage, setFormMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [services, setServices] = useState<Service[]>([])
  const [loadingServices, setLoadingServices] = useState(true)
  const [catalogueMessage, setCatalogueMessage] = useState('')

  const ht = language === 'ht'

  useEffect(() => {
    let active = true

    async function loadServices() {
      try {
        const response = await fetch(`${API}/providers`)
        const data: { providers?: PublicProvider[]; error?: string } =
          await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'Impossible de charger les services.')
        }

        if (active) {
          const publicServices = (data.providers || []).map((provider) => {
            const serviceCategory = getServiceCategory(provider.profession)

            return {
              id: provider.id,
              whatsappNumber: getWhatsAppNumber(provider.phone),
              category: serviceCategory,
              icon: getServiceIcon(serviceCategory),
              name: provider.profession,
              detail: provider.description,
              location: [provider.city, provider.area]
                .filter(Boolean)
                .join(' · '),
              price: provider.price || 'Sur devis',
            }
          })

          setServices(publicServices)
        }
      } catch (error) {
        console.error('Erreur catalogue:', error)
        if (active) {
          setCatalogueMessage(
            'Impossible de charger les services. Vérifiez la connexion au serveur.'
          )
        }
      } finally {
        if (active) setLoadingServices(false)
      }
    }

    void loadServices()

    return () => {
      active = false
    }
  }, [])

  const filteredServices = services.filter((service) => {
    const matchesCategory = category === 'all' || service.category === category
    const matchesSearch = `${service.name} ${service.detail} ${service.location}`
      .toLowerCase()
      .includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  })

  async function handleRegistration(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = event.currentTarget
    const formData = new FormData(form)

    const payload = {
      fullName: String(formData.get('fullName') || ''),
      phone: String(formData.get('phone') || ''),
      email: String(formData.get('email') || ''),
      profession: String(formData.get('profession') || ''),
      city: String(formData.get('city') || ''),
      area: String(formData.get('area') || ''),
      description: String(formData.get('description') || ''),
      price: String(formData.get('price') || ''),
    }

    setSubmitting(true)
    setFormMessage('')

    try {
      const response = await fetch(`${API}/providers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data: { error?: string; providerId?: number } = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed')
      }

      setFormMessage(
        ht
          ? 'Enskripsyon ou anrejistre avèk siksè !'
          : 'Votre inscription a été enregistrée avec succès !'
      )
      form.reset()
    } catch (error) {
      console.error('Erreur inscription:', error)
      setFormMessage(
        ht
          ? 'Nou pa kapab anrejistre enfòmasyon yo. Verifye koneksyon sèvè a.'
          : 'Impossible d’enregistrer votre inscription. Vérifiez que le serveur fonctionne.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home">
          <span className="brand-icon">F</span>
          <span>Francky<span className="brand-accent">Services</span></span>
        </a>
        <div className="header-actions">
          <button className="language-button" onClick={() => setLanguage(ht ? 'fr' : 'ht')}>
            🌐 {ht ? 'Kreyòl' : 'Français'}
          </button>
          <button className="admin-access-button" onClick={() => setAdminOpen(true)}>
            Admin
          </button>
          <button className="login-button" onClick={() => setFormOpen(true)}>
            {ht ? 'Enskri' : 'Inscription'}
          </button>
        </div>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-content">
            <span className="eyebrow">{ht ? 'BYENVINI SOU FRANCKYSERVICES' : 'BIENVENUE SUR FRANCKYSERVICES'}</span>
            <h1>
              {ht ? 'Tout sèvis ou bezwen, ' : 'Tous les services dont vous avez besoin, '}
              <span>{ht ? 'nan yon sèl kote.' : 'au même endroit.'}</span>
            </h1>
            <p>
              {ht
                ? 'Jwenn bon pwofesyonèl yo toupre ou. Senp, rapid ak serye.'
                : 'Trouvez les bons professionnels près de chez vous. Simple, rapide et fiable.'}
            </p>
            <div className="search-box">
              <span>🔎</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={ht ? 'Ki sèvis w ap chèche?' : 'Quel service recherchez-vous ?'}
              />
              <button onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>
                {ht ? 'Chèche' : 'Rechercher'}
              </button>
            </div>
            <div className="hero-note">✓ {ht ? 'Sèvis lokal yo' : 'Des services locaux'} <span>·</span> ✓ {ht ? 'Senp pou itilize' : 'Facile à utiliser'}</div>
          </div>
          <div className="hero-visual" aria-label="Services professionnels">
            <div className="visual-main">🤝</div>
            <div className="floating-card card-one">🔧 <span>{ht ? 'Pwofesyonèl' : 'Professionnels'}</span></div>
            <div className="floating-card card-two">⭐ <span>{ht ? 'Bon sèvis' : 'Bon service'}</span></div>
            <div className="visual-caption">{ht ? 'Ann fè sèvis pi fasil!' : 'Simplifions les services !'}</div>
          </div>
        </section>

        <section className="category-section" id="services">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{ht ? 'DEKOUVRI' : 'DÉCOUVRIR'}</span>
              <h2>{ht ? 'Chwazi yon sèvis' : 'Explorez nos services'}</h2>
            </div>
            <span className="result-count">{filteredServices.length} {ht ? 'sèvis' : 'services'}</span>
          </div>
          <div className="category-list">
            {categories.map((item) => (
              <button
                key={item.id}
                className={`category-chip ${category === item.id ? 'selected' : ''}`}
                onClick={() => setCategory(item.id)}
              >
                <span>{item.icon}</span>
                {ht ? item.ht : item.fr}
              </button>
            ))}
          </div>

          <div className="service-grid">
            {filteredServices.map((service) => (
              <article className="service-card" key={service.id}>
                <div className="service-icon">{service.icon}</div>
                <div className="service-info">
                  <h3>{service.name}</h3>
                  <p>{service.detail}</p>
                  <span className="location">📍 {service.location}</span>
                </div>
                <div className="service-bottom">
                  <span>{service.price}</span>
                  {service.whatsappNumber ? (
                    <a
                      href={`https://wa.me/${service.whatsappNumber}?text=${encodeURIComponent(
                        ht
                          ? `Bonjou, mwen enterese nan sèvis ${service.name} ou a nan ${service.location}.`
                          : `Bonjour, je suis intéressé(e) par votre service ${service.name} à ${service.location}.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {ht ? 'Kontakte' : 'Contacter'} ↗
                    </a>
                  ) : (
                    <span>{ht ? 'Nimewo pa disponib' : 'Contact indisponible'}</span>
                  )}
                </div>
              </article>
            ))}
            {loadingServices && (
              <p className="empty-results">
                {ht ? 'Sèvis yo ap chaje...' : 'Chargement des services...'}
              </p>
            )}
            {!loadingServices && catalogueMessage && (
              <p className="empty-results">{catalogueMessage}</p>
            )}
            {!loadingServices && !catalogueMessage && filteredServices.length === 0 && (
              <p className="empty-results">
                {ht ? 'Pa gen sèvis ki koresponn ak rechèch ou a.' : 'Aucun service disponible pour le moment.'}
              </p>
            )}
          </div>
        </section>

        <section className="provider-banner" id="contact">
          <div>
            <span className="eyebrow">{ht ? 'OU SE PWOFESYONÈL?' : 'VOUS ÊTES PROFESSIONNEL ?'}</span>
            <h2>{ht ? 'Fè konpetans ou tounen opòtinite.' : 'Transformez vos compétences en opportunités.'}</h2>
            <p>{ht ? 'Prezante sèvis ou bay plis kliyan.' : 'Présentez vos services à davantage de clients.'}</p>
          </div>
          <button onClick={() => { setFormMessage(''); setFormOpen(true) }}>
            {ht ? 'Vin patnè nou' : 'Devenir prestataire'} →
          </button>
        </section>
      </main>

      <footer>
        <a className="brand footer-brand" href="#home">
          <span className="brand-icon">F</span>
          <span>Francky<span className="brand-accent">Services</span></span>
        </a>
        <p>{ht ? 'Tout sèvis yo, nan yon sèl kote.' : 'Tous les services, au même endroit.'}</p>
        <span>© 2026 FranckyServices</span>
      </footer>

      {formOpen && (
        <div className="registration-overlay" onClick={() => setFormOpen(false)}>
          <section
            className="registration-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="registration-close"
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Fermer"
            >
              ×
            </button>

            <span className="eyebrow">{ht ? 'ESPAS PWOFESYONÈL' : 'ESPACE PROFESSIONNEL'}</span>
            <h2 id="registration-title">
              {ht ? 'Enskri kòm pwofesyonèl' : 'Devenir prestataire'}
            </h2>
            <p className="registration-intro">
              {ht
                ? 'Ranpli enfòmasyon sa yo pou prezante sèvis ou.'
                : 'Présentez votre activité pour rejoindre FranckyServices.'}
            </p>

            <form className="registration-form" onSubmit={handleRegistration}>
              <label>
                {ht ? 'Non konplè' : 'Nom complet'} *
                <input name="fullName" type="text" placeholder="Ex. Jean Pierre" required />
              </label>

              <label>
                {ht ? 'Telefòn' : 'Téléphone'} *
                <input name="phone" type="tel" placeholder="+509 ..." required />
              </label>

              <label>
                {ht ? 'Imèl (opsyonèl)' : 'E-mail (facultatif)'}
                <input name="email" type="email" placeholder="exemple@email.com" />
              </label>

              <label>
                {ht ? 'Metye ou' : 'Votre métier'} *
                <select name="profession" required defaultValue="">
                  <option value="" disabled>{ht ? 'Chwazi metye ou' : 'Choisissez votre métier'}</option>
                  <option value="Plomberie">Plomberie</option>
                  <option value="Électricité">Électricité</option>
                  <option value="Coiffure">Coiffure / Beauté</option>
                  <option value="Nettoyage">Nettoyage</option>
                  <option value="Cuisine">Cuisine / Traiteur</option>
                  <option value="Informatique">Informatique</option>
                  <option value="Transport">Transport / Livraison</option>
                  <option value="Mécanique">Mécanique</option>
                  <option value="Construction">Construction</option>
                  <option value="Éducation">Éducation / Formation</option>
                  <option value="Autre">Autre</option>
                </select>
              </label>

              <label>
                {ht ? 'Vil ou' : 'Ville'} *
                <input name="city" type="text" placeholder="Ex. Croix-des-Bouquets" required />
              </label>

              <label>
                {ht ? 'Zòn ou travay' : 'Zone d’intervention'}
                <input name="area" type="text" placeholder="Ex. Centre-ville et environs" />
              </label>

              <label className="registration-full">
                {ht ? 'Dekri sèvis ou yo' : 'Description de vos services'} *
                <textarea name="description" rows={4} placeholder={ht ? 'Eksplike sèvis ou ofri...' : 'Décrivez les services que vous proposez...'} required />
              </label>

              <label className="registration-full">
                {ht ? 'Pri ou (opsyonèl)' : 'Tarifs (facultatif)'}
                <input name="price" type="text" placeholder="Ex. À partir de 1 000 HTG / sur devis" />
              </label>

              <button className="registration-submit" type="submit" disabled={submitting}>
                {submitting
                  ? (ht ? 'Tanpri tann...' : 'Envoi en cours...')
                  : (ht ? 'Voye enfòmasyon yo' : 'Envoyer mon inscription')}
              </button>
            </form>

            {formMessage && (
              <p className="registration-message" role="status">{formMessage}</p>
            )}

            <p className="registration-notice">
              {ht
                ? 'Enfòmasyon ou yo anrejistre nan baz done lokal aplikasyon an.'
                : 'Les inscriptions sont enregistrées dans la base de données locale de l’application.'}
            </p>
          </section>
        </div>
      )}

      {adminOpen && <AdminPanel onClose={() => setAdminOpen(false)} />}
    </div>
  )
}

export default App
