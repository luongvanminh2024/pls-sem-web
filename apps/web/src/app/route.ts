// Minimal hash routing (#upload ...), like the prototype; a router library can come later if
// screens need parameters.
import { useEffect, useState } from 'react'

export const ROUTES = ['home', 'upload'] as const
export type Route = (typeof ROUTES)[number]

function current(): Route {
  const name = window.location.hash.replace(/^#\/?/, '')
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'home'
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
