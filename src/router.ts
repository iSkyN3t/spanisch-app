// Minimaler Hash-Router: #/heute, #/kurs, #/lektion/<id> …
import { useEffect, useState } from 'react'

const current = () => location.hash.replace(/^#/, '') || '/heute'

export function useRoute() {
  const [path, setPath] = useState(current)
  useEffect(() => {
    const on = () => {
      setPath(current())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return path
}

export function navigate(path: string) {
  location.hash = path
}
