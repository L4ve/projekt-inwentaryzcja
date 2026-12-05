import { useEffect, useState } from "react";

const actionNames = {
  create: "Dodanie",
  update: "Edycja",
  delete: "Usunięcie",
  status_change: "Zmiana statusu",
  assign: "Przypisanie",
  return: "Zwrot",
  login: "Logowanie",
};

function LogsPage({ apiUrl, onSessionExpired }) {
  const [logs, setLogs] = useState([]);
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${apiUrl}/api/logs`, { credentials: "include" })
      .then((response) => {
        if (response.status === 401) onSessionExpired();
        if (!response.ok) {
          throw new Error("Nie udało się pobrać logów.");
        }
        return response.json();
      })
      .then(setLogs)
      .catch((loadError) => setError(loadError.message));
  }, [apiUrl, onSessionExpired]);

  const searchText = search.trim().toLowerCase();

  function isVisible(log) {
    const matchesAction = action === "" || log.action?.name === action;
    const text = [
      log.user?.email,
      log.item?.inventory_number,
      log.details,
    ].filter(Boolean).join(" ").toLowerCase();

    return matchesAction && text.includes(searchText);
  }

  const visibleLogs = logs.filter(isVisible);

  return (
    <div>
      <h1 className="h4 fw-semibold mb-3">Logi</h1>

      <div className="d-flex flex-wrap gap-2 mb-3">
        <input
          className="form-control w-auto flex-grow-1"
          type="text"
          aria-label="Szukaj w logach"
          placeholder="Szukaj po numerze, emailu lub opisie"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          className="form-select w-auto"
          aria-label="Akcja"
          value={action}
          onChange={(event) => setAction(event.target.value)}
        >
          <option value="">Wszystkie akcje</option>
          {Object.entries(actionNames).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {error && (
        <p className="text-danger mb-3" role="alert">{error}</p>
      )}

      <div className="card overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>Kiedy</th>
                <th>Kto</th>
                <th>Co</th>
                <th>Sprzęt</th>
                <th>Szczegóły</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map((log) => (
                <tr key={log.id}>
                  <td className="text-nowrap">
                    {new Date(log.created_at).toLocaleString("pl-PL")}
                  </td>
                  <td>{log.user?.email}</td>
                  <td className="text-nowrap">
                    {actionNames[log.action?.name] || log.action?.name}
                  </td>
                  <td className="font-monospace text-nowrap">
                    {log.item?.inventory_number || "—"}
                  </td>
                  <td>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {visibleLogs.length === 0 && (
          <p className="text-secondary p-3 mb-0">Brak wpisów.</p>
        )}
      </div>
    </div>
  );
}

export default LogsPage;