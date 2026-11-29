import { useEffect, useState } from 'react'
let audioContext = null

export function unlockSound() {
  if (!audioContext) {
    audioContext = new AudioContext()
  }
  audioContext.resume()
}

export function beep(isKnownCode) {
  if (!audioContext) {
    return
  }
  const sound = audioContext.createOscillator()
  const volume = audioContext.createGain()
  sound.frequency.value = isKnownCode ? 880 : 220
  volume.gain.value = 0.2
  sound.connect(volume)
  volume.connect(audioContext.destination)
  sound.start()
  sound.stop(audioContext.currentTime + (isKnownCode ? 0.15 : 0.4))
}
export function ScannerView({ onScan }) {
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

    const backCamera = { facingMode: 'environment' }
    const settings = { fps: 10, qrbox: scanArea }
    const started = scanner.start(backCamera, settings, handleCode)
    started.catch(() => setError('Nie udało się włączyć aparatu. Sprawdź, czy strona ma dostęp do kamery.'))

    async function stopCamera() {
      try {
        await started
        await scanner.stop()
      } catch {
        return
      }
    }

    return stopCamera
  }, [])

  return (
    <>
      <div id="scanner-view" className="scanner-view rounded overflow-hidden bg-dark" />
      {error ? (
        <p className="text-danger small mt-3 mb-0" role="alert">{error}</p>
      ) : (
        <p className="text-secondary small mt-3 mb-0">Nakieruj aparat na kod kreskowy z numerem inwentarzowym.</p>
      )}
    </>
  )
}

function Scanner({ onScan, onClose }) {
  return (
    <div className="modal item-modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered modal-fullscreen-sm-down">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h2 className="modal-title fs-6 fw-semibold">Skanuj kod kreskowy</h2>
          </div>
          <div className="modal-body">
            <ScannerView onScan={onScan} />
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
