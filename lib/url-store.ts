'use client'

import { useSyncExternalStore } from 'react'

const URL_CHANGE_EVENT = 'sourcely:urlchange'

function subscribe(callback: () => void) {
  window.addEventListener('popstate', callback)
  window.addEventListener(URL_CHANGE_EVENT, callback)

  return () => {
    window.removeEventListener('popstate', callback)
    window.removeEventListener(URL_CHANGE_EVENT, callback)
  }
}

function getSnapshot() {
  return window.location.search
}

function getServerSnapshot() {
  return ''
}

export function useUrlSearch() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function setUrlSearch(search: string) {
  const { pathname, hash } = window.location
  const url = search
    ? `${pathname}?${search}${hash}`
    : `${pathname}${hash}`

  window.history.replaceState(null, '', url)
  window.dispatchEvent(new Event(URL_CHANGE_EVENT))
}
