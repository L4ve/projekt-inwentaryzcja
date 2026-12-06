import { useRef, useState } from "react";
import { createItem, updateItem } from "../api/items";

const statuses = [
  ["1", "Aktywny"],
  ["2", "W naprawie"],
  ["3", "W magazynie"],
  ["4", "Wycofany"],
  ["5", "Zaginiony"],
];

// Zwraca tablicę komunikatów błędów. Pusta tablica = dane poprawne.
// Eksportowana osobno, żeby dało się ją testować jednostkowo.
export function validateItem(data) {
  const errors = [];

  const inventoryNumber = typeof data?.inventory_number === "string" ? data.inventory_number.trim() : "";
  if (inventoryNumber === "") {
    errors.push("Numer inwentarzowy jest wymagany.");
  } else if (inventoryNumber.startsWith("-")) {
    errors.push("Numer inwentarzowy nie może zaczynać się od myślnika.");
  }

  const price = data?.purchase_price;
  if (price !== null && price !== undefined) {
    if (typeof price !== "number" || Number.isNaN(price)) {
      errors.push("Cena musi być liczbą.");
    } else if (price < 0) {
      errors.push("Cena nie może być ujemna.");
    }
  }

  return errors;
}

function ItemForm({ item, scannedNumber, locations, users, onSaved, onCancel }) {
  const [inventoryNumber, setInventoryNumber] = useState(item?.inventory_number || scannedNumber || "");
  const [manufacturer, setManufacturer] = useState(item?.manufacturer || "");
  const [model, setModel] = useState(item?.model || "");
  const [purchaseDate, setPurchaseDate] = useState(item?.purchase_date || "");
  const [purchasePrice, setPurchasePrice] = useState(item?.purchase_price?.toString() || "");
  const [locationId, setLocationId] = useState(item?.location_id?.toString() || "");
  const [statusId, setStatusId] = useState(item?.status_id?.toString() || item?.status?.id?.toString() || "1");
  const [assignedTo, setAssignedTo] = useState(item?.assigned_to?.toString() || item?.assignedUser?.id?.toString() || "");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  function changeInventoryNumber(event) {
    setInventoryNumber(event.target.value);
  }

  function changeManufacturer(event) {
    setManufacturer(event.target.value);
  }

  function changeModel(event) {
    setModel(event.target.value);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (savingRef.current) return;
    setError("");

    const data = {
      inventory_number: inventoryNumber.trim(),
      manufacturer: manufacturer.trim() || null,
      model: model.trim() || null,
      purchase_date: purchaseDate || null,
      purchase_price: purchasePrice === "" ? null : Number(purchasePrice),
      location_id: locationId === "" ? null : Number(locationId),
      status_id: Number(statusId),
      assigned_to: assignedTo === "" ? null : Number(assignedTo),
    };

    const validationErrors = validateItem(data);
    if (validationErrors.length > 0) {
      setError(validationErrors.join(" "));
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      if (item) {
        await updateItem(item.id, data);
      } else {
        await createItem(data);
      }
      onSaved();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  let errorMessage = null;
  if (error) {
    errorMessage = <p className="col-12 text-danger small mb-0">{error}</p>;
  }

  return (
    <form className="item-form" onSubmit={handleSubmit}>
      <div className="modal-body row g-3 mx-0 px-2">
        <label className="col-12 form-label small fw-medium mb-0">Numer inwentarzowy<input className="form-control font-monospace mt-1" value={inventoryNumber} onChange={changeInventoryNumber} required maxLength="100" /></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Producent<input className="form-control mt-1" value={manufacturer} onChange={changeManufacturer} maxLength="100" /></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Model<input className="form-control mt-1" value={model} onChange={changeModel} maxLength="100" /></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Data zakupu<input className="form-control mt-1" type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} /></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Cena<input className="form-control mt-1" type="number" min="0" max="99999999.99" step="0.01" value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} /></label>
        <label className="col-12 form-label small fw-medium mb-0">Lokalizacja<select className="form-select mt-1" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
          <option value="">Bez lokalizacji</option>
          {locations.map((location) => <option key={location.id} value={location.id}>{location.building}, {location.room}</option>)}
        </select></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Status<select className="form-select mt-1" value={statusId} onChange={(event) => setStatusId(event.target.value)}>
          {statuses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label className="col-sm-6 form-label small fw-medium mb-0">Przypisany do<select className="form-select mt-1" value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}>
          <option value="">Nikt</option>
          {users.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}
        </select></label>
        {errorMessage}
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline-secondary" type="button" onClick={onCancel}>Anuluj</button>
        <button className="btn btn-primary" type="submit" disabled={isSaving}>{isSaving ? "Zapisywanie..." : item ? "Zapisz zmiany" : "Zapisz"}</button>
      </div>
    </form>
  );
}

export default ItemForm;
