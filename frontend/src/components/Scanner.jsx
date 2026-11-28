import { useEffect, useState } from 'react'

function Scanner({ onScan, onClose }) {
  const [error, setError] = useState('')

  useEffect(() => {
    if (!window.Html5Qrcode) {
      setError('Nie udało się wczytać skanera. Odśwież stronę.')
      return
    }

    const scanner = new window.Html5Qrcode('scanner-view', {
      formatsToSupport: [window.Html5QrcodeSupportedFormats.CODE_128],
      verbose: false,
    })

    function handleCode(code) {
      onScan(code.trim())
    }

    function scanArea(width, height) {
      return { width: Math.floor(width * 0.9), height: Math.floor(height * 0.5) }
    }

    const started = scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: scanArea }, handleCode)
    started.catch(() => setError('Nie udało się włączyć aparatu. Sprawdź, czy strona ma dostęp do kamery.'))

    return () => {
      started.then(() => scanner.stop()).catch(() => {})
    }
  }, [])

  return (
    <div className="modal item-modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered modal-fullscreen-sm-down">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h2 className="modal-title fs-6 fw-semibold">Skanuj kod kreskowy</h2>
          </div>
          <div className="modal-body">
            <div id="scanner-view" className="scanner-view rounded overflow-hidden bg-dark" />
            {error ? (
              <p className="text-danger small mt-3 mb-0" role="alert">{error}</p>
            ) : (
              <p className="text-secondary small mt-3 mb-0">Nakieruj aparat na kod kreskowy z numerem inwentarzowym.</p>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline-secondary" type="button" onClick={onClose}>Anuluj</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Scanner
