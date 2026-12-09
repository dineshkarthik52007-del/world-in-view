
import { useEffect, useState } from 'react'
import { Cartesian3, Color } from 'cesium'
import { Entity } from 'resium'

type FloodEvent = {
  id: string
  name: string
  country: string
  alert: string
  date: string
  latitude: number
  longitude: number
  url: string
}

type FloodStatus = {
  available: boolean
  lastChecked: string
  totalEvents: number
  retainedEvents: number
  source: string
  error: string | null
}

const BASE = import.meta.env.BASE_URL

function alertColor(alert: string) {
  const value = alert.toLowerCase()

  if (value.includes('red')) return Color.RED
  if (value.includes('orange')) return Color.ORANGE

  return Color.GREEN
}

export default function FloodMonitoring() {
  const [events, setEvents] = useState<FloodEvent[]>([])
  const [status, setStatus] = useState<FloodStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const fetchFloodData = async () => {
      try {
        const timestamp = Date.now()

        const [eventsResponse, statusResponse] = await Promise.all([
          fetch(`${BASE}flood/floods.json?t=${timestamp}`),
          fetch(`${BASE}flood/status.json?t=${timestamp}`)
        ])

        if (!eventsResponse.ok || !statusResponse.ok) {
          throw new Error('Unable to access flood data files')
        }

        const [eventsData, statusData] = await Promise.all([
          eventsResponse.json(),
          statusResponse.json()
        ])

        if (!Array.isArray(eventsData)) {
          throw new Error('Invalid flood events data')
        }

        if (!active) return

        setEvents(eventsData)
        setStatus(statusData)
        setError('')
      } catch (err) {
        if (!active) return

        setError(
          err instanceof Error ? err.message : 'Unable to load flood data'
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchFloodData()

    const interval = window.setInterval(
      fetchFloodData,
      10 * 60 * 1000
    )

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  const redCount = events.filter(
    event => event.alert.toLowerCase().includes('red')
  ).length

  const orangeCount = events.filter(
    event => event.alert.toLowerCase().includes('orange')
  ).length

  const greenCount = events.filter(
    event => event.alert.toLowerCase().includes('green')
  ).length

  return (
    <>
      <section style={{
        background: '#101827',
        color: '#ffffff',
        padding: '16px',
        borderRadius: '10px',
        marginTop: '12px',
        fontFamily: 'Arial, sans-serif'
      }}>
        <h3 style={{ marginTop: 0 }}>
          🌊 GLOBAL FLOOD MONITORING
        </h3>

        <p style={{ color: '#9ca3af', fontSize: '12px' }}>
          GDACS · Global flood event reports · Last 30 days
        </p>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '10px'
        }}>
          <div>
            <strong style={{ fontSize: '22px' }}>
              {events.length}
            </strong>
            <div>Events with locations</div>
          </div>

          <div>
            <strong style={{ fontSize: '22px' }}>
              {status?.totalEvents ?? 0}
            </strong>
            <div>Events reported</div>
          </div>

          <div>
            <strong style={{ color: '#ef4444', fontSize: '20px' }}>
              {redCount}
            </strong>
            <div>Red alerts</div>
          </div>

          <div>
            <strong style={{ color: '#f97316', fontSize: '20px' }}>
              {orangeCount}
            </strong>
            <div>Orange alerts</div>
          </div>

          <div>
            <strong style={{ color: '#22c55e', fontSize: '20px' }}>
              {greenCount}
            </strong>
            <div>Green alerts</div>
          </div>
        </div>

        <hr style={{ borderColor: '#374151', margin: '14px 0' }} />

        <strong>GDACS flood feed status</strong>

        <p style={{ fontSize: '13px' }}>
          {loading
            ? 'Loading flood information...'
            : error
              ? `Feed unavailable: ${error}`
              : status?.available
                ? '● Data available'
                : `● Feed unavailable: ${status?.error || 'No data available'}`}
        </p>

        <p style={{ color: '#9ca3af', fontSize: '11px' }}>
          Last successful collection: {
            status?.available && status.lastChecked
              ? new Date(status.lastChecked).toLocaleString()
              : 'Not available'
          }
        </p>

        <p style={{ color: '#9ca3af', fontSize: '11px' }}>
          Automatic website refresh: Every 10 minutes
        </p>

        <hr style={{ borderColor: '#374151', margin: '14px 0' }} />

        <strong>Latest reported flood events</strong>

        <div style={{ marginTop: '10px' }}>
          {events.length === 0 && !loading && (
            <p style={{ fontSize: '12px', color: '#9ca3af' }}>
              {error
                ? 'Flood data could not be loaded.'
                : 'No flood events with valid coordinates found in this reporting period.'}
            </p>
          )}

          {events.slice(0, 15).map(event => (
            <div
              key={event.id}
              style={{
                borderBottom: '1px solid #374151',
                padding: '10px 0',
                fontSize: '12px'
              }}
            >
              <strong>{event.name}</strong>

              <p>Country: {event.country}</p>

              <p>
                Alert: <span style={{
                  color: alertColor(event.alert).toCssColorString()
                }}>
                  {event.alert}
                </span>
              </p>

              <p>
                Coordinates: {event.latitude.toFixed(3)}, {event.longitude.toFixed(3)}
              </p>

              <p>Date: {event.date || 'Not available'}</p>

              <a
                href={event.url}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#60a5fa' }}
              >
                View official event ↗
              </a>
            </div>
          ))}
        </div>

        <p style={{ fontSize: '11px', color: '#9ca3af' }}>
          Source: Global Disaster Awareness and Coordination System (GDACS).
          Reports are not live river-level measurements or guaranteed
          real-time flood observations.
        </p>

        <a
          href="https://www.gdacs.org/"
          target="_blank"
          rel="noreferrer"
          style={{ color: '#60a5fa', fontSize: '12px' }}
        >
          Visit official GDACS website ↗
        </a>
      </section>

      {events.slice(0, 300).map(event => (
        <Entity
          key={event.id}
          name={`Flood: ${event.name}`}
          position={Cartesian3.fromDegrees(
            event.longitude,
            event.latitude,
            0
          )}
          point={{
            pixelSize: 11,
            color: alertColor(event.alert),
            outlineColor: Color.WHITE,
            outlineWidth: 1
          }}
          description={`
            <b>${event.name}</b><br/>
            Country: ${event.country}<br/>
            Alert: ${event.alert}<br/>
            Date: ${event.date}<br/>
            Latitude: ${event.latitude}<br/>
            Longitude: ${event.longitude}
          `}
        />
      ))}
    </>
  )
}
