import { useEffect, useRef, useState } from 'react'
import { useThemeStore } from '@/store/useThemeStore'
import { TURNSTILE_SITE_KEY, captchaActivo, cargarScriptTurnstile } from '@/utils/turnstile'

// CAPTCHA de Cloudflare Turnstile para los formularios públicos (iniciar
// sesión, crear cuenta, recuperar contraseña). Recomendación de la DTI:
// protección contra accesos automatizados.
//
// El widget genera un token que se envía al backend en el campo `captcha`;
// el backend lo valida con Cloudflare (app/api/auth/captcha.py). Sin
// VITE_TURNSTILE_SITE_KEY el componente no muestra nada y los formularios
// funcionan como antes (desarrollo local).

interface Props {
  /** Nombre de la acción (solo letras, números, - y _): queda registrado en Cloudflare. */
  accion: string
  /** Recibe el token, o '' cuando expira o falla. */
  onToken: (token: string) => void
  /** Cambiar este número reinicia el widget (los tokens son de un solo uso). */
  reinicio?: number
}

export function Turnstile({ accion, onToken, reinicio = 0 }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const tema = useThemeStore((s) => s.theme)
  const [errorCarga, setErrorCarga] = useState(false)

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useEffect(() => {
    if (!captchaActivo) return
    let cancelado = false
    cargarScriptTurnstile()
      .then(() => {
        if (cancelado || !contenedor.current || !window.turnstile) return
        widgetId.current = window.turnstile.render(contenedor.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: accion,
          language: 'es',
          theme: tema,
          size: 'flexible',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => onTokenRef.current(''),
        })
      })
      .catch(() => {
        if (!cancelado) setErrorCarga(true)
      })
    return () => {
      cancelado = true
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = null
      onTokenRef.current('')
    }
  }, [accion, tema])

  useEffect(() => {
    if (reinicio === 0 || !widgetId.current || !window.turnstile) return
    onTokenRef.current('')
    window.turnstile.reset(widgetId.current)
  }, [reinicio])

  if (!captchaActivo) return null

  return (
    <div className="flex flex-col gap-1">
      <div ref={contenedor} className="min-h-[65px]" />
      {errorCarga && (
        <p className="text-xs text-red-500">
          No se pudo cargar la verificación de seguridad. Revisa tu conexión y vuelve a abrir esta ventana.
        </p>
      )}
    </div>
  )
}
