import { useEffect, useRef, useState } from 'react'
import { createItem, deleteItem, getItemsWithDetails, getLocations, getUsers, moveItem } from '../api/items'
import { createItemsCsv, itemFromCsvRow, parseItemsCsv } from '../utils/itemsCsv'
import ItemForm from './ItemForm'

const statusLabels = {
  active: { label: 'Aktywny', variant: 'active' },
  in_repair: { label: 'W naprawie', variant: 'repair' },
  in_storage: { label: 'W magazynie', variant: 'archive' },
  retired: { label: 'Wycofany', variant: 'archive' },
  lost: { label: 'Zaginiony', variant: 'damaged' },
}

function LocationSelect({ item, locations, onMove }) {
  let currentLocation = ''
  if (item.location) {
    currentLocation = item.location.id
  }

  function handleChange(event) {
    onMove(item.id, event.target.value)
  }

  return (
    <select value={currentLocation} onChange={handleChange}>
      <option value="" disabled>Bez lokalizacji</option>
      {locations.map((location) => (
        <option key={location.id} value={location.id}>{location.building}, {location.room}</option>
      ))}
    </select>
  )
}

function Items({ role, search, statusFilter, assignedFilter, onAssignedUsersChange }) {
  const [items, setItems] = useState([])
  const [locations, setLocations] = useState([])
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [deletingItemId, setDeletingItemId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [sortBy, setSortBy] = useState('inventory_number')
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState(null)
  const importInputRef = useRef(null)

  const canMove = role === 'admin' || role === 'manager'
  const isAdmin = role === 'admin'

  async function loadItems() {
    try {
      setError('')
      setItems(await getItemsWithDetails())
    } catch (error) {
      setError(error.message)
    } finally {
      setIsLoading(false)
    }
  }

  async function loadLocations() {
    try {
      setLocations(await getLocations())
    } catch {
      setLocations([])
    }
  }

  async function loadUsers() {
    if (!isAdmin) return
    try {
      setUsers(await getUsers())
    } catch {
      setUsers([])
    }
  }

  useEffect(() => {
    loadItems()
    loadLocations()
    loadUsers()
  }, [])

  useEffect(() => {
    const roles = [...new Set(items
      .map((item) => item.assignedUser?.UserRole?.role)
      .filter(Boolean))]
      .sort((first, second) => first.localeCompare(second))
    onAssignedUsersChange(roles)
  }, [items, onAssignedUsersChange])

  function openForm() {
    setEditingItem(null)
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingItem(null)
  }

  async function handleSaved() {
    setShowForm(false)
    setEditingItem(null)
    await loadItems()
  }

  function openEditForm(item) {
    setEditingItem(item)
    setShowForm(true)
  }

  async function handleMove(id, locationId) {
    try {
      await moveItem(id, locationId)
      loadItems()
    } catch (moveError) {
      alert(moveError.message)
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Czy na pewno usunąć sprzęt ${item.inventory_number}? Tej operacji nie można cofnąć.`)) {
      return
    }

    try {
      setDeletingItemId(item.id)
      setActionError('')
      await deleteItem(item.id)
      await loadItems()
    } catch (deleteError) {
      setActionError(deleteError.message)
    } finally {
      setDeletingItemId(null)
    }
  }

  function handleExport() {
    const blob = new Blob([createItemsCsv(items)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ewidencja-sprzetu-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  async function handleImport(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setIsImporting(true)
    setImportResult(null)

    try {
      const records = parseItemsCsv(await file.text())
      const [availableLocations, availableUsers] = await Promise.all([getLocations(), getUsers()])
      const locationIds = new Set(availableLocations.map((location) => Number(location.id)))
      const userIds = new Set(availableUsers.map((user) => Number(user.id)))
      const errors = []
      let imported = 0

      for (const record of records) {
        try {
          await createItem(itemFromCsvRow(record.values, { locationIds, userIds }))
          imported += 1
        } catch (importError) {
          errors.push(`Wiersz ${record.line}: ${importError.message}`)
        }
      }

      if (imported > 0) {
        await loadItems()
      }
      setImportResult({ imported, total: records.length, errors })
    } catch (importError) {
      setImportResult({ fatalError: importError.message, errors: [] })
    } finally {
      setIsImporting(false)
    }
  }

  if (isLoading) {
    return <p className="items-message">Ładowanie sprzętu...</p>
  }

  if (error) {
    return <p className="items-message">Nie udało się pobrać sprzętu: {error}</p>
  }

  let tableClass = 'table-wrapper items'
  if (canMove) {
    tableClass = 'table-wrapper items with-actions'
  }

  // Zmieniono: formularz renderuje się jako elegancki box na środku ekranu (modal)
  let form = null
  if (showForm) {
    form = (
      <div className="modal-overlay">
        <div className="modal-box">
          <h2>{editingItem ? `Edycja: ${editingItem.manufacturer} ${editingItem.model}` : 'Dodaj nowy sprzęt'}</h2>
          <ItemForm 
            key={editingItem?.id || 'new'} 
            item={editingItem} 
            locations={locations} 
            users={users} 
            onSaved={handleSaved} 
            onCancel={closeForm} 
          />
        </div>
      </div>
    )
  }

  let moveHeader = null
  if (canMove) {
    moveHeader = <th>Przenieś do</th>
  }

  const normalizedSearch = search.trim().toLowerCase()
  const visibleItems = items.filter((item) => {
    const searchableText = [
      item.inventory_number,
      item.manufacturer,
      item.model,
      item.location?.building,
      item.location?.room,
      item.assignedUser?.email,
    ].filter(Boolean).join(" ").toLowerCase()
    const matchesSearch = !normalizedSearch || searchableText.includes(normalizedSearch)
    const matchesStatus = statusFilter === "Wszystkie" || item.status?.name === statusFilter
    const matchesAssigned = assignedFilter === "Wszyscy"
      || (assignedFilter === "Nikt" && !item.assignedUser)
      || item.assignedUser?.UserRole?.role === assignedFilter
    return matchesSearch && matchesStatus && matchesAssigned
  })

  function compareItems(a, b) {
    let first = a[sortBy]
    let second = b[sortBy]

    if (first === null) {
      first = ''
    }
    if (second === null) {
      second = ''
    }

    return String(first).localeCompare(String(second), 'pl')
  }

  const sortedItems = visibleItems.slice().sort(compareItems)

  return (
    <div className={tableClass}>
      <div className="items-toolbar">
        {isAdmin && !showForm && (
          <button className="add-button" type="button" onClick={openForm}>Dodaj sprzęt</button>
        )}
        {isAdmin && (
          <>
            <button
              className="csv-button"
              type="button"
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
            >
              {isImporting ? 'Importowanie...' : 'Importuj CSV'}
            </button>
            <input
              ref={importInputRef}
              className="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={handleImport}
              disabled={isImporting}
              aria-label="Wybierz plik CSV do importu"
            />
          </>
        )}
        <button className="csv-button" type="button" onClick={handleExport} disabled={items.length === 0}>
          Eksportuj CSV
        </button>
        <select className="sort-select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
          <option value="inventory_number">Sortuj: numer inwentarzowy</option>
          <option value="manufacturer">Sortuj: producent</option>
          <option value="model">Sortuj: model</option>
        </select>
      </div>
      {isAdmin && (
        <p className="items-csv-help">
          CSV: wymagane inventory_number; opcjonalnie manufacturer, model, purchase_date (RRRR-MM-DD),
          purchase_price, location_id, status_id (1–5), assigned_to. ID znajdziesz w eksporcie.
        </p>
      )}
      {importResult && (
        <div className="items-import-result" role={importResult.errors.length ? 'alert' : 'status'}>
          {importResult.fatalError ? (
            <p>Import przerwany: {importResult.fatalError}</p>
          ) : (
            <p>Import zakończony: dodano {importResult.imported} z {importResult.total} pozycji.</p>
          )}
          {importResult.errors.length > 0 && (
            <ul>
              {importResult.errors.slice(0, 10).map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          {importResult.errors.length > 10 && (
            <p>Pozostałe błędy pominięto ({importResult.errors.length - 10}).</p>
          )}
        </div>
      )}
      {form}
      <table>
        <thead>
          <tr>
            <th>Nr inwentarzowy</th>
            <th>Producent i model</th>
            <th>Lokalizacja</th>
            <th>Przypisany do</th>
            <th>Status</th>
            {isAdmin && <th>Edytuj</th>}
            {isAdmin && <th>Usuń</th>}
            {moveHeader}
          </tr>
        </thead>
        <tbody>
          {sortedItems.map((item) => {
            const status = statusLabels[item.status?.name] ?? { label: item.status?.name ?? 'Nieznany', variant: 'archive',}

            let moveCell = null
            if (canMove) {
              moveCell = (
                <td>
                  <LocationSelect item={item} locations={locations} onMove={handleMove} />
                </td>
              )
            }

            return (
              <tr key={item.id}>
                <td className="inventory">{item.inventory_number}</td>
                <td className="product">{item.manufacturer} {item.model}</td>
                <td>
                  {item.location ? `${item.location.building}, ${item.location.room}` : <span className="dash">—</span>}</td>
                <td>{item.assignedUser?.email || <span className="dash">—</span>}</td>
                <td>
                  <span className={`status-pill ${status.variant}`}>
                    <span className="status-pill-dot" />{status.label}</span>
                </td>
                {isAdmin && (
                  <td>
                    <button type="button" className="edit-button" onClick={() => openEditForm(item)}>
                      Edytuj
                    </button>
                  </td>
                )}
                {isAdmin && (
                  <td>
                    <button
                      type="button"
                      className="danger-button"
                      onClick={() => handleDelete(item)}
                      disabled={deletingItemId !== null}
                    >
                      {deletingItemId === item.id ? 'Usuwanie...' : 'Usuń'}
                    </button>
                  </td>
                )}
                {moveCell}
              </tr>
            )
          })}
        </tbody>
      </table>
      {actionError && <p className="items-message table-error" role="alert">{actionError}</p>}
      {visibleItems.length === 0 && <p className="items-message">Brak sprzętu do wyświetlenia.</p>}
    </div>
  )
}

export default Items