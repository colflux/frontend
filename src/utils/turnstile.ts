// Carga del script de Cloudflare Turnstile y su configuración (ver
// src/components/common/Turnstile.tsx).

export interface OpcionesTurnstile {
  sitekey: string
  action?: string
  language?: string
  theme?: 'auto' | 'light' | 'dark'
  size?: 'normal' | 'flexible' | 'compact'
  callback?: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
}

export interface ApiTurnstile {
  render: (contenedor: HTMLElement, opciones: OpcionesTurnstile) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: ApiTurnstile
  }
}

const URL_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/** Clave pública del widget. Vacía = CAPTCHA apagado (desarrollo local). */
export const TURNSTILE_SITE_KEY = ((import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '').trim()
export const captchaActivo = TURNSTILE_SITE_KEY !== ''

let cargaScript: Promise<void> | null = null

export function cargarScriptTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (!cargaScript) {
    cargaScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = URL_SCRIPT
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => {
        cargaScript = null
        script.remove()
        reject(new Error('No se pudo cargar la verificación de seguridad.'))
      }
      document.head.appendChild(script)
    })
  }
  return cargaScript
}
