
import { useEffect, useState } from 'react'
import { Cartesian3, Color } from 'cesium'
import { Entity } from 'resium'

type Fire = {
  latitude: number
  longitude: number
  brightness?: number
  scan?: number
  track?: number
  acq_date?: string
  acq_time?: string
  satellite?: string
  instrument?: string
  confidence?: string
  version?: string
  bright_ti4?: number
  bright_ti5?: number
  frp?: number
  daynight?: string
}

type FireStatus = {
  available: boolean
  lastChecked?: string
  totalDetections?: number
  retainedDetections?: number
  markerLimit?: number
  sensors?: Record<string, {
    available: boolean
    count?: number
    error?: string
  }>
  error?: string
}

const BASE = `${import.meta.env.BASE_URL}wildfire/`

const SENSOR_NAMES: Record<string, string> = {
  VIIRS_NOAA20_NRT: 'NOAA-20 VIIRS',
  VIIRS_NOAA21_NRT: 'NOAA-21 VIIRS',
  VIIRS_SNPP_NRT: 'Suomi-NPP VIIRS',
}

export default function WildfireMonitoring() {
  const [fires, setFires] = useState<Fire[]>([])
  const [status, setStatus] = useState<FireStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const loadData = async () => {
      try {
        const [fireResponse, statusResponse] = await Promise.all([
          fetch(`${BASE}fires.json?t=${Date.now()}`, {
            cache: 'no-store',
          }),
          fetch(`${BASE}status.json?t=${Date.now()}`, {
            cache: 'no-store',
          }),
        ])

        if (!fireResponse.ok || !statusResponse.ok) {
          throw new Error('Wildfire data files are not available.')
        }

        const fireData = await fireResponse.json()
        const statusData: FireStatus = await statusResponse.json()

        if (!active) return

        setFires(Array.isArray(fireData) ? fireData : [])
        setStatus(statusData)
        setError('')
      } catch (err) {
        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load wildfire data.'
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    loadData()

    const timer = window.setInterval(
      loadData,
      15 * 60 * 1000
    )

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const validFires = fires.filter(
    fire =>
      Number.isFinite(fire.latitude) &&
      Number.isFinite(fire.longitude) &&
      fire.latitude >= -90 &&
      fire.latitude <= 90 &&
      fire.longitude >= -180 &&
      fire.longitude <= 180
  )

  const formatTime = (date?: string, time?: string) => {
    if (!date) return 'Time unavailable'

    const raw = (time ?? '0000').padStart(4, '0')

    return `${date} ${raw.slice(0, 2)}:${raw.slice(2, 4)} UTC`
  }

  return (
    <section
      style={{
        background: '#111827',
        color: '#f9fafb',
        padding: 14,
        borderRadius: 10,
        marginBottom: 12,
        fontSize: 13,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <strong style={{ fontSize: 15 }}>
          🔥 GLOBAL WILDFIRE MONITORING
        </strong>

        <span style={{ color: '#9ca3af', fontSize: 11 }}>
          NASA FIRMS
        </span>
      </div>

      <p style={{ color: '#9ca3af', margin: '8px 0 12px' }}>
        Satellite-detected thermal anomalies · Global coverage
      </p>

      {loading && (
        <p>Loading wildfire observations...</p>
      )}

      {!loading && error && (
        <p style={{ color: '#fca5a5' }}>
          {error}
        </p>
      )}

      {!loading && status && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            <div
              style={{
                background: '#1f2937',
                padding: 10,
                borderRadius: 8,
              }}
            >
              <div style={{ color: '#9ca3af' }}>
                Detections reported
              </div>

              <strong style={{ fontSize: 21 }}>
                {(status.totalDetections ?? validFires.length).toLocaleString()}
              </strong>
            </div>

            <div
              style={{
                background: '#1f2937',
                padding: 10,
                borderRadius: 8,
              }}
            >
              <div style={{ color: '#9ca3af' }}>
                Records retained
              </div>

              <strong style={{ fontSize: 21 }}>
                {(status.retainedDetections ?? validFires.length).toLocaleString()}
              </strong>
            </div>
          </div>

          <div
            style={{
              marginTop: 10,
              padding: 10,
              borderRadius: 8,
              background: '#1f2937',
            }}
          >
            <strong>NASA FIRMS feed status</strong>

            {status.available ? (
              <p style={{ color: '#86efac', margin: '6px 0' }}>
                ● Data available
              </p>
            ) : (
              <p style={{ color: '#fca5a5', margin: '6px 0' }}>
                ● Data unavailable
              </p>
            )}

            {Object.entries(status.sensors ?? {}).map(
              ([sensor, details]) => (
                <div
                  key={sensor}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '4px 0',
                    borderTop: '1px solid #374151',
                  }}
                >
                  <span>
                    {SENSOR_NAMES[sensor] ?? sensor}
                  </span>

                  <span
                    style={{
                      color: details.available
                        ? '#86efac'
                        : '#fca5a5',
                    }}
                  >
                    {details.available
                      ? 'Available'
                      : 'Unavailable'}
                  </span>
                </div>
              )
            )}

            {status.error && (
              <p style={{ color: '#fca5a5' }}>
                {status.error}
              </p>
            )}
          </div>

          <div
            style={{
              marginTop: 10,
              color: '#9ca3af',
              fontSize: 11,
            }}
          >
            Last data collection:{' '}
            {status.lastChecked
              ? new Date(status.lastChecked).toLocaleString()
              : 'Unavailable'}
          </div>

          {!status.available && (
            <p style={{ color: '#fbbf24' }}>
              No usable data was collected in the latest update.
              Check the GitHub Actions workflow and NASA FIRMS feed status.
            </p>
          )}

          <p
            style={{
              color: '#9ca3af',
              fontSize: 11,
              lineHeight: 1.5,
            }}
          >
            Map displays up to 3,000 highest-FRP detections from
            the retained records. A satellite thermal detection is
            not automatically a confirmed wildfire. Satellite
            observations may be delayed.
          </p>

          <a
            href="https://firms.modaps.eosdis.nasa.gov/map/"
            target="_blank"
            rel="noreferrer"
            style={{ color: '#60a5fa' }}
          >
            View official NASA FIRMS map ↗
          </a>

          <div style={{ marginTop: 12 }}>
            <strong>Latest detected hotspots</strong>

            {validFires.length === 0 ? (
              <p style={{ color: '#9ca3af' }}>
                No detections available.
              </p>
            ) : (
              validFires.slice(0, 8).map((fire, index) => (
                <div
                  key={`${fire.latitude}-${fire.longitude}-${fire.acq_date}-${fire.acq_time}-${index}`}
                  style={{
                    borderTop: '1px solid #374151',
                    padding: '8px 0',
                  }}
                >
                  <strong>
                    {fire.satellite ?? 'Satellite'} · FRP{' '}
                    {fire.frp ?? 'N/A'}
                  </strong>

                  <div style={{ color: '#9ca3af' }}>
                    {fire.latitude.toFixed(3)},{' '}
                    {fire.longitude.toFixed(3)}
                  </div>

                  <div style={{ color: '#9ca3af' }}>
                    {formatTime(fire.acq_date, fire.acq_time)}
                  </div>

                  <div style={{ color: '#9ca3af' }}>
                    Confidence: {fire.confidence ?? 'N/A'} ·{' '}
                    {fire.daynight === 'D'
                      ? 'Day'
                      : fire.daynight === 'N'
                        ? 'Night'
                        : 'Unknown'}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </section>
  )
}

export function WildfireMapMarkers() {
  const [fires, setFires] = useState<Fire[]>([])

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const response = await fetch(
          `${BASE}fires.json?t=${Date.now()}`,
          { cache: 'no-store' }
        )

        if (!response.ok) return

        const data = await response.json()

        if (active && Array.isArray(data)) {
          const valid = data.filter((fire: Fire) =>
            Number.isFinite(fire.latitude) &&
            Number.isFinite(fire.longitude) &&
            fire.latitude >= -90 &&
            fire.latitude <= 90 &&
            fire.longitude >= -180 &&
            fire.longitude <= 180
          )

          setFires(
            [...valid]
              .sort((a, b) => (b.frp ?? 0) - (a.frp ?? 0))
              .slice(0, 3000)
          )
        }
      } catch {
        // The monitoring panel reports feed errors.
      }
    }

    load()

    const timer = window.setInterval(
      load,
      15 * 60 * 1000
    )

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  return (
    <>
      {fires.map((fire, index) => (
        <Entity
          key={`wildfire-${index}`}
          name={`NASA FIRMS thermal detection · FRP ${fire.frp ?? 'N/A'}`}
          position={Cartesian3.fromDegrees(
            fire.longitude,
            fire.latitude
          )}
          point={{
            pixelSize: 6,
            color: Color.ORANGERED,
            outlineColor: Color.WHITE,
            outlineWidth: 1,
          }}
          description={`
            <strong>NASA FIRMS satellite detection</strong><br/>
            Latitude: ${fire.latitude}<br/>
            Longitude: ${fire.longitude}<br/>
            Satellite: ${fire.satellite ?? 'Unknown'}<br/>
            Instrument: ${fire.instrument ?? 'Unknown'}<br/>
            FRP: ${fire.frp ?? 'N/A'} MW<br/>
            Confidence: ${fire.confidence ?? 'N/A'}<br/>
            Observation: ${fire.acq_date ?? ''} ${fire.acq_time ?? ''} UTC<br/>
            <a href="https://firms.modaps.eosdis.nasa.gov/map/" target="_blank" rel="noreferrer">NASA FIRMS</a>
          `}
        />
      ))}
    </>
  )
}
