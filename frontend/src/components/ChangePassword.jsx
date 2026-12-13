import { useState } from "react";

// Okienko zmiany hasła.
// isOwnAccount = true  -> admin zmienia swoje hasło (trzeba podać obecne)
// isOwnAccount = false -> admin ustawia nowe hasło innej osobie
function ChangePassword({ apiUrl, user, isOwnAccount, onClose, onSessionExpired }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (newPassword.length < 12) {
      return setError("Nowe hasło musi mieć co najmniej 12 znaków.");
    }
    if (newPassword.trim() === "") {
      return setError("Hasło nie może składać się z samych spacji.");
    }
    if (newPassword !== repeatPassword) {
      return setError("Hasła nie są takie same.");
    }

    let url = `${apiUrl}/api/admin/users/${user.id}/password`;
    let body = { password: newPassword };
    if (isOwnAccount) {
      url = `${apiUrl}/api/admin/password`;
      body = { currentPassword, newPassword };
    }

    setIsSaving(true);

    try {
      const response = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Nie udało się zmienić hasła.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      setMessage(data.message);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal item-modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered modal-fullscreen-sm-down">
        <form className="modal-content border-0 shadow-lg" onSubmit={handleSubmit}>
          <div className="modal-header bg-body-tertiary">
            <h2 className="modal-title fs-6 fw-semibold text-break">
              {isOwnAccount ? "Zmiana hasła" : `Nowe hasło: ${user.email}`}
            </h2>
          </div>

          <div className="modal-body">
            {isOwnAccount && (
              <>
                <label className="form-label" htmlFor="current-password">Obecne hasło</label>
                <input className="form-control mb-3" id="current-password" type="password" maxLength="256" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
              </>
            )}

            <label className="form-label" htmlFor="new-password">Nowe hasło (min. 12 znaków)</label>
            <input className="form-control mb-3" id="new-password" type="password" minLength="12" maxLength="128" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" required />

            <label className="form-label" htmlFor="repeat-password">Powtórz nowe hasło</label>
            <input className="form-control" id="repeat-password" type="password" minLength="12" maxLength="128" value={repeatPassword} onChange={(event) => setRepeatPassword(event.target.value)} autoComplete="new-password" required />

            {!isOwnAccount && (
              <p className="text-secondary small mt-3 mb-0">Ta osoba zostanie wylogowana ze wszystkich urządzeń.</p>
            )}
            {error && <p className="text-danger mt-3 mb-0" role="alert">{error}</p>}
            {message && <p className="text-success-emphasis mt-3 mb-0" role="status">{message}</p>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Zamknij</button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? "Zapisywanie..." : "Zapisz hasło"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ChangePassword;
