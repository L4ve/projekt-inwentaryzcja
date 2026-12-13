const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:4000");

function notifyIfUnauthorized(response) {
  if (response.status === 401) {
    window.dispatchEvent(new Event("inventory:session-expired"));
  }
}

export async function getItems() {
  const response = await fetch(`${API_URL}/api/items`, {
    credentials: "include",
  });
  notifyIfUnauthorized(response);

  if (!response.ok) {
    throw new Error('Nie udało się pobrać itemów');
  }

  return await response.json();
}

export async function getItemsWithDetails() {
  const response = await fetch(`${API_URL}/api/items/details`, {
    credentials: "include",
  });
  notifyIfUnauthorized(response);

  if (!response.ok) {
    throw new Error('Nie udało się pobrać szczegółów sprzętu');
  }

  return await response.json();
}

export async function getLocations() {
  const response = await fetch(`${API_URL}/api/locations`, {
    credentials: "include",
  });
  notifyIfUnauthorized(response);

  if (!response.ok) {
    throw new Error('Nie udało się pobrać lokalizacji');
  }

  return await response.json();
}

export async function getUsers() {
  const response = await fetch(`${API_URL}/api/admin/users`, {
    credentials: "include",
  });
  notifyIfUnauthorized(response);
  if (!response.ok) {
    throw new Error("Nie udało się pobrać użytkowników");
  }
  return response.json();
}

async function send(method, path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  notifyIfUnauthorized(response);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Coś poszło nie tak');
  }

  return data;
}

export function moveItem(id, locationId) {
  return send("PATCH", `/api/items/${id}/location`, { location_id: locationId });
}

export function createItem(item) {
  return send("POST", "/api/items", item);
}

// cały plik CSV w jednym zapytaniu
export function importItems(items) {
  return send("POST", "/api/items/import", { items });
}

export function updateItem(id, item) {
  return send("PATCH", `/api/items/${id}`, item);
}

export function deleteItem(id) {
  return send("DELETE", `/api/items/${id}`);
}
