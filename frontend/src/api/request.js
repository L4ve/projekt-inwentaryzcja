const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:4000");

export async function request(method, path, body) {
  const options = {
    method,
    credentials: "include",
  };

  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error("Nie udało się połączyć z serwerem. Spróbuj ponownie za chwilę.");
  }

  if (response.status === 401) {
    window.dispatchEvent(new Event("inventory:session-expired"));
  }
  if (response.status === 403) {
    window.dispatchEvent(new Event("inventory:role-forbidden"));
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Serwer nie odpowiada. Spróbuj ponownie za chwilę.");
  }

  return data;
}
