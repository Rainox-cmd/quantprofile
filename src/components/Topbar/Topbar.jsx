import { useMemo, useRef, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, User, ChevronRight, LogOut, Calculator } from 'lucide-react';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import { useAuth } from '../../context/AuthContext';
import { usePortfolios } from '../../context/PortfolioContext';
import { useCalculator } from '../../context/CalculatorContext';
import { ASSET_UNIVERSE, formatCurrency, formatSignedPct } from '../../data/mockData';
import { NAV_ITEMS } from '../Sidebar/Sidebar';
import './Topbar.css';

export default function Topbar({ mobileOpen = false, onOpenMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { marketData } = usePortfolios();
  const { isOpen: calcOpen, toggleCalculator } = useCalculator();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  const currentNav = useMemo(() => {
    return (
      NAV_ITEMS.find((item) =>
        item.end ? location.pathname === item.path : location.pathname.startsWith(item.path)
      ) || NAV_ITEMS[0]
    );
  }, [location.pathname]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ASSET_UNIVERSE.slice(0, 5);
    return ASSET_UNIVERSE.filter(
      (a) =>
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.assetClass.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectAsset = (symbol) => {
    setSearchOpen(false);
    setQuery('');
    navigate(`/builder?asset=${encodeURIComponent(symbol)}`);
  };

  return (
    <header className="qf-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
        >
          <Menu size={18} />
        </button>

        <div className="topbar-breadcrumb">
          <span className="breadcrumb-root">Quantfolio</span>
          <ChevronRight size={13} className="breadcrumb-sep" />
          <span className="breadcrumb-current">{currentNav.label}</span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-search" ref={searchRef}>
          <Search size={14} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Lookup asset (e.g. VTI, QQQ, GLD)..."
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            aria-label="Lookup historical asset"
            aria-expanded={searchOpen}
            aria-controls="topbar-asset-listbox"
          />

          {searchOpen && (
            <div id="topbar-asset-listbox" className="search-popover glass-panel" role="listbox">
              <div className="search-popover-header">
                <span>Historical Asset Universe (to 2017-11-10)</span>
                <span className="text-muted">Click to open in Builder</span>
              </div>
              {matches.length === 0 ? (
                <div className="search-empty">No matching historical assets found.</div>
              ) : (
                matches.map((asset) => {
                  const recs = marketData.recordsMap?.[asset.symbol] || [];
                  const last = recs[recs.length - 1];
                  const prev = recs[recs.length - 2];
                  const closePrice = last ? last.close : null;
                  const chgPct =
                    last && prev && prev.close > 0
                      ? ((last.close - prev.close) / prev.close) * 100
                      : 0;
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      role="option"
                      aria-selected="false"
                      className="search-result-row"
                      onClick={() => handleSelectAsset(asset.symbol)}
                    >
                      <div className="search-result-main">
                        <span className="mono search-symbol">{asset.symbol}</span>
                        <span className="search-name">{asset.name}</span>
                      </div>
                      <div className="search-result-meta num">
                        <span>{closePrice !== null ? formatCurrency(closePrice) : '—'}</span>
                        <span className={chgPct >= 0 ? 'text-positive' : 'text-negative'}>
                          {closePrice !== null ? formatSignedPct(chgPct) : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`btn btn-secondary btn-sm`}
          onClick={toggleCalculator}
          aria-expanded={calcOpen}
          title="Toggle Scientific & Financial Calculator"
          aria-label="Toggle Calculator"
          style={calcOpen ? { borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' } : undefined}
        >
          <Calculator size={15} />
        </button>

        <ThemeToggle />

        <button
          type="button"
          className="topbar-profile"
          onClick={() => navigate('/settings')}
          title="Account & Preferences"
        >
          <div className="profile-avatar">
            <User size={14} />
          </div>
          <div className="profile-meta">
            <span className="profile-name">
              {user?.email ? user.email.split('@')[0] : 'Research Desk'}
            </span>
            <span className="profile-role">Firestore Sync</span>
          </div>
        </button>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  );
}
