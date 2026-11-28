import { useEffect, useRef } from 'react'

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
