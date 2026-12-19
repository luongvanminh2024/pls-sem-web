// Minimal hash routing (#upload, #upload/<id> ...), like the prototype; a router library can come
// later if screens need more than one parameter.
import { useEffect, useState } from 'react'

export const ROUTES = ['home', 'upload', 'editor', 'results'] as const
export type RouteName = (typeof ROUTES)[number]
export interface Route {
  name: RouteName
  /** The part after the screen name, e.g. the upload id in #upload/<id>. */
  param?: string
}

function current(): Route {
  const [name = '', param] = window.location.hash.replace(/^#\/?/, '').split('/')
  return (ROUTES as readonly string[]).includes(name)
    ? { name: name as RouteName, param: param || undefined }
    : { name: 'home' }
}

/** The screen named in the address bar; follows back/forward and links. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(current)
  useEffect(() => {
    const onChange = () => {
      setRoute(current())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => {
      window.removeEventListener('hashchange', onChange)
    }
  }, [])
  return route
}
