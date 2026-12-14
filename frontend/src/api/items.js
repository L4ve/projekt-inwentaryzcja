import { request } from "./request";

export async function getItemsWithDetails() {
  return request("GET", "/api/items/details");
}

export async function getLocations() {
  return request("GET", "/api/locations");
}

export async function getStatuses() {
  return request("GET", "/api/statuses");
}

export async function getUsers() {
  return request("GET", "/api/admin/users");
}

async function send(method, path, body) {
  return request(method, path, body);
}

export function moveItem(id, locationId) {
  return send("PATCH", `/api/items/${id}/location`, { location_id: locationId });
}

export function createItem(item) {
  return send("POST", "/api/items", item);
}

export function importItems(items) {
  return send("POST", "/api/items/import", { items });
}

export function updateItem(id, item) {
  return send("PATCH", `/api/items/${id}`, item);
}

export function deleteItem(id) {
  return send("DELETE", `/api/items/${id}`);
}
