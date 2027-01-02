import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/icons'

export function About({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="About Bookwharf" onClose={onClose}>
      <div className="body">
        <div className="intro"><Icon name="computer" /><p><b>Bookwharf</b><br />Your own book catalog, on a 1995 desktop.</p></div>
        <div className="buttons center"><button type="button" className="button default" onClick={onClose}>OK</button></div>
      </div>
    </Dialog>
  )
}
