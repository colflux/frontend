import { useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { Home } from '@/pages/Home'
import { MapaInteractivo } from '@/pages/MapaInteractivo'
import { Capas } from '@/pages/Capas'
import { MultiMapa } from '@/pages/MultiMapa'
import { DashboardIndicadores } from '@/pages/DashboardIndicadores'
import { Participacion } from '@/pages/Participacion'
import { ReportarFormulario } from '@/pages/ReportarFormulario'
import { ReportarAvistamiento } from '@/pages/ReportarAvistamiento'
import { EtlDatos } from '@/pages/EtlDatos'
import { EtlReglasCampo } from '@/pages/EtlReglasCampo'
import { EtlReglaDetalle } from '@/pages/EtlReglaDetalle'
import { EtlReglaValidacion } from '@/pages/EtlReglaValidacion'
import { EtlMapeo } from '@/pages/EtlMapeo'
import { EtlUploadBronce } from '@/pages/EtlUploadBronce'
import { EtlUploadTorre } from '@/pages/EtlUploadTorre'
import { DbModelo } from '@/pages/DbModelo'
import { DataGestion } from '@/pages/DataGestion'
import { Team } from '@/pages/Team'
import { ResetPassword } from '@/pages/ResetPassword'
import { useThemeStore } from '@/store/useThemeStore'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  const { theme } = useThemeStore()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AppLayout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/mapas" element={<MapaInteractivo />} />
            <Route path="/capas" element={<Capas />} />
            <Route path="/multi-mapa" element={<MultiMapa />} />
            <Route path="/dashboard" element={<DashboardIndicadores />} />
            <Route path="/reportar" element={<Participacion />} />
            <Route path="/reportar/formulario" element={<ReportarFormulario />} />
            <Route path="/reportar/avistamiento" element={<ReportarAvistamiento />} />
            <Route path="/etl/datos" element={<EtlDatos />} />
            <Route path="/etl/reglas/campo" element={<EtlReglasCampo />} />
            <Route path="/etl/reglas/detalle" element={<EtlReglaDetalle />} />
            <Route path="/etl/reglas/validacion" element={<EtlReglaValidacion />} />
            <Route path="/etl/mapeo" element={<EtlMapeo />} />
            <Route path="/etl/upload-bronce" element={<EtlUploadBronce />} />
            <Route path="/etl/upload-torre" element={<EtlUploadTorre />} />
            <Route path="/db" element={<DbModelo />} />
            <Route path="/data" element={<DataGestion />} />
            <Route path="/team" element={<Team />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
