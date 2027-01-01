// The roost: every parrot, finding one still at sea, and adopting it, which downloads its language into the browser's translator.
import { useEffect, useState } from 'react'
import { languageName } from '../model'
import { PARROTS } from '../parrots'
import { setSquawking, useSquawking } from '../parrotry'
import { usePref } from '../prefs'
import { useStore } from '../store'
import { type Model, downloadModel, hasTranslator, isForeign, modelFor, prepareDetector } from '../translate'
import { Flag } from './Flag'
import { Parrot } from './Parrot'

const STATUS: Record<Model, string> = {
  available: 'Aboard', downloadable: 'Ship located', downloading: 'Boarding', unavailable: "Can't be tamed",
}
/** Offered even before the catalog holds a book in them. */
const USUAL = ['ja', 'zh-Hans', 'ko', 'fr', 'de']

/** The languages whose ship is located from the start: the usual ones and those of the books. */
export function useLanguages() {
  const { data } = useStore()
  return [...new Set([...USUAL, ...data.books.records.map((b) => b.language).filter(isForeign)])]
}

function Bird({ code, located, onLocate }: { code: string; located: boolean; onLocate: () => void }) {
  const [model, setModel] = useState<Model | null>(null)
  const [share, setShare] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { void modelFor(code).then(setModel) }, [code])
  const adopt = async () => {
    setFailed(false)
    setShare(0)
    try {
      await downloadModel(code, setShare)
      setModel('available')
    } catch {
      setFailed(true)
    }
    setShare(null)
  }
  // One already downloaded, by translating, is aboard wherever its ship is.
  const atSea = !located && model !== 'available'
  const name = atSea ? '???' : PARROTS[code].name
  const status = atSea ? 'Somewhere in the sea' : failed ? 'Flew off' : share !== null ? `Boarding ${Math.round(share * 100)}%` : model && STATUS[model]
  return (
    <li>
      <Parrot code={code} size={64} atSea={atSea} />
      <p><b>{name}</b><br /><Flag language={code} />{languageName(code)}<br /><span role="status">{status}</span></p>
      {share !== null
        ? <span className="meter" aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></span>
        : atSea
          ? <button type="button" className="button" onClick={onLocate}>Locate Ship<span className="sr"> for {languageName(code)}</span></button>
          : model && model !== 'available' && model !== 'unavailable' && (
            <button type="button" className="button" onClick={() => void adopt()}>Adopt<span className="sr"> {name}</span></button>
          )}
    </li>
  )
}

export const NO_TRANSLATOR = 'Parrots cannot live in this browser. Recent Chrome on a computer has built-in translation.'

export function Roost() {
  const listed = useLanguages()
  // Ships located by hand, kept on this device.
  const [found, setFound] = usePref<string[]>('found', [])
  const squawking = useSquawking()
  const able = hasTranslator()
  const toggle = (
    <label className="check">
      <input type="checkbox" checked={squawking && able} disabled={!able} onChange={(e) => { setSquawking(e.target.checked); if (e.target.checked) prepareDetector() }} />
      Squawk automatically
    </label>
  )
  if (!able) return <>{toggle}<p>{NO_TRANSLATOR}</p></>
  const codes = Object.keys(PARROTS).sort((a, b) => Number(!listed.includes(a)) - Number(!listed.includes(b)) || languageName(a).localeCompare(languageName(b)))
  return <>
    {toggle}
    <p>Adopt a parrot once and it stays aboard this browser.</p>
    <ul className="roost">{codes.map((c) => <Bird key={c} code={c} located={listed.includes(c) || found.includes(c)} onLocate={() => setFound([...found, c])} />)}</ul>
  </>
}
