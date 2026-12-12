import { useEffect, useRef } from 'react'
import type { LatLngTuple, Map as LeafletMap } from 'leaflet'
import { Crosshair, MapPin, Navigation } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import './SiteMapPage.css'

type Point = { key: string; name: string; marker: string; lat: number; lon: number; kind: 'reference' | 'kavling' }

const points: Point[] = [
  { key: 'kav-1', name: 'KAV-1', marker: '1', lat: -7.927123512373714, lon: 112.56640430417765, kind: 'kavling' },
  { key: 'kav-2', name: 'KAV-2', marker: '2', lat: -7.927115449572905, lon: 112.56630464128828, kind: 'kavling' },
  { key: 'kav-48', name: 'KAV-48', marker: '48', lat: -7.927123077470437, lon: 112.56536760802715, kind: 'kavling' },
]

type Props = { title: string; description: string }

export default function SiteMapPage({ title, description }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)

  useEffect(() => {
    let cancelled = false
    let instance: LeafletMap | null = null
    let resizeObserver: ResizeObserver | null = null

    async function initializeMap() {
      const L = await import('leaflet')
      if (cancelled || !container.current) return

      instance = L.map(container.current, { scrollWheelZoom: false, zoomControl: true })
      map.current = instance
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 20,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(instance)

      for (const point of points) {
        const icon = L.divIcon({
          className: 'smr-map-marker-shell',
          html: '<span class="smr-map-marker ' + point.kind + '"><b>' + point.marker + '</b></span>',
          iconSize: [38, 40],
          iconAnchor: [19, 20],
        })
        L.marker([point.lat, point.lon], { icon })
          .addTo(instance)
          .bindPopup('<strong>' + point.name + '</strong><br>' + point.lat.toFixed(7) + ', ' + point.lon.toFixed(7))
      }

      instance.fitBounds(L.latLngBounds(points.map((point) => [point.lat, point.lon] as LatLngTuple)), { padding: [38, 38] })
      resizeObserver = new ResizeObserver(() => instance?.invalidateSize())
      resizeObserver.observe(container.current)
    }

    void initializeMap()
    return () => {
      cancelled = true
      resizeObserver?.disconnect()
      instance?.remove()
      map.current = null
    }
  }, [])

  function focusPoint(point: Point) {
    map.current?.flyTo([point.lat, point.lon], 19, { duration: 0.7 })
  }

  return (
    <main className="smr-map-page space-y-6">
      <header className="smr-map-header">
        <div>
          <div className="smr-map-eyebrow"><MapPin size={15} /> PETA LOKASI SMR</div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <span className="smr-map-count"><span /> {points.length} marker</span>
      </header>

      <section className="smr-map-layout">
        <div className="smr-map-frame">
          <div ref={container} className="smr-map-canvas" aria-label="Peta OpenStreetMap dengan koordinat SMR dan kavling" />
          <div className="smr-map-overlay"><Crosshair size={14} /> Klik marker untuk melihat koordinat</div>
        </div>

        <aside className="smr-map-side">
          <div className="smr-map-side-heading">
            <div><h2>Kavling & titik SMR</h2><p>Pilih marker untuk memusatkan peta.</p></div>
            <Navigation size={18} />
          </div>
          <div className="smr-map-point-list">
            {points.map((point) => (
              <button type="button" key={point.key} onClick={() => focusPoint(point)} className="smr-map-point">
                <span className={'smr-map-point-number ' + point.kind}>{point.marker}</span>
                <span className="smr-map-point-copy"><strong>{point.name}</strong><small>{point.lat.toFixed(6)}, {point.lon.toFixed(6)}</small></span>
                <Navigation size={14} className="smr-map-point-arrow" />
              </button>
            ))}
          </div>
          <p className="smr-map-note">Peta dasar OpenStreetMap. Marker menunjukkan kavling yang sudah memiliki koordinat.</p>
        </aside>
      </section>
    </main>
  )
}


