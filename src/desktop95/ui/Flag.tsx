import { languageFlag } from '../core/model'

// Only the flags languageFlag can name, not the whole set.
const FLAGS = import.meta.glob<string>(
  '../../../node_modules/flag-icons/flags/4x3/{gb,vn,jp,cn,tw,kr,sa,bd,cz,dk,nl,fi,fr,de,gr,il,in,hu,is,id,it,no,ir,pl,pt,ro,ru,es,se,th,tr,ua,pk}.svg',
  { eager: true, query: '?url', import: 'default' },
)

/** The flag a ship or parrot of this language flies. */
export function Flag({ language }: { language: string }) {
  const flag = languageFlag(language)
  return flag ? <img className="flag" src={FLAGS[`../../../node_modules/flag-icons/flags/4x3/${flag}.svg`]} alt="" /> : null
}
