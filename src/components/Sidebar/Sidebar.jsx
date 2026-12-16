import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  SlidersHorizontal,
  TrendingUp,
  ShieldAlert,
  Scale,
  GitCompareArrows,
  BrainCircuit,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import './Sidebar.css';

export const NAV_ITEMS = [
  { path: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { path: '/portfolios', label: 'Portfolios', icon: Briefcase },
  { path: '/builder', label: 'Portfolio Builder', icon: SlidersHorizontal },
  { path: '/analytics', label: 'Performance Analytics', icon: TrendingUp },
  { path: '/risk', label: 'Risk Analysis', icon: ShieldAlert },
  { path: '/rebalancing', label: 'Rebalancing', icon: Scale },
  { path: '/comparison', label: 'Portfolio Comparison', icon: GitCompareArrows },
  { path: '/intelligence', label: 'Intelligence Lab', icon: BrainCircuit },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const isRail = collapsed && !mobileOpen;

  const renderNavGroup = (items) => (
    <ul className="nav-list">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.path}>
            <NavLink
              to={item.path}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
              aria-label={item.label}
              data-tooltip={isRail ? item.label : undefined}
            >
              <Icon size={17} strokeWidth={1.9} className="nav-icon" />
              {!isRail && <span className="nav-label">{item.label}</span>}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`qf-sidebar ${isRail ? 'is-collapsed' : ''} ${
          mobileOpen ? 'is-mobile-open' : ''
        }`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <NavLink
            to="/"
            className="brand-link"
            onClick={onCloseMobile}
            aria-label="Quantfolio Overview"
          >
            <div className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 17L9.5 10.5L14 14L20 6.5"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="20" cy="6.5" r="2.2" fill="var(--color-positive)" />
              </svg>
            </div>
            {!isRail && (
              <div className="brand-text">
                <span className="brand-name">Quantfolio</span>
                <span className="brand-tag">Crystal Analytics</span>
              </div>
            )}
          </NavLink>

          <button
            type="button"
            className="sidebar-close-mobile"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {!isRail && <div className="nav-section-label">Workspace</div>}
          {renderNavGroup(NAV_ITEMS.slice(0, 3))}

          {!isRail && <div className="nav-section-label">Research & Risk</div>}
          {isRail && <div className="nav-rail-divider" aria-hidden="true" />}
          {renderNavGroup(NAV_ITEMS.slice(3, 8))}

          {!isRail && <div className="nav-section-label">System</div>}
          {isRail && <div className="nav-rail-divider" aria-hidden="true" />}
          {renderNavGroup(NAV_ITEMS.slice(8))}
        </nav>

        <div className="sidebar-footer">
          {!isRail && (
            <div className="sidebar-edu-note">
              <span className="edu-dot" />
              <span>Historical Data · 2005–2017</span>
            </div>
          )}
          <button
            type="button"
            className="collapse-btn"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            data-tooltip={collapsed ? 'Expand sidebar' : undefined}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
