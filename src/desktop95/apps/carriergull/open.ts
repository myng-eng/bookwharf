import { readPref, writePref } from '../../core/prefs'
import { openWindow } from '../../shell/wm'

export const openCourier = () => openWindow(readPref('courierReady', false) ? 'courier' : 'setup')
/** When a source last sent something. A page cannot tell whether its bookmark was added. */
export const noteReceived = (source: string) => writePref(`received:${source}`, new Date().toISOString())
