
import { useMemo, useRef, useState } from 'react'
import {
  UrlTemplateImageryProvider,
  Credit,
  Cartesian3,
  Rectangle,
} from 'cesium'
import { Viewer, ImageryLayer } from 'resium'
import 'cesium/Build/Cesium/Widgets/widgets.css'

type LocationResult = {
  id: string
  name: string
  type: string
  lat: number
  lon: number
  extent?: [number, number, number, number]
  details: string
}

type PhotonFeature = {
  geometry?: {
    coordinates?: [number, number]
  }
  properties?: {
    name?: string
    country?: string
    state?: string
    county?: string
    city?: string
    district?: string
    type?: string
    osm_key?: string
    osm_value?: string
    extent?: [number, number, number, number]
  }
}

const continents: LocationResult[] = [
  {
    id: 'asia',
    name: 'Asia',
    type: 'Continent',
    lat: 34,
    lon: 100,
    details: 'Asia',
  },
  {
    id: 'africa',
    name: 'Africa',
    type: 'Continent',
    lat: 0,
    lon: 20,
    details: 'Africa',
  },
  {
    id: 'europe',
    name: 'Europe',
    type: 'Continent',
    lat: 52,
    lon: 15,
    details: 'Europe',
  },
  {
    id: 'north-america',
    name: 'North America',
    type: 'Continent',
    lat: 45,
    lon: -100,
    details: 'North America',
  },
  {
    id: 'south-america',
    name: 'South America',
    type: 'Continent',
    lat: -15,
    lon: -60,
    details: 'South America',
  },
  {
    id: 'australia',
    name: 'Australia',
    type: 'Continent',
    lat: -25,
    lon: 135,
    details: 'Australia',
  },
  {
    id: 'antarctica',
    name: 'Antarctica',
    type: 'Continent',
    lat: -82,
    lon: 0,
    details: 'Antarctica',
  },
]

function getLocationType(properties: NonNullable<PhotonFeature['properties']>) {
  const value = `${properties.type || ''} ${properties.osm_value || ''}`.toLowerCase()

  if (value.includes('country')) return 'Country'
  if (value.includes('state') || value.includes('province')) return 'State / Province'
  if (value.includes('county') || value.includes('district')) return 'District / County'
  if (value.includes('city')) return 'City'
  if (value.includes('town')) return 'Town'
  if (value.includes('village')) return 'Village'

  return properties.type
    ? properties.type.charAt(0).toUpperCase() + properties.type.slice(1)
    : 'Location'
}

function App() {
  const viewerRef = useRef<any>(null)
  const lastRequestTime = useRef(0)
  const requestCache = useRef(new Map<string, LocationResult[]>())
  const requestNumber = useRef(0)

  const [search, setSearch] = useState('')
  const [results, setResults] = useState<LocationResult[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const imageryProvider = useMemo(
    () =>
      new UrlTemplateImageryProvider({
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        credit: new Credit('© OpenStreetMap contributors'),
        maximumLevel: 19,
      }),
    [],
  )

  const flyToLocation = (location: LocationResult) => {
    const viewer = viewerRef.current?.cesiumElement

    if (!viewer) {
      setMessage('The globe is still loading. Please try again.')
      return
    }

    setSearch(location.name)
    setSelected(location.name)
    setResults([])
    setMessage(`Moving to ${location.name}...`)

    if (location.extent) {
      const [west, south, east, north] = location.extent

      viewer.camera.flyTo({
        destination: Rectangle.fromDegrees(west, south, east, north),
        duration: 2.5,
      })
    } else {
      const height =
        location.type === 'Continent'
          ? 10000000
          : location.type === 'Country'
            ? 3500000
            : 900000

      viewer.camera.flyTo({
        destination: Cartesian3.fromDegrees(
          location.lon,
          location.lat,
          height,
        ),
        duration: 2.5,
      })
    }
  }

  const searchLocations = async () => {
    const query = search.trim()

    if (!query) {
      setMessage('Enter a country, state, district or city.')
      return
    }

    const continentMatch = continents.find(
      (item) => item.name.toLowerCase() === query.toLowerCase(),
    )

    if (continentMatch) {
      flyToLocation(continentMatch)
      return
    }

    const cacheKey = query.toLowerCase()

    const cachedResults = requestCache.current.get(cacheKey)

    if (cachedResults) {
      setResults(cachedResults)
      setSelected('')
      setMessage(
        cachedResults.length
          ? `${cachedResults.length} matching locations found`
          : 'No matching locations found',
      )
      return
    }

    // Keep requests at least one second apart in this browser.
    const now = Date.now()
    const wait = 1000 - (now - lastRequestTime.current)

    if (wait > 0) {
      setMessage('Please wait a moment before searching again.')
      return
    }

    const currentRequest = ++requestNumber.current

    setLoading(true)
    setSelected('')
    setResults([])
    setMessage('Searching worldwide locations...')

    lastRequestTime.current = Date.now()

    try {
      const params = new URLSearchParams({
        q: query,
        limit: '8',
        lang: 'en',
      })

      const response = await fetch(
        `https://photon.komoot.io/api/?${params.toString()}`,
      )

      if (!response.ok) {
        throw new Error('Location search service is unavailable.')
      }

      const data = await response.json()

      if (currentRequest !== requestNumber.current) return

      const features: PhotonFeature[] = data.features || []

      const locations: LocationResult[] = features
        .map((feature, index) => {
          const properties = feature.properties || {}
          const coordinates = feature.geometry?.coordinates

          if (!coordinates || !properties.name) return null

          const [lon, lat] = coordinates

          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

          const details = [
            properties.state,
            properties.county,
            properties.country,
          ]
            .filter(Boolean)
            .filter((value, position, array) => array.indexOf(value) === position)
            .join(', ')

          return {
            id: `${properties.name}-${index}-${lat}-${lon}`,
            name: properties.name,
            type: getLocationType(properties),
            lat,
            lon,
            extent: properties.extent,
            details,
          }
        })
        .filter((item): item is LocationResult => item !== null)

      requestCache.current.set(cacheKey, locations)
      setResults(locations)
      setMessage(
        locations.length
          ? `${locations.length} matching locations found`
          : 'No matching locations found. Try adding the country name.',
      )
    } catch {
      if (currentRequest === requestNumber.current) {
        setMessage(
          'Could not connect to the location search service. Please try again.',
        )
      }
    } finally {
      if (currentRequest === requestNumber.current) {
        setLoading(false)
      }
    }
  }

  const zoomIn = () =>
    viewerRef.current?.cesiumElement?.camera.zoomIn(1000000)

  const zoomOut = () =>
    viewerRef.current?.cesiumElement?.camera.zoomOut(1000000)

  const clearSearch = () => {
    requestNumber.current++
    setSearch('')
    setResults([])
    setSelected('')
    setMessage('')
    setLoading(false)
  }

  return (
    <main style={styles.app}>
      <Viewer
        ref={viewerRef}
        full
        baseLayer={false}
        animation={false}
        timeline={false}
        geocoder={false}
        homeButton
        sceneModePicker
        navigationHelpButton
        fullscreenButton
        style={styles.viewer}
      >
        <ImageryLayer imageryProvider={imageryProvider} />
      </Viewer>

      <header style={styles.header}>
        <h1 style={{ margin: 0, fontSize: 23 }}>🌍 WORLD IN VIEW</h1>
        <p style={styles.subtitle}>Live Global Monitoring Platform</p>
      </header>

      <section style={styles.searchPanel}>
        <div style={styles.searchBox}>
          <span style={{ fontSize: 20 }}>⌕</span>

          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setResults([])
              setSelected('')
              setMessage('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                searchLocations()
              }
            }}
            placeholder="Search country, state, district, city..."
            style={styles.input}
          />

          {search && (
            <button onClick={clearSearch} style={styles.clearButton}>
              ×
            </button>
          )}

          <button
            onClick={searchLocations}
            disabled={loading}
            style={styles.searchButton}
          >
            {loading ? '...' : 'Search'}
          </button>
        </div>

        {results.length > 0 && (
          <div style={styles.suggestions}>
            {results.map((location) => (
              <button
                key={location.id}
                onClick={() => flyToLocation(location)}
                style={styles.suggestion}
              >
                <span style={styles.resultText}>
                  <span>📍 {location.name}</span>
                  {location.details && (
                    <span style={styles.details}>{location.details}</span>
                  )}
                </span>

                <span style={styles.locationType}>{location.type}</span>
              </button>
            ))}
          </div>
        )}

        {message && (
          <div style={styles.message}>
            {loading && <span style={styles.spinner}>◌ </span>}
            {message}
          </div>
        )}

        <div style={styles.attribution}>
          Location search: OpenStreetMap data · Powered by Photon
        </div>

        {selected && (
          <p style={styles.selected}>
            ✓ Selected: {selected}
          </p>
        )}
      </section>

      <div style={styles.zoomControls}>
        <button onClick={zoomIn} style={styles.zoomButton}>+</button>
        <button onClick={zoomOut} style={styles.zoomButton}>−</button>
      </div>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  app: {
    width: '100%',
    height: '100vh',
    position: 'relative',
    overflow: 'hidden',
    background: '#050914',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  viewer: {
    width: '100%',
    height: '100%',
  },
  header: {
    position: 'absolute',
    top: 20,
    left: 20,
    zIndex: 10,
    padding: '15px 20px',
    borderRadius: 12,
    background: 'rgba(8,14,27,0.95)',
    border: '1px solid #263650',
  },
  subtitle: {
    margin: '7px 0 0',
    color: '#9fb1cc',
    fontSize: 13,
  },
  searchPanel: {
    position: 'absolute',
    top: 20,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'min(480px, 92vw)',
    zIndex: 20,
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    background: '#101d30',
    border: '1px solid #38516f',
    borderRadius: 10,
    boxShadow: '0 8px 25px #0008',
  },
  input: {
    flex: 1,
    minWidth: 0,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'white',
    fontSize: 14,
  },
  searchButton: {
    padding: '9px 13px',
    border: 'none',
    borderRadius: 7,
    background: '#2563eb',
    color: 'white',
    fontWeight: 600,
    cursor: 'pointer',
  },
  clearButton: {
    background: 'transparent',
    color: 'white',
    border: 'none',
    cursor: 'pointer',
    fontSize: 22,
  },
  suggestions: {
    marginTop: 5,
    background: '#101d30',
    border: '1px solid #38516f',
    borderRadius: 10,
    overflow: 'hidden',
    boxShadow: '0 8px 25px #0009',
    maxHeight: '55vh',
    overflowY: 'auto',
  },
  suggestion: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: '12px 15px',
    background: 'transparent',
    color: 'white',
    border: 'none',
    borderBottom: '1px solid #263650',
    cursor: 'pointer',
    textAlign: 'left',
  },
  resultText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0,
  },
  details: {
    color: '#8da6c5',
    fontSize: 11,
  },
  locationType: {
    color: '#8da6c5',
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  message: {
    marginTop: 6,
    padding: 12,
    background: '#101d30',
    border: '1px solid #263650',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 12,
  },
  spinner: {
    color: '#60a5fa',
    fontSize: 17,
  },
  attribution: {
    marginTop: 5,
    color: '#cbd5e1',
    fontSize: 10,
    textAlign: 'right',
    textShadow: '0 1px 3px #000',
  },
  selected: {
    padding: 10,
    background: '#101d30',
    borderRadius: 8,
    color: '#80e0a0',
    fontSize: 13,
  },
  zoomControls: {
    position: 'absolute',
    right: 25,
    bottom: 70,
    zIndex: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  zoomButton: {
    width: 48,
    height: 48,
    borderRadius: 10,
    border: '1px solid #45617f',
    background: '#13243a',
    color: 'white',
    fontSize: 28,
    cursor: 'pointer',
  },
}

export default App
