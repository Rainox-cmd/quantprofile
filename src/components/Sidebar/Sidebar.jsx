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
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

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
        className={`qf-sidebar ${collapsed ? 'is-collapsed' : ''} ${
          mobileOpen ? 'is-mobile-open' : ''
        }`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <NavLink to="/" className="brand-link" onClick={onCloseMobile}>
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
            {!collapsed && (
              <div className="brand-text">
                <span className="brand-name">Quantfolio</span>
                <span className="brand-tag">Analytics Terminal</span>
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
          {!collapsed && <div className="nav-section-label">Workspace</div>}
          <ul className="nav-list">
            {NAV_ITEMS.slice(0, 3).map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'is-active' : ''}`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={17} className="nav-icon" />
                    {!collapsed && <span className="nav-label">{item.label}</span>}
                  </NavLink>
                </li>
              );
            })}
          </ul>

          {!collapsed && <div className="nav-section-label">Research & Risk</div>}
          <ul className="nav-list">
            {NAV_ITEMS.slice(3, 7).map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'is-active' : ''}`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={17} className="nav-icon" />
                    {!collapsed && <span className="nav-label">{item.label}</span>}
                  </NavLink>
                </li>
              );
            })}
          </ul>

          {!collapsed && <div className="nav-section-label">System</div>}
          <ul className="nav-list">
            {NAV_ITEMS.slice(7).map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'is-active' : ''}`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={17} className="nav-icon" />
                    {!collapsed && <span className="nav-label">{item.label}</span>}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          {!collapsed && (
            <div className="sidebar-edu-note">
              <span className="edu-dot" />
              <span>Historical Data · 2015–2017</span>
            </div>
          )}
          <button
            type="button"
            className="collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
