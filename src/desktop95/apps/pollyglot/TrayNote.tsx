import { dismissTrayNote, useTrayNote } from '../../core/parrotry'
import { Dialog } from '../../ui/Dialog'

export function TrayNote() {
  if (!useTrayNote()) return null
  return (
    <Dialog title="Pollyglot" onClose={dismissTrayNote}>
      <div className="body">
        <p>Pollyglot is still translating on hover.</p>
        <p>To change this, click the parrot by the clock.</p>
        <div className="buttons center">
          <button type="button" className="button default" onClick={dismissTrayNote}>OK</button>
        </div>
      </div>
    </Dialog>
  )
}
