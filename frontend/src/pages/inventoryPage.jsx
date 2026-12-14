import { useEffect, useState } from "react";
import { getItemsWithDetails, getLocations } from "../api/items";
import { ScannerView, beep, unlockSound } from "../components/Scanner";
import { printLabelSheet } from "../components/Label";

const inventoryProgressKey = "inventoryProgress";

function getSavedProgress() {
  try {
    const savedProgress = JSON.parse(sessionStorage.getItem(inventoryProgressKey) || "{}");
    return {
      locationId: typeof savedProgress.locationId === "string" ? savedProgress.locationId : "",
      scannedCodes: Array.isArray(savedProgress.scannedCodes)
        ? savedProgress.scannedCodes.filter((code) => typeof code === "string")
        : [],
    };
  } catch {
    return { locationId: "", scannedCodes: [] };
  }
}

function ResultList({ title, color, rows }) {
  return (
    <div className="card overflow-hidden">
      <h2 className="card-header bg-body-tertiary fs-6 fw-semibold py-3 mb-0 d-flex align-items-center gap-2">
        <span className={`status-dot rounded-circle ${color}`} />
        {title}
        <span className="badge text-bg-light border ms-auto">{rows.length}</span>
      </h2>
      <ul className="list-group list-group-flush">
        {rows.map((row) => (
          <li key={row.code} className="list-group-item d-flex flex-wrap gap-2 align-items-center">
            <span className="inventory-tag badge font-monospace fw-medium text-body bg-body-tertiary border">{row.code}</span>
            <span className="text-body">{row.text}</span>
          </li>
        ))}
        {rows.length === 0 && <li className="list-group-item text-secondary">Brak</li>}
      </ul>
    </div>
  );
}

function productName(item) {
  return [item.manufacturer, item.model].filter(Boolean).join(" ") || "Bez nazwy";
}

function locationName(location) {
  return location ? `${location.building}, ${location.room}` : "bez lokalizacji";
}

function InventoryPage() {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [savedProgress] = useState(getSavedProgress);
  const [locationId, setLocationId] = useState(savedProgress.locationId);
  const [scannedCodes, setScannedCodes] = useState(savedProgress.scannedCodes);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getItemsWithDetails().then(setItems).catch((loadError) => setError(loadError.message));
    getLocations().then(setLocations).catch((loadError) => setError(loadError.message));
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(inventoryProgressKey, JSON.stringify({ locationId, scannedCodes }));
    } catch {
      // W trybie prywatnym przeglądarka może nie pozwolić na zapis.
    }
  }, [locationId, scannedCodes]);

  function handleScan(code) {
    if (scannedCodes.includes(code)) {
      return;
    }
    beep(items.some((item) => item.inventory_number === code));
    setScannedCodes((previousCodes) => {
      if (previousCodes.includes(code)) {
        return previousCodes;
      }
      return [...previousCodes, code];
    });
  }

  function toggleScanning() {
    unlockSound();
    setIsScanning(!isScanning);
  }

  function changeLocation(event) {
    if (scannedCodes.length > 0 && !window.confirm("Usunąć zeskanowane kody?")) {
      event.target.value = locationId;
      return;
    }
    setLocationId(event.target.value);
    setScannedCodes([]);
  }

  function clearScannedCodes() {
    if (scannedCodes.length > 0 && !window.confirm("Usunąć zeskanowane kody?")) {
      return;
    }
    setScannedCodes([]);
  }

  const selectedId = Number(locationId);

  function isInSelectedRoom(item) {
    return item.location?.id === selectedId;
  }

  function isScanned(item) {
    return scannedCodes.includes(item.inventory_number);
  }

  function isInDatabase(code) {
    return items.some((item) => item.inventory_number === code);
  }

  const expectedItems = items.filter((item) => isInSelectedRoom(item));
  const foundItems = expectedItems.filter((item) => isScanned(item));
  const missingItems = expectedItems.filter((item) => !isScanned(item));
  const wrongPlaceItems = items.filter((item) => isScanned(item) && !isInSelectedRoom(item));
  const unknownCodes = scannedCodes.filter((code) => !isInDatabase(code));

  function itemRow(item) {
    return { code: item.inventory_number, text: productName(item) };
  }

  function wrongPlaceRow(item) {
    return { code: item.inventory_number, text: `${productName(item)} (w bazie: ${locationName(item.location)})` };
  }

  function unknownRow(code) {
    return { code, text: "Nie ma w bazie" };
  }

  return (
    <div>
      <h1 className="h4 fw-semibold mb-3">Inwentaryzacja</h1>
      {error && <p className="text-danger mb-3" role="alert">{error}</p>}
      <div className="card mb-3">
        <div className="card-body d-flex flex-wrap gap-2 align-items-center">
          <select className="form-select w-auto flex-grow-1" aria-label="Sala" value={locationId} onChange={changeLocation}>
            <option value="">Wybierz salę</option>
            {locations.map((location) => <option key={location.id} value={location.id}>{locationName(location)}</option>)}
          </select>
          <button className="btn btn-primary d-flex align-items-center gap-2" type="button" disabled={!locationId} onClick={toggleScanning}>
            <i className={isScanning ? "bi bi-stop-circle" : "bi bi-upc-scan"} />
            {isScanning ? "Zakończ skanowanie" : "Rozpocznij skanowanie"}
          </button>
          <button className="btn btn-outline-secondary" type="button" disabled={scannedCodes.length === 0} onClick={clearScannedCodes}>Wyczyść</button>
          <button className="btn btn-outline-secondary d-flex align-items-center gap-2" type="button" disabled={expectedItems.length === 0} onClick={() => printLabelSheet(expectedItems)}>
            <i className="bi bi-printer" />
            Drukuj naklejki sali
          </button>
        </div>
        {isScanning && locationId && (
          <div className="card-body border-top">
            <ScannerView onScan={handleScan} />
          </div>
        )}
      </div>
      {locationId && (
        <>
          <p className="fw-medium mb-3">Znaleziono {foundItems.length} z {expectedItems.length} sprzętów przypisanych do tej sali.</p>
          <div className="inventory-results">
            <ResultList title="Znalezione" color="active" rows={foundItems.map(itemRow)} />
            <ResultList title="Brakuje" color="damaged" rows={missingItems.map(itemRow)} />
            <ResultList title="Z innej sali" color="repair" rows={wrongPlaceItems.map(wrongPlaceRow)} />
            <ResultList title="Nieznane kody" color="archive" rows={unknownCodes.map(unknownRow)} />
          </div>
        </>
      )}
    </div>
  );
}

export default InventoryPage;
