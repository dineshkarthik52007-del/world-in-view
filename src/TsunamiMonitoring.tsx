
import { useEffect, useState } from 'react'
import { Cartesian3, Color } from 'cesium'

type TsunamiEvent = {
  id: string
  title: string
  summary: string
  date: string
  source: string
  level: string
  latitude: number | null
  longitude: number | null
  link: string
}

type FeedStatus = {
  available: boolean
  error?: string
}

type FeedStatusFile = {
  lastChecked: string
  feeds: {
    ntwc?: FeedStatus
    ptwc?: FeedStatus
  }
}

type Props = {
  viewerRef: any
}

const FEEDS = [
  {
    id: 'ntwc',
    file: 'ntwc.xml',
    name: 'National Tsunami Warning Center',
  },
  {
    id: 'ptwc',
    file: 'ptwc.xml',
    name: 'Pacific Tsunami Warning Center',
  },
]

const BASE_PATH = `${import.meta.env.BASE_URL}tsunami/`

function getText(element: Element, name: string) {
  const found = Array.from(element.getElementsByTagName('*')).find(
    (item) => item.localName.toLowerCase() === name.toLowerCase()
  )

  return found?.textContent?.trim() || ''
}

function getCoordinates(entry: Element) {
  const point = Array.from(entry.getElementsByTagName('*')).find(
    (item) => item.localName.toLowerCase() === 'point'
  )

  if (point?.textContent) {
    const values = point.textContent.trim().split(/[,\s]+/).map(Number)

    if (
      values.length >= 2 &&
      Number.isFinite(values[0]) &&
      Number.isFinite(values[1])
    ) {
      return {
        latitude: values[0],
        longitude: values[1],
      }
    }
  }

  const latitude = getText(entry, 'lat')
  const longitude = getText(entry, 'long')

  if (latitude && longitude) {
    const lat = Number(latitude)
    const lon = Number(longitude)

    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180
    ) {
      return { latitude: lat, longitude: lon }
    }
  }

  return { latitude: null, longitude: null }
}

function getLevel(title: string, summary: string) {
  const text = `${title} ${summary}`.toLowerCase()

  if (text.includes('cancellation') || text.includes('cancelled')) {
    return 'cancelled'
  }

  if (text.includes('warning')) return 'warning'
  if (text.includes('watch')) return 'watch'
  if (text.includes('advisory')) return 'advisory'

  return 'information'
}

function parseFeed(xml: string, source: string): TsunamiEvent[] {
  const document = new DOMParser().parseFromString(
    xml,
    'application/xml'
  )

  if (document.querySelector('parsererror')) {
    throw new Error(`${source}: Invalid XML response`)
  }

  return Array.from(
    document.getElementsByTagNameNS('*', 'entry')
  ).map((entry) => {
    const title = getText(entry, 'title') || 'Tsunami bulletin'

    const summary =
      getText(entry, 'summary') ||
      getText(entry, 'content') ||
      'No bulletin description available'

    const date =
      getText(entry, 'updated') ||
      getText(entry, 'published')

    const id =
      getText(entry, 'id') ||
      `${source}-${title}-${date}`

    const linkElement = Array.from(
      entry.getElementsByTagNameNS('*', 'link')
    ).find((link) => {
      const rel = link.getAttribute('rel')
      return !rel || rel === 'alternate'
    })

    const coordinates = getCoordinates(entry)

    return {
      id,
      title,
      summary,
      date,
      source,
      level: getLevel(title, summary),
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      link: linkElement?.getAttribute('href') || '',
    }
  })
}

export default function TsunamiMonitoring({ viewerRef }: Props) {
  const [events, setEvents] = useState<TsunamiEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState<string[]>([])
  const [lastUpdated, setLastUpdated] = useState('')
  const [feedAvailability, setFeedAvailability] = useState<
    Record<string, boolean>
  >({})
  const [visible, setVisible] = useState(true)

  const fetchTsunamis = async () => {
    setLoading(true)
    setErrors([])

    try {
      const statusResponse = await fetch(
        `${BASE_PATH}status.json?t=${Date.now()}`,
        { cache: 'no-store' }
      )

      if (!statusResponse.ok) {
        throw new Error(
          `Tsunami status file unavailable: HTTP ${statusResponse.status}`
        )
      }

      const status: FeedStatusFile = await statusResponse.json()

      setLastUpdated(
        status.lastChecked
          ? new Date(status.lastChecked).toLocaleString()
          : 'Unavailable'
      )

      const results = await Promise.all(
        FEEDS.map(async (feed) => {
          const feedStatus = status.feeds?.[
            feed.id as keyof FeedStatusFile['feeds']
          ]

          if (!feedStatus?.available) {
            throw new Error(
              `${feed.name}: ${
                feedStatus?.error || 'Feed unavailable during scheduled update'
              }`
            )
          }

          const response = await fetch(
            `${BASE_PATH}${feed.file}?t=${Date.now()}`,
            { cache: 'no-store' }
          )

          if (!response.ok) {
            throw new Error(
              `${feed.name}: HTTP ${response.status}`
            )
          }

          const xml = await response.text()

          return parseFeed(xml, feed.name)
        }).map(async (promise) => {
          try {
            return await promise
          } catch (error) {
            return {
              error: error instanceof Error
                ? error.message
                : 'Unknown feed error',
            }
          }
        })
      )

      const collectedEvents: TsunamiEvent[] = []
      const collectedErrors: string[] = []
      const availability: Record<string, boolean> = {}

      results.forEach((result, index) => {
        const feed = FEEDS[index]

        if (Array.isArray(result)) {
          collectedEvents.push(...result)
          availability[feed.id] = true
        } else {
          collectedErrors.push(result.error)
          availability[feed.id] = false
        }
      })

      const uniqueEvents = new Map<string, TsunamiEvent>()

      collectedEvents.forEach((event) => {
        uniqueEvents.set(event.id, event)
      })

      const sortedEvents = Array.from(uniqueEvents.values()).sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      )

      setEvents(sortedEvents)
      setErrors(collectedErrors)
      setFeedAvailability(availability)
    } catch (error) {
      setErrors([
        error instanceof Error
          ? error.message
          : 'Unable to retrieve tsunami bulletins',
      ])
      setFeedAvailability({})
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTsunamis()

    const interval = window.setInterval(
      fetchTsunamis,
      15 * 60 * 1000
    )

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const viewer = viewerRef?.current?.cesiumElement
    if (!viewer) return

    const prefix = 'world-in-view-tsunami-'

    const existing = viewer.entities.values.filter((entity: any) =>
      String(entity.id).startsWith(prefix)
    )

    existing.forEach((entity: any) =>
      viewer.entities.remove(entity)
    )

    if (!visible) return

    events.forEach((event) => {
      if (
        event.latitude === null ||
        event.longitude === null
      ) return

      const color =
        event.level === 'warning'
          ? Color.RED
          : event.level === 'watch'
            ? Color.ORANGE
            : event.level === 'advisory'
              ? Color.YELLOW
              : Color.CYAN

      viewer.entities.add({
        id: `${prefix}${event.id}`,
        name: event.title,
        position: Cartesian3.fromDegrees(
          event.longitude,
          event.latitude
        ),
        point: {
          pixelSize: 13,
          color,
          outlineColor: Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: event.title,
          font: '12px sans-serif',
          fillColor: Color.WHITE,
          outlineColor: Color.BLACK,
          outlineWidth: 3,
          style: 2,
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

  const flyToEvent = (event: TsunamiEvent) => {
    const viewer = viewerRef?.current?.cesiumElement

    if (
      !viewer ||
      event.latitude === null ||
      event.longitude === null
    ) return

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        event.longitude,
        event.latitude,
        900000
      ),
      duration: 2,
    })
  }

  const warningCount = events.filter(
    (event) => event.level === 'warning'
  ).length

  const watchCount = events.filter(
    (event) => event.level === 'watch'
  ).length

  const advisoryCount = events.filter(
    (event) => event.level === 'advisory'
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
        🌊 Tsunami Monitoring
      </h3>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '8px',
        marginBottom: '14px',
      }}>
        <div>
          <strong style={{ fontSize: '22px' }}>
            {events.length}
          </strong>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>
            Bulletins
          </div>
        </div>

        <div>
          <strong style={{ fontSize: '22px', color: '#ef4444' }}>
            {warningCount}
          </strong>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>
            Warnings
          </div>
        </div>

        <div>
          <strong style={{ fontSize: '22px', color: '#f59e0b' }}>
            {watchCount}
          </strong>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>
            Watches
          </div>
        </div>

        <div>
          <strong style={{ fontSize: '22px', color: '#facc15' }}>
            {advisoryCount}
          </strong>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>
            Advisories
          </div>
        </div>
      </div>

      <button
        style={button}
        onClick={fetchTsunamis}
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
          ? 'Loading official tsunami bulletins...'
          : `Last feed update: ${lastUpdated}`}
      </div>

      <div style={{
        fontSize: '11px',
        color: '#9ca3af',
        marginTop: '8px',
      }}>
        {FEEDS.map((feed) => (
          <div key={feed.id}>
            {feed.name}:{' '}
            {loading
              ? 'Checking...'
              : feedAvailability[feed.id] === true
                ? 'Available'
                : feedAvailability[feed.id] === false
                  ? 'Unavailable'
                  : 'Not checked'}
          </div>
        ))}
      </div>

      {errors.map((error, index) => (
        <p
          key={index}
          style={{ color: '#f87171', fontSize: '12px' }}
        >
          Feed error: {error}
        </p>
      ))}

      {!loading && errors.length === 0 && events.length === 0 && (
        <p style={{ color: '#86efac' }}>
          Both feeds were retrieved successfully, but no recent
          bulletins were returned.
        </p>
      )}

      {!loading && errors.length > 0 && events.length === 0 && (
        <p style={{ color: '#fbbf24' }}>
          Bulletin data could not be confirmed. Check feed availability
          before interpreting the zero counts.
        </p>
      )}

      <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
        {events.map((event) => {
          const color =
            event.level === 'warning'
              ? '#ef4444'
              : event.level === 'watch'
                ? '#f59e0b'
                : event.level === 'advisory'
                  ? '#facc15'
                  : '#38bdf8'

          return (
            <div
              key={event.id}
              onClick={() => flyToEvent(event)}
              style={{
                padding: '10px',
                marginTop: '8px',
                background: '#1e293b',
                borderRadius: '8px',
                borderLeft: `4px solid ${color}`,
                cursor:
                  event.latitude !== null &&
                  event.longitude !== null
                    ? 'pointer'
                    : 'default',
              }}
            >
              <strong>{event.title}</strong>

              <div style={{
                fontSize: '12px',
                color,
                marginTop: '5px',
              }}>
                {event.level.toUpperCase()}
              </div>

              <div style={{
                fontSize: '12px',
                color: '#cbd5e1',
                marginTop: '5px',
              }}>
                {event.source}
              </div>

              <div style={{
                fontSize: '12px',
                color: '#9ca3af',
                marginTop: '5px',
              }}>
                {event.summary.slice(0, 350)}
              </div>

              <div style={{
                fontSize: '11px',
                color: '#9ca3af',
                marginTop: '5px',
              }}>
                {event.date
                  ? new Date(event.date).toLocaleString()
                  : 'Date unavailable'}
              </div>

              {event.latitude !== null &&
              event.longitude !== null ? (
                <div style={{
                  fontSize: '11px',
                  color: '#60a5fa',
                  marginTop: '5px',
                }}>
                  {event.latitude.toFixed(3)}°, {event.longitude.toFixed(3)}°
                  {' · Click to locate on globe'}
                </div>
              ) : (
                <div style={{
                  fontSize: '11px',
                  color: '#9ca3af',
                  marginTop: '5px',
                }}>
                  Location coordinates not supplied in feed
                </div>
              )}

              {event.link && (
                <a
                  href={event.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    display: 'inline-block',
                    color: '#60a5fa',
                    fontSize: '12px',
                    marginTop: '6px',
                  }}
                >
                  Read official bulletin ↗
                </a>
              )}
            </div>
          )
        })}
      </div>

      <p style={{
        fontSize: '11px',
        color: '#9ca3af',
        marginBottom: 0,
        marginTop: '14px',
      }}>
        Sources: NOAA / National Weather Service, NTWC and PTWC.
        Feed snapshots are updated by GitHub Actions approximately
        every 15 minutes. Coverage is limited to the warning centers'
        service regions, not the entire world. Always follow official
        local emergency instructions.
      </p>
    </div>
  )
}
