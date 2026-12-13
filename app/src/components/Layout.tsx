import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { Butterfly } from './Logo'

const tabs = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/journal', label: 'Journal', icon: 'journal' },
  null,
  { to: '/compare', label: 'Compare', icon: 'compare' },
  { to: '/care', label: 'Care', icon: 'care' },
]

/** App shell: the page, then the tab bar with the check-in butterfly in the middle. */
export function Layout() {
  const { pathname } = useLocation()
  const go = useNavigate()
  const active = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))
  return (
    <div className="shell">
      <main key={pathname.split('/')[1]}>
        <Outlet />
      </main>
      <nav className="nav" aria-label="Main">
        {tabs.map((t) =>
          t ? (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={`nav-tab${active(t.to) ? ' active' : ''}`}>
              {/* keyed on being active so the icon's little motion plays each time the tab is chosen */}
              <Icon key={String(active(t.to))} name={t.icon} size={23} play={active(t.to)} />
              <span>{t.label}</span>
            </NavLink>
          ) : (
            <button key="add" className="nav-add" aria-label="Today's skin check-in" onClick={() => go('/check-in')}>
              <Butterfly size={32} mode="idle" />
            </button>
          ),
        )}
      </nav>
    </div>
  )
}
