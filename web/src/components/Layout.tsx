import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useAlerts } from '../api/queries';
import { ConnectionStatus } from './ConnectionStatus';

export function Layout() {
  const activeAlerts = useAlerts({ state: 'active' }).data?.length ?? 0;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="header">
        <div className="header__inner">
          <span className="header__name">Battery Fleet Monitor</span>
          <nav aria-label="Main">
            <NavLink to="/" end>
              Fleet
            </NavLink>
            <NavLink to="/alerts">
              Alerts
              {activeAlerts > 0 && (
                <span className="count">
                  {activeAlerts}
                  <span className="visually-hidden"> active</span>
                </span>
              )}
            </NavLink>
          </nav>
          <ConnectionStatus />
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">Demo project. All batteries and readings are simulated.</footer>
      <ScrollRestoration />
    </>
  );
}
