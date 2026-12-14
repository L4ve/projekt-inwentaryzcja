const statusDisplay = {
  active: { label: 'Aktywny', variant: 'active' },
  in_repair: { label: 'W naprawie', variant: 'repair' },
  in_storage: { label: 'W magazynie', variant: 'archive' },
  retired: { label: 'Wycofany', variant: 'archive' },
  lost: { label: 'Zaginiony', variant: 'damaged' },
}

export function getStatusDisplay(name) {
  return statusDisplay[name] ?? { label: name ?? 'Nieznany', variant: 'archive' }
}
