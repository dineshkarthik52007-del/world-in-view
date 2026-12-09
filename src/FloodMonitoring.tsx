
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

const API =
  'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH'

function getText(value: unknown, fallback = 'Not available'): string {
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

function getCoordinates(geometry: any): [number, number] | null {
  if (!geometry?.coordinates) return null

  const findPoint = (value: any): [number, number] | null => {
    if (
      Array.isArray(value) &&
      value.length >= 2 &&
      typeof value[0] === 'number' &&
      typeof value[1] === 'number'
    ) {
      return [value[0], value[1]]
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const point = findPoint(item)
        if (point) return point
      }
    }

    return null
  }

  return findPoint(geometry.coordinates)
}

function getAlertColor(alert: string) {
  const level = alert.toLowerCase()

  if (level.includes('red')) return Color.RED
  if (level.includes('orange')) return Color.ORANGE
  return Color.GREEN
}

export default function FloodMonitoring() {
  const [events, setEvents] = useState<FloodEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [totalEvents, setTotalEvents] = useState(0)

  useEffect(() => {
    let active = true

    const fetchFloods = async () => {
      try {
        const now = new Date()
        const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

        const fromDate = from.toISOString().slice(0, 10)
        const toDate = now.toISOString().slice(0, 10)

        const url =
          `${API}?eventlist=FL&fromdate=${fromDate}&todate=${toDate}`

        const response = await fetch(url)

        if (!response.ok) {
          throw new Error(`GDACS API error: ${response.status}`)
        }

        const data = await response.json()

        const features = Array.isArray(data)
          ? data
          : Array.isArray(data.features)
            ? data.features
            : []

        const parsed: FloodEvent[] = features
          .map((feature: any, index: number) => {
            const properties = feature.properties ?? feature
            const coordinates = getCoordinates(feature.geometry)

            if (!coordinates) return null

            const [longitude, latitude] = coordinates

            if (
              !Number.isFinite(latitude) ||
              !Number.isFinite(longitude) ||
              Math.abs(latitude) > 90 ||
              Math.abs(longitude) > 180
            ) {
              return null
            }

            const eventId = getText(
              properties.eventid ?? properties.id,
              String(index)
            )

            const eventType = getText(properties.eventtype, 'FL')

            return {
              id: `${eventType}-${eventId}`,
              name: getText(
                properties.name ??
                properties.eventname ??
                properties.title,
                'Flood event'
              ),
              country: getText(
                properties.country ??
                properties.countryname
              ),
              alert: getText(
                properties.alertlevel ??
                properties.alert,
                'Unspecified'
              ),
              date: getText(
                properties.fromdate ??
                properties.todate ??
                properties.datetime ??
                properties.date
              ),
              latitude,
              longitude,
              url: getText(
                properties.url ??
                properties.link,
                `https://www.gdacs.org/report.aspx?eventtype=FL&eventid=${eventId}`
              )
            }
          })
          .filter((event: FloodEvent | null): event is FloodEvent => event !== null)

        if (!active) return

        setEvents(parsed)
        setTotalEvents(features.length)
        setLastUpdated(new Date().toLocaleString())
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

    fetchFloods()

    const interval = window.setInterval(fetchFloods, 10 * 60 * 1000)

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
      <section
        style={{
          background: '#101827',
          color: '#ffffff',
          padding: '16px',
          borderRadius: '10px',
          marginTop: '12px',
          fontFamily: 'Arial, sans-serif'
        }}
      >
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
              {totalEvents}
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
              : '● Data available'}
        </p>

        <p style={{ color: '#9ca3af', fontSize: '11px' }}>
          Last successful update: {lastUpdated || 'Waiting for data'}
        </p>

        <p style={{ color: '#9ca3af', fontSize: '11px' }}>
          Automatic refresh: Every 10 minutes
        </p>

        <hr style={{ borderColor: '#374151', margin: '14px 0' }} />

        <strong>Latest reported flood events</strong>

        <div style={{ marginTop: '10px' }}>
          {events.length === 0 && !loading && (
            <p style={{ fontSize: '12px', color: '#9ca3af' }}>
              {error ? 'Flood data could not be loaded.' : 'No flood events with valid coordinates found.'}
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

              <p style={{ margin: '5px 0' }}>
                Country: {event.country}
              </p>

              <p style={{ margin: '5px 0' }}>
                Alert: <span style={{
                  color: getAlertColor(event.alert).toCssColorString()
                }}>
                  {event.alert}
                </span>
              </p>

              <p style={{ margin: '5px 0' }}>
                Coordinates: {event.latitude.toFixed(3)}, {event.longitude.toFixed(3)}
              </p>

              <p style={{ margin: '5px 0' }}>
                Date: {event.date}
              </p>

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
          Event reports are not live river-level measurements or guaranteed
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
            color: getAlertColor(event.alert),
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
