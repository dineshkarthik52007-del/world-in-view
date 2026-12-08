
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

const API =
  'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH'

const getValue = (obj: any, ...keys: string[]) => {
  if (!obj) return undefined

  for (const key of keys) {
    const actualKey = Object.keys(obj).find(
      (k) => k.toLowerCase() === key.toLowerCase()
    )

    if (
      actualKey &&
      obj[actualKey] !== null &&
      obj[actualKey] !== undefined &&
      obj[actualKey] !== ''
    ) {
      return obj[actualKey]
    }
  }

  return undefined
}

export default function CycloneMonitoring({ viewerRef }: Props) {
  const [events, setEvents] = useState<CycloneEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [visible, setVisible] = useState(true)

  const fetchCyclones = async () => {
    try {
      setError('')

      const today = new Date()
      const from = new Date()
      from.setDate(today.getDate() - 60)

      const formatDate = (date: Date) =>
        date.toISOString().slice(0, 10)

      const params = new URLSearchParams({
        eventlist: 'TC',
        fromdate: formatDate(from),
        todate: formatDate(today),
        alertlevel: 'red;orange;green',
      })

      const response = await fetch(`${API}?${params.toString()}`)

      if (!response.ok) {
        throw new Error(`GDACS request failed (${response.status})`)
      }

      const data = await response.json()

      const currentEvents: CycloneEvent[] = (data.features || [])
        .filter((feature: any) => {
          const p = feature.properties || {}
          const current = getValue(p, 'iscurrent', 'is_current')

          return String(current).toLowerCase() === 'true'
        })
        .map((feature: any) => {
          const p = feature.properties || {}
          const coordinates = feature.geometry?.coordinates

          if (
            feature.geometry?.type !== 'Point' ||
            !Array.isArray(coordinates) ||
            coordinates.length < 2
          ) {
            return null
          }

          const longitude = Number(coordinates[0])
          const latitude = Number(coordinates[1])

          if (
            !Number.isFinite(longitude) ||
            !Number.isFinite(latitude) ||
            longitude < -180 ||
            longitude > 180 ||
            latitude < -90 ||
            latitude > 90
          ) {
            return null
          }

          const severityData =
            getValue(p, 'severitydata', 'severityData') || {}

          const severityText =
            getValue(severityData, 'severitytext', 'text') ||
            getValue(p, 'severitytext')

          const severityValue =
            getValue(severityData, 'severity', 'value') ??
            getValue(p, 'severity')

          const severityUnit =
            getValue(severityData, 'severityunit', 'unit') ||
            getValue(p, 'severityunit')

          let severity = 'Not provided by GDACS'

          if (severityText) {
            severity = String(severityText)
          } else if (severityValue !== undefined) {
            severity = `${severityValue}${
              severityUnit ? ` ${severityUnit}` : ''
            }`
          }

          const country =
            getValue(p, 'country', 'affectedcountries', 'location') ||
            `Coordinates: ${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`

          return {
            id: String(
              getValue(p, 'eventid', 'id') ||
              `${getValue(p, 'name', 'eventname')}-${getValue(p, 'fromdate')}`
            ),
            name:
              getValue(p, 'name', 'eventname') ||
              'Unnamed tropical cyclone',
            country: String(country),
            alert: String(
              getValue(p, 'alertlevel') || 'green'
            ).toLowerCase(),
            severity,
            date: String(
              getValue(p, 'fromdate', 'todate') || 'Date unavailable'
            ),
            longitude,
            latitude,
          }
        })
        .filter(
          (event: CycloneEvent | null): event is CycloneEvent =>
            event !== null
        )

      setEvents(currentEvents)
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

    const existing = viewer.entities.values.filter((entity: any) =>
      String(entity.id).startsWith(prefix)
    )

    existing.forEach((entity: any) =>
      viewer.entities.remove(entity)
    )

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
      const currentViewer = viewerRef?.current?.cesiumElement
      if (!currentViewer) return

      const markers = currentViewer.entities.values.filter(
        (entity: any) => String(entity.id).startsWith(prefix)
      )

      markers.forEach((entity: any) =>
        currentViewer.entities.remove(entity)
      )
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
    (e) => e.alert === 'red'
  ).length

  const orangeCount = events.filter(
    (e) => e.alert === 'orange'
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
        Updates every 10 minutes. Severity is shown only when supplied
        by GDACS. GDACS alerts do not replace official warnings.
      </p>
    </div>
  )
}
