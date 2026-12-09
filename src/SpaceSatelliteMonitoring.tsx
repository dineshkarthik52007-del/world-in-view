
import { useEffect, useState } from 'react'

type SpaceEvent = {
  id: string
  type: string
  title: string
  date: string
  details: string
  severity: string
  url: string
}

type Props = {
  showMarkers?: boolean
}

const NASA_API = 'https://ccmc.gsfc.nasa.gov/DONKI-API/get'
const NOAA_ALERTS = 'https://services.swpc.noaa.gov/products/alerts.json'

const styles: Record<string, React.CSSProperties> = {
  panel: {
    background: '#101827',
    border: '1px solid #334155',
    borderRadius: 10,
    padding: 14,
    marginTop: 12,
    color: '#e5e7eb',
    fontFamily: 'Arial, sans-serif',
  },
  heading: {
    fontSize: 16,
    fontWeight: 700,
    marginBottom: 12,
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 8,
    marginBottom: 12,
  },
  stat: {
    background: '#1e293b',
    padding: 10,
    borderRadius: 7,
  },
  number: {
    fontSize: 22,
    fontWeight: 700,
    color: '#38bdf8',
  },
  label: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
  event: {
    background: '#1e293b',
    borderRadius: 7,
    padding: 10,
    marginTop: 8,
  },
  eventTitle: {
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 6,
  },
  detail: {
    fontSize: 11,
    color: '#cbd5e1',
    marginTop: 4,
    overflowWrap: 'anywhere',
  },
  link: {
    display: 'inline-block',
    color: '#60a5fa',
    fontSize: 11,
    marginTop: 8,
    textDecoration: 'none',
  },
  button: {
    background: '#2563eb',
    border: 0,
    color: 'white',
    padding: '8px 12px',
    borderRadius: 6,
    cursor: 'pointer',
    marginTop: 12,
  },
  status: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 10,
  },
}

function eventSeverity(value: string): string {
  const text = value.toLowerCase()

  if (
    text.includes('extreme') ||
    text.includes('severe') ||
    text.includes('g4') ||
    text.includes('g5') ||
    text.includes('s4') ||
    text.includes('s5') ||
    text.includes('r4') ||
    text.includes('r5')
  ) {
    return 'Red'
  }

  if (
    text.includes('strong') ||
    text.includes('moderate') ||
    text.includes('g3') ||
    text.includes('s3') ||
    text.includes('r3') ||
    text.includes('watch')
  ) {
    return 'Orange'
  }

  return 'Green'
}

function SpaceSatelliteMonitoring({ showMarkers = true }: Props) {
  const [events, setEvents] = useState<SpaceEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  async function fetchData() {
    try {
      setError('')

      const today = new Date()
      const endDate = today.toISOString().slice(0, 10)

      const start = new Date()
      start.setDate(start.getDate() - 7)
      const startDate = start.toISOString().slice(0, 10)

      const endpoints = [
        {
          type: 'Solar Flare',
          url: `${NASA_API}/FLR?startDate=${startDate}&endDate=${endDate}`,
        },
        {
          type: 'Coronal Mass Ejection',
          url: `${NASA_API}/CME?startDate=${startDate}&endDate=${endDate}`,
        },
        {
          type: 'Geomagnetic Storm',
          url: `${NASA_API}/GST?startDate=${startDate}&endDate=${endDate}`,
        },
      ]

      const results = await Promise.allSettled(
        endpoints.map(async endpoint => {
          const response = await fetch(endpoint.url)

          if (!response.ok) {
            throw new Error(`${endpoint.type}: HTTP ${response.status}`)
          }

          const data = await response.json()

          if (!Array.isArray(data)) {
            throw new Error(`${endpoint.type}: Invalid response`)
          }

          return { type: endpoint.type, data }
        })
      )

      const nasaEvents: SpaceEvent[] = []
      const failedFeeds: string[] = []

      results.forEach((result, index) => {
        if (result.status !== 'fulfilled') {
          failedFeeds.push(endpoints[index].type)
          console.warn(
            `${endpoints[index].type} feed unavailable:`,
            result.reason
          )
          return
        }

        const { type, data } = result.value

        data.forEach((item: any, i: number) => {
          const date =
            item.beginTime ||
            item.startTime ||
            item.eventTime ||
            item.peakTime ||
            item.closeApproachDate ||
            ''

          const details =
            item.note ||
            item.comment ||
            item.link ||
            item.instruments
              ?.map((instrument: any) => instrument.displayName)
              .join(', ') ||
            'NASA space-weather event record'

          const link =
            item.link ||
            'https://ccmc.gsfc.nasa.gov/DONKI/'

          const identifier =
            item.flrID ||
            item.activityID ||
            item.gstID ||
            `${type}-${i}-${date}`

          nasaEvents.push({
            id: String(identifier),
            type,
            title:
              item.classType ||
              item.eventType ||
              item.activityID ||
              type,
            date,
            details: String(details),
            severity: eventSeverity(
              `${item.classType || ''} ${item.gstID || ''} ${item.eventType || ''}`
            ),
            url: link,
          })
        })
      })

      let noaaEvents: SpaceEvent[] = []
      let noaaAvailable = false

      try {
        const response = await fetch(NOAA_ALERTS)

        if (!response.ok) {
          throw new Error(`NOAA HTTP ${response.status}`)
        }

        const data = await response.json()

        if (!Array.isArray(data)) {
          throw new Error('Invalid NOAA alerts response')
        }

        noaaAvailable = true

        noaaEvents = data.map((item: any, index: number) => {
          const message = String(
            item.message || item.product_id || 'Space weather alert'
          )

          const productCode = String(item.product_id || '')

          const severity = productCode.startsWith('ALTEF')
            ? 'Advisory'
            : eventSeverity(message)

          return {
            id: `NOAA-${productCode || index}`,
            type: 'NOAA Space Weather Alert',
            title: message,
            date:
              item.issue_datetime ||
              item.product_issue_time ||
              '',
            details: message,
            severity,
            url: 'https://www.spaceweather.gov/products/alerts-watches-and-warnings',
          }
        })
      } catch (noaaError) {
        console.error('NOAA alerts unavailable:', noaaError)
      }

      const combined = [...noaaEvents, ...nasaEvents]

      combined.sort((a, b) => {
        return new Date(b.date).getTime() - new Date(a.date).getTime()
      })

      setEvents(combined)
      setLastUpdated(new Date().toLocaleString())

      if (failedFeeds.length > 0 && !noaaAvailable) {
        setError(
          `Unavailable feeds: ${failedFeeds.join(', ')} and NOAA alerts.`
        )
      } else if (failedFeeds.length > 0) {
        setError(
          `Some NASA feeds are unavailable: ${failedFeeds.join(', ')}. Available feeds are displayed.`
        )
      } else if (!noaaAvailable) {
        setError('NOAA alerts are currently unavailable.')
      }
    } catch (err) {
      console.error(err)
      setError('Unable to retrieve space-weather data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()

    const interval = setInterval(fetchData, 10 * 60 * 1000)

    return () => clearInterval(interval)
  }, [])

  const red = events.filter(event => event.severity === 'Red').length
  const orange = events.filter(event => event.severity === 'Orange').length
  const other = events.length - red - orange

  return (
    <div style={styles.panel}>
      <div style={styles.heading}>
        🚀 Space & Satellite Monitoring
      </div>

      <div style={styles.stats}>
        <div style={styles.stat}>
          <div style={styles.number}>{events.length}</div>
          <div style={styles.label}>Total events and alerts</div>
        </div>

        <div style={styles.stat}>
          <div style={{ ...styles.number, color: '#f87171' }}>
            {red}
          </div>
          <div style={styles.label}>Red severity</div>
        </div>

        <div style={styles.stat}>
          <div style={{ ...styles.number, color: '#fb923c' }}>
            {orange}
          </div>
          <div style={styles.label}>Orange severity</div>
        </div>

        <div style={styles.stat}>
          <div style={{ ...styles.number, color: '#4ade80' }}>
            {other}
          </div>
          <div style={styles.label}>Green / Advisory / Other</div>
        </div>
      </div>

      {loading && (
        <div style={styles.status}>
          Loading NASA and NOAA data...
        </div>
      )}

      {error && (
        <div style={{ ...styles.status, color: '#fbbf24' }}>
          {error}
        </div>
      )}

      {!loading && events.length === 0 && !error && (
        <div style={styles.status}>
          No events were returned by the available feeds.
        </div>
      )}

      {events.slice(0, 30).map(event => (
        <div key={event.id} style={styles.event}>
          <div style={styles.eventTitle}>
            {event.type}
          </div>

          <div style={styles.detail}>
            {event.title}
          </div>

          <div style={styles.detail}>
            Date: {event.date || 'Not available'}
          </div>

          <div style={styles.detail}>
            Severity: {event.severity}
          </div>

          <div style={styles.detail}>
            {event.details}
          </div>

          <a
            href={event.url}
            target="_blank"
            rel="noreferrer"
            style={styles.link}
          >
            View official source ↗
          </a>
        </div>
      ))}

      <button
        style={styles.button}
        onClick={() => {
          setLoading(true)
          fetchData()
        }}
      >
        ↻ Refresh
      </button>

      <div style={styles.status}>
        Last checked: {lastUpdated || 'Waiting for data'}
      </div>

      <div style={styles.status}>
        Sources: NASA CCMC DONKI and NOAA Space Weather Prediction Center.
      </div>

      <div style={styles.status}>
        Updates every 10 minutes. NASA event records and NOAA alerts are
        published at their respective source update intervals. This panel
        does not represent every satellite or spacecraft.
      </div>

      <div style={styles.status}>
        {showMarkers
          ? 'Space-weather events are currently displayed as a data list.'
          : 'Map display disabled.'}
      </div>
    </div>
  )
}

export default SpaceSatelliteMonitoring
