import { useEffect, useRef, useState } from 'react'
import { deleteItem, getItemsWithDetails, getLocations, getStatuses, getUsers, importItems, moveItem } from '../api/items'
import { createItemsCsv, itemFromCsvRow, parseItemsCsv } from '../utils/itemsCsv'
import { getStatusDisplay } from '../utils/statuses'
import ItemForm from './ItemForm'
import Scanner from './Scanner'
import Label from './Label'

const csvHelp = 'Import dodaje nowe pozycje i aktualizuje istniejące według numeru inwentarzowego. '
  + 'Puste pola pozostawiają istniejące dane bez zmian. Wymagana kolumna inventory_number; opcjonalnie manufacturer, model, '
  + 'purchase_date (RRRR-MM-DD), purchase_price, location_id, status_id, assigned_to. ID znajdziesz w eksporcie.'

function LocationSelect({ item, locations, onMove }) {
  let currentLocation = ''
  if (item.location) {
    currentLocation = item.location.id
  }

  function handleChange(event) {
    onMove(item.id, event.target.value)
  }

  return (
    <select className="form-select form-select-sm" value={currentLocation} onChange={handleChange}>
      <option value="" disabled>Bez lokalizacji</option>
      {locations.map((location) => (
        <option key={location.id} value={location.id}>{location.building}, {location.room}</option>
      ))}
    </select>
  )
}

function Toolbar({ search, onSearchChange, statuses, statusFilter, onStatusFilterChange, showAssignedFilter, assignedFilter, onAssignedFilterChange, assignedUsers, sortBy, onSortChange, onScan, children }) {
  return (
    <div className="toolbar d-flex flex-wrap gap-2 mb-3">
      <div className="search position-relative">
        <i className="bi bi-search position-absolute top-50 translate-middle-y ms-3 text-secondary" />
        <input className={onScan ? "form-control ps-5 pe-5" : "form-control ps-5"} type="text" aria-label="Szukaj" placeholder="Szukaj po nr inwentarzowym, marce, modelu." value={search} onChange={(e) => onSearchChange(e.target.value)}/>
        {onScan && (
          <button className="scan-button btn btn-link link-secondary position-absolute top-50 end-0 translate-middle-y" type="button" title="Skanuj kod kreskowy" aria-label="Skanuj kod kreskowy" onClick={onScan}>
            <i className="bi bi-upc-scan" />
          </button>
        )}
      </div>
      <select className="form-select fw-medium" aria-label="Status" value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value)}>
        <option value="Wszystkie">Status: Wszystkie</option>
        {statuses.map(({ id, name }) => <option key={id} value={id}>Status: {getStatusDisplay(name).label}</option>)}
      </select>
      {showAssignedFilter && (
        <select className="form-select fw-medium" aria-label="Przypisany" value={assignedFilter} onChange={(e) => onAssignedFilterChange(e.target.value)}>
          <option value="Wszyscy">Przypisany: Wszyscy</option>
          <option value="Nikt">Przypisany: Nikt</option>
          {assignedUsers.map((user) => (
            <option key={user.id} value={user.id}>Przypisany: {user.email}</option>
          ))}
        </select>
      )}
      <select className="form-select fw-medium sort-select" aria-label="Sortowanie" value={sortBy} onChange={(event) => onSortChange(event.target.value)}>
        <option value="inventory_number">Sortuj: numer inwentarzowy</option>
        <option value="manufacturer">Sortuj: producent</option>
        <option value="model">Sortuj: model</option>
      </select>
      {children}
    </div>
  )
}

function Items({ role, search, onSearchChange, statusFilter, onStatusFilterChange, assignedFilter, onAssignedFilterChange }) {
  const [items, setItems] = useState([])
  const [locations, setLocations] = useState([])
  const [statuses, setStatuses] = useState([])
  const [statusesError, setStatusesError] = useState('')
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [deletingItemId, setDeletingItemId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [showScanner, setShowScanner] = useState(false)
  const [scannedNumber, setScannedNumber] = useState('')
  const [labelItem, setLabelItem] = useState(null)
  const [sortBy, setSortBy] = useState('inventory_number')
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState(null)
  const importInputRef = useRef(null)

  const canMove = role === 'manager'
  const isAdmin = role === 'admin'
  const showAssignedFilter = Boolean(role)
  const usersById = new Map()
  for (const item of items) {
    const user = item.assignedUser
    if (user?.id != null && user.email) {
      usersById.set(user.id, { id: user.id, email: user.email })
    }
  }
  const assignedUsers = [...usersById.values()].sort((first, second) => first.email.localeCompare(second.email))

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

  async function loadStatuses() {
    try {
      setStatuses(await getStatuses())
    } catch (error) {
      setStatusesError(error.message)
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
    loadStatuses()
  }, [])

  // rola przychodzi chwilę po starcie strony, więc użytkowników pobieramy po jej zmianie
  useEffect(() => {
    loadUsers()
  }, [isAdmin])

  useEffect(() => {
    document.body.style.overflow = showForm || showScanner || labelItem ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [showForm, showScanner, labelItem])

  useEffect(() => {
    if (!showForm && !showScanner && !labelItem) return

    function handleEscape(event) {
      if (event.key !== 'Escape') return
      if (labelItem) {
        setLabelItem(null)
      } else if (showScanner) {
        setShowScanner(false)
      } else {
        setShowForm(false)
        setEditingItem(null)
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [showForm, showScanner, labelItem])

  function openForm() {
    setEditingItem(null)
    setScannedNumber('')
    setShowForm(true)
  }

  function handleScan(code) {
    setShowScanner(false)
    onStatusFilterChange('Wszystkie')
    onAssignedFilterChange('Wszyscy')
    const found = items.some((item) => item.inventory_number === code)
    if (!found && isAdmin) {
      setEditingItem(null)
      setScannedNumber(code)
      setShowForm(true)
    } else {
      onSearchChange(code)
    }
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
      const [availableLocations, availableUsers, currentItems] = await Promise.all([
        getLocations(),
        getUsers(),
        getItemsWithDetails(),
      ])
      const locationIds = new Set(availableLocations.map((location) => Number(location.id)))
      const userIds = new Set(availableUsers.map((user) => Number(user.id)))
      const errors = []
      const itemsByNumber = new Map(currentItems.map((item) => [item.inventory_number, item]))
      const rowsToSend = []
      const linesToSend = []

      for (const record of records) {
        try {
          const inventoryNumber = record.values.inventory_number?.trim() ?? ''
          const existingItem = itemsByNumber.get(inventoryNumber)
          rowsToSend.push(itemFromCsvRow(record.values, { locationIds, userIds }, existingItem))
          linesToSend.push(record.line)
        } catch (importError) {
          errors.push(`Wiersz ${record.line}: ${importError.message}`)
        }
      }

      let added = 0
      let updated = 0
      let unchanged = 0
      if (rowsToSend.length > 0) {
        const result = await importItems(rowsToSend)
        added = result.added
        updated = result.updated
        unchanged = result.unchanged
        // serwer zwraca pozycję w wysłanej liście, a nie numer wiersza w pliku
        for (const rowError of result.errors) {
          errors.push(`Wiersz ${linesToSend[rowError.index]}: ${rowError.error}`)
        }
      }

      if (added > 0 || updated > 0) {
        await loadItems()
      }
      setImportResult({ added, updated, unchanged, total: records.length, errors })
    } catch (importError) {
      setImportResult({ fatalError: importError.message, errors: [] })
    } finally {
      setIsImporting(false)
    }
  }

  const toolbarProps = {
    search,
    onSearchChange,
    statuses,
    statusFilter,
    onStatusFilterChange,
    showAssignedFilter,
    assignedFilter,
    onAssignedFilterChange,
    assignedUsers,
    sortBy,
    onSortChange: setSortBy,
  }

  if (isLoading) {
    return (
      <>
        <Toolbar {...toolbarProps} />
        <p className="text-secondary p-3">Ładowanie sprzętu...</p>
      </>
    )
  }

  if (error) {
    return (
      <>
        <Toolbar {...toolbarProps} />
        <p className="text-secondary p-3">Nie udało się pobrać sprzętu: {error}</p>
      </>
    )
  }

  let addButton = null
  if (isAdmin && !showForm) {
    addButton = (
      <button className="btn btn-primary d-flex align-items-center justify-content-center gap-2 ms-auto" type="button" onClick={openForm}>
        <i className="bi bi-plus-lg" />
        Dodaj sprzęt
      </button>
    )
  }

  let form = null
  if (showForm) {
    form = (
      <div className="modal item-modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down">
          <div className="modal-content border-0 shadow-lg">
            <div className="modal-header bg-body-tertiary">
              <h2 className="modal-title fs-6 fw-semibold">{editingItem ? `Edycja: ${[editingItem.manufacturer, editingItem.model].filter((value) => typeof value === 'string' && value.trim()).join(' ') || editingItem.inventory_number}` : 'Dodaj nowy sprzęt'}</h2>
              {editingItem && (
                <button type="button" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 ms-auto" onClick={() => setLabelItem(editingItem)}>
                  <i className="bi bi-upc" />
                  Naklejka
                </button>
              )}
            </div>
            <ItemForm
              key={editingItem?.id || 'new'}
              item={editingItem}
              scannedNumber={scannedNumber}
              locations={locations}
              statuses={statuses}
              users={users}
              onSaved={handleSaved}
              onCancel={closeForm}
            />
          </div>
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
    const matchesStatus = statusFilter === "Wszystkie" || String(item.status?.id) === statusFilter
    const matchesAssigned = !showAssignedFilter || assignedFilter === "Wszyscy"
      || (assignedFilter === "Nikt" && !item.assignedUser)
      || String(item.assignedUser?.id) === assignedFilter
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
    <>
      <Toolbar {...toolbarProps} onScan={isAdmin || canMove ? () => setShowScanner(true) : null}>
        {addButton}
        {isAdmin && (
          <>
            <button
              className="btn btn-outline-secondary d-flex align-items-center gap-2"
              type="button"
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
              title={csvHelp}
            >
              <i className="bi bi-upload" />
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
        <button className="btn btn-outline-secondary d-flex align-items-center gap-2" type="button" onClick={handleExport} disabled={items.length === 0}>
          <i className="bi bi-download" />
          Eksportuj CSV
        </button>
      </Toolbar>
      {importResult && (
        <div className="items-import-result" role={importResult.errors.length ? 'alert' : 'status'}>
          {importResult.fatalError ? (
            <p>Import przerwany: {importResult.fatalError}</p>
          ) : (
            <p>Import zakończony: dodano {importResult.added}, zaktualizowano {importResult.updated}, bez zmian {importResult.unchanged} z {importResult.total} pozycji.</p>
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
      {statusesError && <p className="text-danger mb-3" role="alert">Nie udało się pobrać statusów: {statusesError}</p>}
      {showScanner && <Scanner onScan={handleScan} onClose={() => setShowScanner(false)} />}
      {labelItem && <Label item={labelItem} onClose={() => setLabelItem(null)} />}
      <div className="card items-card overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 items-table">
            <thead>
              <tr>
                <th>Nr inwentarzowy</th>
                <th>Producent i model</th>
                <th>Lokalizacja</th>
                {showAssignedFilter && <th>Przypisany do</th>}
                <th>Status</th>
                {moveHeader}
                {isAdmin && <th>Akcje</th>}
              </tr>
            </thead>
            <tbody>
              {sortedItems.map((item) => {
                const status = getStatusDisplay(item.status?.name)

                let moveCell = null
                if (canMove) {
                  moveCell = (
                    <td data-label="Przenieś do">
                      <LocationSelect item={item} locations={locations} onMove={handleMove} />
                    </td>
                  )
                }

                return (
                  <tr key={item.id}>
                    <td>
                      <span className="inventory-tag badge font-monospace fw-medium text-body bg-body-tertiary border">{item.inventory_number}</span>
                    </td>
                    <td className="product fw-medium text-body">{[item.manufacturer, item.model].filter((value) => typeof value === 'string' && value.trim()).join(' ') || <span className="text-secondary">—</span>}</td>
                    <td data-label="Lokalizacja">
                      {item.location ? `${item.location.building}, ${item.location.room}` : <span className="text-secondary">—</span>}
                    </td>
                    {showAssignedFilter && <td data-label="Przypisany do">{item.assignedUser?.email || <span className="text-secondary">—</span>}</td>}
                    <td data-label="Status">
                      <span className="d-inline-flex align-items-center gap-2 fw-medium">
                        <span className={`status-dot rounded-circle ${status.variant}`} />
                        {status.label}
                      </span>
                    </td>
                    {moveCell}
                    {isAdmin && (
                      <td className="actions-cell">
                        <div className="row-actions d-flex gap-1">
                          <button type="button" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1" onClick={() => openEditForm(item)}>
                            <i className="bi bi-pencil" />
                            Edytuj
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                            onClick={() => handleDelete(item)}
                            disabled={deletingItemId !== null}
                          >
                            <i className="bi bi-trash" />
                            {deletingItemId === item.id ? 'Usuwanie...' : 'Usuń'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {actionError && <p className="text-danger p-3 mb-0" role="alert">{actionError}</p>}
        {visibleItems.length === 0 && <p className="text-secondary p-3 mb-0">Brak sprzętu do wyświetlenia.</p>}
      </div>
    </>
  )
}

export default Items
