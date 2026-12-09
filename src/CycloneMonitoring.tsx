
import { useEffect, useState } from 'react'
import { Cartesian3, Color } from 'cesium'

type CycloneEvent = {
  id: string
  name: string
  country: string
  alert: string
  severity: string
  date: string
  longitude: number
  latitude: number
}

type Props = {
  viewerRef: any
}

const DATA_URL = `${import.meta.env.BASE_URL}cyclone/events.json`

export default function CycloneMonitoring({ viewerRef }: Props) {
  const [events, setEvents] = useState<CycloneEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [visible, setVisible] = useState(true)

  const fetchCyclones = async () => {
    try {
      setError('')

      const response = await fetch(
        `${DATA_URL}?t=${Date.now()}`
      )

      if (!response.ok) {
        throw new Error(`Cyclone data request failed (${response.status})`)
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('Invalid cyclone data format')
      }

      const validEvents = data.filter((event: any) =>
        event &&
        typeof event.id === 'string' &&
        typeof event.name === 'string' &&
        Number.isFinite(Number(event.longitude)) &&
        Number.isFinite(Number(event.latitude)) &&
        Number(event.longitude) >= -180 &&
        Number(event.longitude) <= 180 &&
        Number(event.latitude) >= -90 &&
        Number(event.latitude) <= 90
      ).map((event: any) => ({
        ...event,
        longitude: Number(event.longitude),
        latitude: Number(event.latitude)
      }))

      setEvents(validEvents)
      setLastUpdated(new Date().toLocaleString())
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load cyclone data'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCyclones()

    const interval = window.setInterval(
      fetchCyclones,
      10 * 60 * 1000
    )

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const viewer = viewerRef?.current?.cesiumElement
    if (!viewer) return

    const prefix = 'world-in-view-cyclone-'

    const removeMarkers = () => {
      const existing = viewer.entities.values.filter(
        (entity: any) => String(entity.id).startsWith(prefix)
      )

      existing.forEach((entity: any) =>
        viewer.entities.remove(entity)
      )
    }

    removeMarkers()

    if (!visible) return

    events.forEach((event) => {
      const alertColor =
        event.alert === 'red'
          ? Color.RED
          : event.alert === 'orange'
            ? Color.ORANGE
            : Color.LIME

      viewer.entities.add({
        id: `${prefix}${event.id}`,
        name: event.name,
        position: Cartesian3.fromDegrees(
          event.longitude,
          event.latitude
        ),
        point: {
          pixelSize: 12,
          color: alertColor,
          outlineColor: Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: event.name,
          font: '12px sans-serif',
          fillColor: Color.WHITE,
          outlineColor: Color.BLACK,
          outlineWidth: 3,
          style: 2,
          pixelOffset: new Cartesian3(0, -20, 0),
        },
      })
    })

    return () => {
      removeMarkers()
    }
  }, [events, visible, viewerRef])

  const flyToCyclone = (event: CycloneEvent) => {
    const viewer = viewerRef?.current?.cesiumElement
    if (!viewer) return

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        event.longitude,
        event.latitude,
        900000
      ),
      duration: 2,
    })
  }

  const redCount = events.filter(
    (event) => event.alert === 'red'
  ).length

  const orangeCount = events.filter(
    (event) => event.alert === 'orange'
  ).length

  const panel: React.CSSProperties = {
    background: '#111c30',
    color: '#e5e7eb',
    padding: '16px',
    borderRadius: '12px',
    marginBottom: '12px',
    border: '1px solid #263750',
  }

  const button: React.CSSProperties = {
    background: '#2563eb',
    color: 'white',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '6px',
    cursor: 'pointer',
    marginRight: '8px',
    marginBottom: '8px',
  }

  return (
    <div style={panel}>
      <h3 style={{ marginTop: 0 }}>
        🌀 Cyclone & Hurricane Monitoring
      </h3>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '8px',
        marginBottom: '14px',
      }}>
        <div>
          <strong style={{ fontSize: '22px' }}>
            {events.length}
          </strong>
          <div style={{ fontSize: '12px', color: '#9ca3af' }}>
            Current cyclones
          </div>
        </div>

        <div>
          <strong style={{ fontSize: '22px', color: '#ef4444' }}>
            {redCount}
          </strong>
          <div style={{ fontSize: '12px', color: '#9ca3af' }}>
            Red alerts
          </div>
        </div>

        <div>
          <strong style={{ fontSize: '22px', color: '#f59e0b' }}>
            {orangeCount}
          </strong>
          <div style={{ fontSize: '12px', color: '#9ca3af' }}>
            Orange alerts
          </div>
        </div>
      </div>

      <button
        style={button}
        onClick={fetchCyclones}
        disabled={loading}
      >
        ↻ {loading ? 'Loading...' : 'Refresh'}
      </button>

      <button
        style={{ ...button, background: '#374151' }}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? 'Hide map markers' : 'Show map markers'}
      </button>

      <div style={{
        fontSize: '12px',
        color: '#9ca3af',
        marginTop: '8px',
      }}>
        {loading
          ? 'Loading cyclone data...'
          : `Last checked: ${lastUpdated}`}
      </div>

      <div style={{
        fontSize: '11px',
        color: '#9ca3af',
        marginTop: '4px',
      }}>
        Data generated by GitHub Actions. Source feed scheduled every 15 minutes.
      </div>

      {error && (
        <p style={{ color: '#f87171' }}>
          Data error: {error}
        </p>
      )}

      {!loading && !error && events.length === 0 && (
        <p style={{ color: '#86efac' }}>
          No current tropical cyclone events reported by GDACS.
        </p>
      )}

      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
        {events.map((event) => (
          <div
            key={event.id}
            onClick={() => flyToCyclone(event)}
            style={{
              padding: '10px',
              marginTop: '8px',
              background: '#1e293b',
              borderRadius: '8px',
              cursor: 'pointer',
              borderLeft: `4px solid ${
                event.alert === 'red'
                  ? '#ef4444'
                  : event.alert === 'orange'
                    ? '#f59e0b'
                    : '#84cc16'
              }`,
            }}
          >
            <strong>{event.name}</strong>

            <div style={{
              fontSize: '12px',
              color: '#cbd5e1',
              marginTop: '4px',
            }}>
              {event.country} · {event.alert.toUpperCase()} alert
            </div>

            <div style={{
              fontSize: '12px',
              color: '#9ca3af',
              marginTop: '4px',
            }}>
              Severity: {event.severity}
            </div>

            <div style={{
              fontSize: '11px',
              color: '#9ca3af',
              marginTop: '4px',
            }}>
              Event date: {event.date}
            </div>

            <div style={{
              fontSize: '11px',
              color: '#60a5fa',
              marginTop: '4px',
            }}>
              {event.latitude.toFixed(3)}°, {event.longitude.toFixed(3)}°
              {' · Click to locate on globe'}
            </div>
          </div>
        ))}
      </div>

      <p style={{
        fontSize: '11px',
        color: '#9ca3af',
        marginBottom: 0,
        marginTop: '14px',
      }}>
        Source: Global Disaster Alert and Coordination System (GDACS).
        Data is collected by GitHub Actions every 15 minutes.
        Severity is shown only when supplied by GDACS.
        GDACS alerts do not replace official warnings.
      </p>
    </div>
  )
}
