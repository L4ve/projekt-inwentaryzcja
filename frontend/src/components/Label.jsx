import { useEffect, useRef } from 'react'

const sheetStyle = `
  @page { size: A4; margin: 10mm; }
  body { margin: 0; font-family: Arial, sans-serif; display: grid; grid-template-columns: 1fr 1fr; align-content: start; gap: 4mm; }
  .label { border: 1px solid #999; border-radius: 2mm; padding: 3mm; text-align: center; break-inside: avoid; }
  .name { font-size: 10pt; font-weight: bold; margin-bottom: 2mm; }
`

export function printLabelSheet(items) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    alert('Przeglądarka zablokowała nowe okno. Zezwól na wyskakujące okna i spróbuj ponownie.')
    return
  }
  const page = printWindow.document
  page.title = 'Naklejki'

  const style = page.createElement('style')
  style.textContent = sheetStyle
  page.head.append(style)

  for (const item of items) {
    const label = page.createElement('div')
    label.className = 'label'

    const name = page.createElement('div')
    name.className = 'name'
    name.textContent = [item.manufacturer, item.model].filter(Boolean).join(' ')

    const barcode = page.createElementNS('http://www.w3.org/2000/svg', 'svg')
    window.JsBarcode(barcode, item.inventory_number, {
      format: 'CODE128',
      width: 2,
      height: 70,
      fontSize: 16,
      font: 'monospace',
      margin: 0,
      xmlDocument: page,
    })

    label.append(name, barcode)
    page.body.append(label)
  }

  printWindow.focus()
  printWindow.print()
}
function Label({ item, onClose }) {
  const barcodeRef = useRef(null)

  useEffect(() => {
    if (window.JsBarcode) {
      window.JsBarcode(barcodeRef.current, item.inventory_number, {
        format: 'CODE128',
        width: 2,
        height: 70,
        fontSize: 16,
        font: 'monospace',
        margin: 0,
      })
    }
  }, [item])

  return (
    <div className="modal item-modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h2 className="modal-title fs-6 fw-semibold">Naklejka: {item.inventory_number}</h2>
          </div>
          <div className="modal-body d-flex justify-content-center">
            <div className="label-print border rounded p-3 text-center">
              {(item.manufacturer || item.model) && <div className="small fw-semibold mb-2">{item.manufacturer} {item.model}</div>}
              <svg ref={barcodeRef} />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline-secondary" type="button" onClick={onClose}>Zamknij</button>
            <button className="btn btn-primary d-flex align-items-center gap-2" type="button" onClick={() => window.print()}>
              <i className="bi bi-printer" />
              Drukuj
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Label
