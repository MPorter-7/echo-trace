export const HOME_TITLE: string
export const ROUTE_META: Record<string, { title: string; description: string; type?: string }>
export function applyRouteMeta(html: string, route: string): string
