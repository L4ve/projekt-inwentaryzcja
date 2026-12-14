import { useCallback, useEffect, useState } from "react";
import "./App.css";
import Sidebar from "./components/sidebar";
import Login from "./components/Login";
import Items from "./components/Items";
import AccessPage from "./pages/accessPage";
import InventoryPage from "./pages/inventoryPage";
import LogsPage from "./pages/logsPage";
import { request } from "./api/request";

const PAGES = ["equipment", "inventory", "logs", "access", "login"];

function getPageFromHash() {
  const page = window.location.hash.slice(1);
  return PAGES.includes(page) ? page : "equipment";
}

function App() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Wszystkie");
  const [assigned, setAssigned] = useState("Wszyscy");
  const [activePage, setActivePage] = useState(getPageFromHash);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [theme, setTheme] = useState(
    localStorage.getItem("theme") || "light"
  );

  const goToPage = useCallback((page, replace = false) => {
    setActivePage(page);
    setMenuOpen(false);
    const hash = `#${page}`;
    if (window.location.hash !== hash) {
      if (replace) {
        window.history.replaceState(null, "", hash);
      } else {
        window.location.hash = page;
      }
    }
  }, []);

  const handleSessionExpired = useCallback(() => {
    if (!user) return;
    sessionStorage.removeItem("inventoryProgress");
    setUser(null);
    setAuthMessage("Sesja wygasła. Zaloguj się ponownie.");
    goToPage("login", true);
  }, [user, goToPage]);

  useEffect(() => {
    function syncPageFromHash() {
      setActivePage(getPageFromHash());
    }

    window.addEventListener("hashchange", syncPageFromHash);
    return () => window.removeEventListener("hashchange", syncPageFromHash);
  }, []);

  useEffect(() => {
    window.addEventListener("inventory:session-expired", handleSessionExpired);
    return () => window.removeEventListener("inventory:session-expired", handleSessionExpired);
  }, [handleSessionExpired]);

  useEffect(() => {
    async function refreshRole() {
      try {
        const data = await request("GET", "/api/auth/me");
        setUser(data?.user || null);
      } catch {
        // Network or session errors are handled by request/handleSessionExpired.
      }
    }

    window.addEventListener("inventory:role-forbidden", refreshRole);
    return () => window.removeEventListener("inventory:role-forbidden", refreshRole);
  }, []);

  useEffect(() => {
    if (user && activePage === "login") {
      goToPage("equipment", true);
    }
  }, [user, activePage, goToPage]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-bs-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    request("GET", "/api/auth/me")
      .then((data) => setUser(data?.user || null))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  async function handleLogout() {
    try {
      await request("POST", "/api/auth/logout");
    } catch (logoutRequestError) {
      setLogoutError(logoutRequestError.message || "Nie udało się wylogować.");
      return;
    }

    setLogoutError("");
    setAuthMessage("");
    sessionStorage.removeItem("inventoryProgress");
    setUser(null);
    goToPage("equipment");
  }

  // „Sprzęt” widzi też gość, więc nie czeka na sprawdzenie sesji
  if (!authChecked && activePage !== "equipment") {
    return <div className="min-vh-100 d-flex align-items-center justify-content-center text-secondary">Sprawdzanie sesji...</div>;
  }

  const role = user?.role;
  const canSeeLogs = role === "admin" || role === "manager";

  function handleLogin(loggedUser) {
    setUser(loggedUser);
    setAuthMessage("");
    goToPage("equipment", true);
  }

  if (!user && activePage === "login") {
    return (
      <Login
        message={authMessage}
        onLogin={handleLogin}
        onBack={() => {
          setAuthMessage("");
          goToPage("equipment");
        }}
      />
    );
  }

  return (
    <>
      <header className="topbar sticky-top d-flex align-items-center justify-content-between gap-3 px-3 px-md-4 bg-white border-bottom">
        <div className="topbar-brand d-flex align-items-center gap-2 fw-semibold text-nowrap">
          <i className="bi bi-box-seam text-primary fs-5" />
          <span>Ewidencja Sprzętu</span>
        </div>

        <div className="topbar-actions d-flex align-items-center gap-3">
          {user && (
            <>
              <div className="d-flex align-items-center gap-2" title={`Rola: ${role.toUpperCase()}`}>
                <span className="avatar rounded-circle bg-primary text-white d-inline-flex align-items-center justify-content-center">
                  {role.charAt(0).toUpperCase()}
                </span>
                <div className="lh-sm d-none d-md-block">
                  <div className="small text-secondary">Rola</div>
                  <div className="small fw-semibold">{role.toUpperCase()}</div>
                </div>
              </div>
              <div className="vr d-none d-md-block" />
            </>
          )}

          <button
            className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
            type="button"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label="Zmień motyw"
          >
            <i className={theme === "light" ? "bi bi-moon" : "bi bi-sun"} />
            <span className="d-none d-sm-inline">
              {theme === "light" ? "Ciemny motyw" : "Jasny motyw"}
            </span>
          </button>

          {user && (
            <>
              <button className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2" type="button" onClick={handleLogout} aria-label="Wyloguj">
                <i className="bi bi-box-arrow-right" />
                <span className="d-none d-sm-inline">Wyloguj</span>
              </button>
            </>
          )}

          {!user && authChecked && (
            <button className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2" type="button" onClick={() => goToPage("login")} aria-label="Panel logowania">
              <i className="bi bi-box-arrow-in-right" />
              <span className="d-none d-sm-inline">Panel logowania</span>
            </button>
          )}

          {user && (
            <button className="btn btn-outline-secondary btn-sm d-sm-none" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu" aria-expanded={menuOpen}>
              <i className={menuOpen ? "bi bi-x-lg" : "bi bi-list"} />
            </button>
          )}
        </div>
      </header>

      {menuOpen && <div className="menu-backdrop d-sm-none" onClick={() => setMenuOpen(false)} />}

      <div className="d-flex flex-column flex-xl-row flex-grow-1">
        {user && <Sidebar activePage={activePage} setActivePage={goToPage} isAdmin={role === "admin"} canSeeLogs={canSeeLogs} isOpen={menuOpen} />}

        <main className="main flex-grow-1 p-3 p-md-4">
          {logoutError && (
            <div className="alert alert-danger" role="alert">
              {logoutError}
            </div>
          )}
          {activePage === "equipment" && (
            <Items
              role={role}
              search={search}
              onSearchChange={setSearch}
              statusFilter={status}
              onStatusFilterChange={setStatus}
              assignedFilter={assigned}
              onAssignedFilterChange={setAssigned}
            />
          )}

          {activePage === "inventory" && (
            user ? <InventoryPage /> : <h1 className="h4 fw-semibold mb-3">Brak uprawnień</h1>
          )}

          {activePage === "logs" && (
            canSeeLogs ? <LogsPage /> :<h1 className="h4 fw-semibold mb-3">Brak uprawnień</h1>
          )}

          {activePage === "access" && (
            role === "admin" ? <AccessPage currentUserId={user.id} /> : <h1 className="h4 fw-semibold mb-3">Brak uprawnień</h1>
          )}
        </main>
      </div>
    </>

  );
}

export default App;