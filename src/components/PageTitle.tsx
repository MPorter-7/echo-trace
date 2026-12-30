import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { HOME_TITLE, ROUTE_META } from '../../scripts/route-meta.mjs'

// Keeps the browser tab title right when moving between pages without a reload.
export function PageTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const path = pathname.replace(/(.)\/+$/, '$1')
    document.title = ROUTE_META[path]?.title ?? HOME_TITLE
  }, [pathname])
  return null
}
