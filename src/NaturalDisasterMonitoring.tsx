
import { useEffect, useState } from 'react'
import { Cartesian3, Color } from 'cesium'
import { Entity } from 'resium'

type DisasterEvent = {
  id: string
  name: string
  country: string
  alert: string
  date: string
  latitude: number
  longitude: number
  url: string
}

type Props = {
  showMarkers?: boolean
}

const BASE = import.meta.env.BASE_URL

export default function NaturalDisasterMonitoring({
  showMarkers = true,
}: Props) {
  const [events, setEvents] = useState<DisasterEvent[]>([])
  const [status, setStatus] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadData() {
    try {
      const timestamp = Date.now()

      const [eventsResponse, statusResponse] = await Promise.all([
        fetch(`${BASE}natural-disaster/events.json?t=${timestamp}`),
        fetch(`${BASE}natural-disaster/status.json?t=${timestamp}`),
      ])

      if (!eventsResponse.ok || !statusResponse.ok) {
        throw new Error('Natural disaster data files unavailable')
      }

      const eventData = await eventsResponse.json()
      const statusData = await statusResponse.json()

      setEvents(Array.isArray(eventData) ? eventData : [])
      setStatus(statusData)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    const timer = window.setInterval(loadData, 10 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])

  const red = events.filter(e => e.alert?.toLowerCase() === 'red').length
  const orange = events.filter(e => e.alert?.toLowerCase() === 'orange').length
  const green = events.filter(e => e.alert?.toLowerCase() === 'green').length

  return (
    <>
      {showMarkers && events.slice(0, 300).map(event => (
        <Entity
          key={event.id}
          name={event.name}
          position={Cartesian3.fromDegrees(
            event.longitude,
            event.latitude,
            0
          )}
          point={{
            pixelSize: 10,
            color:
              event.alert?.toLowerCase() === 'red'
                ? Color.RED
                : event.alert?.toLowerCase() === 'orange'
                ? Color.ORANGE
                : Color.YELLOW,
            outlineColor: Color.WHITE,
            outlineWidth: 1,
          }}
          description={`
            <h3>${event.name}</h3>
            <p>Country: ${event.country}</p>
            <p>Alert: ${event.alert}</p>
            <p>Date: ${event.date}</p>
            <a href="${event.url}" target="_blank" rel="noopener noreferrer">
              View official event
            </a>
          `}
        />
      ))}

      <div style={{
        background: '#101827',
        color: 'white',
        padding: '16px',
        borderRadius: '10px',
        maxHeight: '75vh',
        overflowY: 'auto',
      }}>
        <h2>🌍 Natural Disaster Monitoring</h2>
        <p>GDACS · Global drought event reports</p>

        {loading && <p>Loading disaster data...</p>}
        {error && <p style={{ color: '#ff7777' }}>{error}</p>}

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '10px',
        }}>
          <div>
            <h2>{events.length}</h2>
            <p>Events reported</p>
          </div>
          <div>
            <h2>{red}</h2>
            <p>Red alerts</p>
          </div>
          <div>
            <h2>{orange}</h2>
            <p>Orange alerts</p>
          </div>
          <div>
            <h2>{green}</h2>
            <p>Green alerts</p>
          </div>
        </div>

        <hr />

        <h3>GDACS feed status</h3>
        <p>
          {status?.available
            ? '🟢 Data available'
            : '🔴 Feed unavailable'}
        </p>

        <p>
          Last successful collection:{' '}
          {status?.lastChecked
            ? new Date(status.lastChecked).toLocaleString()
            : 'Not available'}
        </p>

        <p>Automatic website refresh: Every 10 minutes</p>

        <hr />

        <h3>Latest reported drought events</h3>

        {events.length === 0 && !loading && (
          <p>No drought events are currently reported in this feed.</p>
        )}

        {events.slice(0, 20).map(event => (
          <div key={event.id} style={{
            borderBottom: '1px solid #344054',
            padding: '10px 0',
          }}>
            <strong>{event.name}</strong>
            <p>Country: {event.country}</p>
            <p>Alert: {event.alert}</p>
            <p>Date: {event.date}</p>
            {event.url && (
              <a
                href={event.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#72b7ff' }}
              >
                View official event ↗
              </a>
            )}
          </div>
        ))}

        <hr />

        <p style={{ fontSize: '12px', color: '#b8c2d1' }}>
          Source: Global Disaster Awareness and Coordination System (GDACS).
          Drought reports are not live soil-moisture or rainfall measurements.
          Data availability and reporting frequency depend on GDACS.
        </p>

        <a
          href="https://www.gdacs.org/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#72b7ff' }}
        >
          Visit official GDACS website ↗
        </a>
      </div>
    </>
  )
}
