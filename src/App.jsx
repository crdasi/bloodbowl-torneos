import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import {
  CalendarDays,
  ExternalLink,
  Filter,
  MapPin,
  Search,
  ShieldCheck,
  Trophy,
} from 'lucide-react'

const DEFAULT_LOCAL_CSV_URL = '/data/torneos.csv'

const CSV_URL =
  import.meta.env.VITE_TOURNAMENTS_CSV_URL?.trim() ||
  DEFAULT_LOCAL_CSV_URL

const TALLY_FORM_URL = import.meta.env.VITE_TALLY_FORM_URL || 'https://tally.so'

const emptyFilters = {
  search: '',
  comunidad: '',
  provincia: '',
  formato: '',
  naf: '',
  desde: '',
  hasta: '',
}

const normalise = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

const isYes = (value) => {
  const v = normalise(value)
  return ['si', 'sí', 'true', '1', 'yes', 'y', 'x'].includes(v)
}

const dateToTime = (date) => {
  if (!date) return null
  const raw = String(date).trim()

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const time = new Date(`${raw}T00:00:00`).getTime()
    return Number.isNaN(time) ? null : time
  }

  const spanishMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (spanishMatch) {
    const [, day, month, year] = spanishMatch
    const time = new Date(
      `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00:00`,
    ).getTime()
    return Number.isNaN(time) ? null : time
  }

  const fallback = new Date(raw).getTime()
  return Number.isNaN(fallback) ? null : fallback
}

const formatDate = (date) => {
  const time = dateToTime(date)
  if (!time) return 'Sin fecha'

  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(time))
}

const formatShortDate = (date) => {
  const time = dateToTime(date)
  if (!time) return { month: '---', day: '--' }

  const d = new Date(time)
  return {
    month: new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(d).replace('.', ''),
    day: new Intl.DateTimeFormat('es-ES', { day: '2-digit' }).format(d),
  }
}

const formatRange = (start, end) => {
  if (!start) return 'Fecha pendiente'
  if (!end || start === end) return formatDate(start)
  return `${formatDate(start)} · ${formatDate(end)}`
}

const slugify = (value) =>
  normalise(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

function uniqueOptions(items, key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  )
}

function getDeadlineStatus(deadline) {
  if (!deadline) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const deadlineTime = dateToTime(deadline)
  if (!deadlineTime) return null

  const diffDays = Math.ceil((deadlineTime - today.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return { label: 'Inscripción cerrada', tone: 'danger' }
  if (diffDays === 0) return { label: 'Último día de inscripción', tone: 'warning' }
  if (diffDays <= 7) return { label: `Cierra en ${diffDays} días`, tone: 'warning' }
  return { label: `Inscripción hasta ${formatDate(deadline)}`, tone: 'neutral' }
}

function firstFilled(...values) {
  return values.find((value) => String(value ?? '').trim() !== '') ?? ''
}

function readField(row, ...fieldNames) {
  const wanted = fieldNames.map(normalise)

  for (const [key, value] of Object.entries(row)) {
    const cleanedKey = normalise(key).replace(/_\d+$/, '')
    if (wanted.includes(cleanedKey) && String(value ?? '').trim() !== '') {
      return String(value).trim()
    }
  }

  return ''
}

function mapSheetRow(row, index) {
  const nombre = readField(row, 'Nombre del torneo')
  const fechaInicio = readField(row, 'Fecha Inicio del Torneo', 'Fecha inicio del torneo')
  const ciudad = readField(row, 'Ciudad', 'Ciudad del torneo')
  const comunidad = readField(row, 'Comunidad Autónoma', 'Comunidad Autonoma')
  const provincia = readField(row, 'Provincia')
  const direccion = readField(row, 'Dirección', 'Direccion')
  const formato = readField(row, 'Formato')
  const naf = readField(row, 'NAF')
  const plazasTotales = readField(row, 'Plazas Totales')
  const plazasDisponibles = readField(row, 'Plazas disponibles actualmente')
  const enlaceForo = readField(row, 'Enlace Foro')
  const fechaLimite = readField(row, 'Fecha Máxima Inscripción', 'Fecha Maxima Inscripcion')
  const descripcion = readField(row, 'Descripción', 'Descripcion')
  const fechaFin = readField(row, 'Fecha Fin del Torneo')
  const nombreContacto = readField(row, 'Nombre de contacto')
  const emailContacto = readField(row, 'Email de contacto')
  const marcaTemporal = readField(row, 'Marca temporal')

  const aprobadoRaw = readField(row, 'Aprobado', 'Aprobado calendario', 'Validado')
  const hasApprovalColumn = Object.keys(row).some((key) =>
    ['aprobado', 'aprobado calendario', 'validado'].includes(normalise(key)),
  )

  return {
    id:
      slugify(
        `${firstFilled(nombre, 'torneo')}-${firstFilled(
          fechaInicio,
          marcaTemporal,
          String(index + 1),
        )}-${firstFilled(ciudad, provincia, comunidad, String(index + 1))}`,
      ) || `torneo-${index + 1}`,
    nombre,
    fecha_inicio: fechaInicio,
    fecha_fin: fechaFin,
    fecha_limite_inscripcion: fechaLimite,
    comunidad,
    provincia,
    ciudad,
    lugar: direccion,
    formato,
    naf,
    naf_bool: isYes(naf),
    plazas_totales: plazasTotales,
    plazas_disponibles: plazasDisponibles,
    estado: getStatusFromTournament(fechaInicio, fechaLimite, plazasDisponibles),
    enlace_foro: enlaceForo,
    organizador: nombreContacto,
    contacto: emailContacto,
    descripcion,
    aprobado_bool: hasApprovalColumn ? isYes(aprobadoRaw) : true,
  }
}

function getStatusFromTournament(fechaInicio, fechaLimite) {
  const tournamentTime = dateToTime(fechaInicio)
  const deadlineTime = dateToTime(fechaLimite)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (tournamentTime && tournamentTime < today.getTime()) return 'Finalizado'
  if (deadlineTime && deadlineTime < today.getTime()) return 'Inscripción cerrada'
  return 'Inscripciones abiertas'
}

function App() {
  const [tournaments, setTournaments] = useState([])
  const [filters, setFilters] = useState(emptyFilters)
  const [selectedTournament, setSelectedTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [debugInfo, setDebugInfo] = useState('')

  useEffect(() => {
    async function loadTournaments() {
      setLoading(true)
      setLoadError('')
      setDebugInfo('')

      try {
        const response = await fetch(CSV_URL)
        if (!response.ok) throw new Error(`No se pudo cargar el CSV: ${response.status}`)

        const csvText = await response.text()
        const trimmed = csvText.trim().slice(0, 120).toLowerCase()

        if (trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html')) {
          throw new Error(
            'Google está devolviendo una página HTML en vez de un CSV. Publica la hoja como CSV o revisa permisos.',
          )
        }

        const parsed = Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (header) => header.trim(),
        })

        const mappedRows = parsed.data.map(mapSheetRow)
        const approved = mappedRows
          .filter((row) => row.nombre && row.aprobado_bool)
          .sort((a, b) => (dateToTime(a.fecha_inicio) ?? 0) - (dateToTime(b.fecha_inicio) ?? 0))

        setTournaments(approved)

        if (approved.length === 0) {
          const headers = parsed.meta?.fields?.join(', ') || 'sin cabeceras detectadas'
          setDebugInfo(
            `Se ha leído el CSV, pero no se ha encontrado ningún torneo publicable. Cabeceras detectadas: ${headers}`,
          )
        }
      } catch (error) {
        console.error(error)
        setLoadError(error.message || 'No se han podido cargar los torneos.')
      } finally {
        setLoading(false)
      }
    }

    loadTournaments()
  }, [])

  const options = useMemo(
    () => ({
      comunidades: uniqueOptions(tournaments, 'comunidad'),
      provincias: uniqueOptions(
        filters.comunidad
          ? tournaments.filter((t) => t.comunidad === filters.comunidad)
          : tournaments,
        'provincia',
      ),
      formatos: uniqueOptions(tournaments, 'formato'),
    }),
    [tournaments, filters.comunidad],
  )

  const filteredTournaments = useMemo(() => {
    const search = normalise(filters.search)
    const desde = dateToTime(filters.desde)
    const hasta = dateToTime(filters.hasta)

    return tournaments.filter((tournament) => {
      const tournamentDate = dateToTime(tournament.fecha_inicio)

      const matchesSearch =
        !search ||
        [
          tournament.nombre,
          tournament.ciudad,
          tournament.provincia,
          tournament.comunidad,
          tournament.lugar,
          tournament.organizador,
          tournament.descripcion,
        ]
          .map(normalise)
          .some((value) => value.includes(search))

      const matchesComunidad =
        !filters.comunidad || tournament.comunidad === filters.comunidad

      const matchesProvincia =
        !filters.provincia || tournament.provincia === filters.provincia

      const matchesFormato = !filters.formato || tournament.formato === filters.formato

      const matchesNaf =
        !filters.naf ||
        (filters.naf === 'si' && tournament.naf_bool) ||
        (filters.naf === 'no' && !tournament.naf_bool)

      const matchesDesde = !desde || (tournamentDate && tournamentDate >= desde)
      const matchesHasta = !hasta || (tournamentDate && tournamentDate <= hasta)

      return (
        matchesSearch &&
        matchesComunidad &&
        matchesProvincia &&
        matchesFormato &&
        matchesNaf &&
        matchesDesde &&
        matchesHasta
      )
    })
  }, [tournaments, filters])

  const nextTournaments = filteredTournaments.filter((t) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return (dateToTime(t.fecha_inicio) ?? 0) >= today.getTime()
  })

  const tournamentsToShow = nextTournaments.length ? nextTournaments : filteredTournaments

  function updateFilter(key, value) {
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === 'comunidad' ? { provincia: '' } : {}),
    }))
  }

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">Blood Bowl España</p>
          <h1>Calendario de torneos</h1>
        </div>

        <a className="submit-button" href={TALLY_FORM_URL} target="_blank" rel="noreferrer">
          Apunta tu torneo
          <ExternalLink size={17} />
        </a>
      </header>

      <section className="summary-strip">
        <div className="summary-block">
          <Trophy size={20} />
          <span>{tournaments.length}</span>
          <small>torneos publicados</small>
        </div>

        <div className="summary-copy">
          Encuentra torneos por comunidad, provincia, fechas, formato y NAF. Cada torneo enlaza con
          su fuente oficial.
        </div>
      </section>

      <section className="filters-card" aria-label="Filtros">
        <div className="section-title">
          <Filter size={20} />
          <h2>Filtros</h2>
        </div>

        <div className="filters-grid">
          <label>
            Buscar
            <div className="input-with-icon">
              <Search size={18} />
              <input
                value={filters.search}
                onChange={(event) => updateFilter('search', event.target.value)}
                placeholder="Nombre, ciudad, organizador..."
              />
            </div>
          </label>

          <label>
            Comunidad autónoma
            <select
              value={filters.comunidad}
              onChange={(event) => updateFilter('comunidad', event.target.value)}
            >
              <option value="">Todas</option>
              {options.comunidades.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label>
            Provincia
            <select
              value={filters.provincia}
              onChange={(event) => updateFilter('provincia', event.target.value)}
            >
              <option value="">Todas</option>
              {options.provincias.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label>
            Formato
            <select
              value={filters.formato}
              onChange={(event) => updateFilter('formato', event.target.value)}
            >
              <option value="">Todos</option>
              {options.formatos.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label>
            NAF
            <select value={filters.naf} onChange={(event) => updateFilter('naf', event.target.value)}>
              <option value="">Todos</option>
              <option value="si">Sí</option>
              <option value="no">No</option>
            </select>
          </label>

          <label>
            Desde
            <input
              type="date"
              value={filters.desde}
              onChange={(event) => updateFilter('desde', event.target.value)}
            />
          </label>

          <label>
            Hasta
            <input
              type="date"
              value={filters.hasta}
              onChange={(event) => updateFilter('hasta', event.target.value)}
            />
          </label>

          <button className="clear-button" onClick={() => setFilters(emptyFilters)}>
            Limpiar filtros
          </button>
        </div>
      </section>

      <section id="torneos" className="schedule-layout">
        <div>
          <div className="schedule-header">
            <div>
              <p className="eyebrow">Schedule</p>
              <h2>{filteredTournaments.length} torneos encontrados</h2>
            </div>
          </div>

          {loading && <p className="notice">Cargando torneos...</p>}
          {loadError && <p className="notice error">{loadError}</p>}
          {debugInfo && <p className="notice warning">{debugInfo}</p>}

          {!loading && !loadError && !debugInfo && tournamentsToShow.length === 0 && (
            <p className="notice">No hay torneos con estos filtros.</p>
          )}

          <div className="schedule-list">
            {tournamentsToShow.map((tournament) => (
              <TournamentRow
                key={tournament.id}
                tournament={tournament}
                selected={selectedTournament?.id === tournament.id}
                onSelect={() => setSelectedTournament(tournament)}
              />
            ))}
          </div>
        </div>

        <aside className="detail-panel">
          {selectedTournament ? (
            <TournamentDetail tournament={selectedTournament} />
          ) : (
            <div className="empty-detail">
              <CalendarDays size={42} />
              <h3>Selecciona un torneo</h3>
              <p>
                Pulsa una fila para ver fecha límite de inscripción, enlaces, formato y datos
                básicos.
              </p>
            </div>
          )}
        </aside>
      </section>
    </main>
  )
}

function TournamentRow({ tournament, selected, onSelect }) {
  const deadline = getDeadlineStatus(tournament.fecha_limite_inscripcion)
  const dateParts = formatShortDate(tournament.fecha_inicio)

  return (
    <article className={`schedule-row ${selected ? 'selected' : ''}`}>
      <button className="row-main" onClick={onSelect}>
        <div className="date-box">
          <span>{dateParts.month}</span>
          <strong>{dateParts.day}</strong>
        </div>

        <div className="row-content">
          <div className="row-kicker">
            <strong>{formatRange(tournament.fecha_inicio, tournament.fecha_fin)}</strong>
            <span>·</span>
            <span>{tournament.estado || 'Sin estado'}</span>
          </div>

          <h3>{tournament.nombre}</h3>

          <div className="row-meta">
            <span>
              <MapPin size={16} />
              {tournament.ciudad || 'Ciudad pendiente'},{' '}
              {tournament.provincia || 'Provincia pendiente'}
            </span>
            <span>{tournament.formato || 'Formato pendiente'}</span>
            {tournament.naf_bool && (
              <span className="mini-naf">
                <ShieldCheck size={14} />
                NAF
              </span>
            )}
          </div>
        </div>

        <div className="spots-box">
          <span>Plazas</span>
          <strong>{tournament.plazas_totales || '?'}</strong>
        </div>
      </button>

      <div className="row-actions">
        {deadline && <span className={`deadline ${deadline.tone}`}>{deadline.label}</span>}

        {tournament.enlace_foro ? (
          <a className="forum-button" href={tournament.enlace_foro} target="_blank" rel="noreferrer">
            Ver foro
            <ExternalLink size={16} />
          </a>
        ) : (
          <span className="forum-button disabled">Sin foro</span>
        )}
      </div>
    </article>
  )
}

function TournamentDetail({ tournament }) {
  const deadline = getDeadlineStatus(tournament.fecha_limite_inscripcion)

  return (
    <div>
      <div className="detail-header">
        <span className="status-pill">{tournament.estado || 'Sin estado'}</span>
        {tournament.naf_bool && (
          <span className="naf-pill">
            <ShieldCheck size={14} />
            NAF
          </span>
        )}
      </div>

      <h2>{tournament.nombre}</h2>
      <p className="detail-description">{tournament.descripcion || 'Sin descripción.'}</p>

      <dl className="detail-list">
        <div>
          <dt>Fecha</dt>
          <dd>{formatRange(tournament.fecha_inicio, tournament.fecha_fin)}</dd>
        </div>
        <div>
          <dt>Fecha límite de inscripción</dt>
          <dd>
            {tournament.fecha_limite_inscripcion
              ? formatDate(tournament.fecha_limite_inscripcion)
              : 'No indicada'}
            {deadline && <span className={`deadline inline ${deadline.tone}`}>{deadline.label}</span>}
          </dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>
            {tournament.lugar || 'Dirección pendiente'}
            {tournament.ciudad || tournament.provincia
              ? ` · ${[tournament.ciudad, tournament.provincia].filter(Boolean).join(', ')}`
              : ''}
          </dd>
        </div>
        <div>
          <dt>Comunidad</dt>
          <dd>{tournament.comunidad || 'No indicada'}</dd>
        </div>
        <div>
          <dt>Formato</dt>
          <dd>{tournament.formato || 'No indicado'}</dd>
        </div>
        <div>
          <dt>Plazas</dt>
          <dd>{tournament.plazas_totales || '?'}</dd>
        </div>
        <div>
          <dt>Organizador</dt>
          <dd>{tournament.organizador || 'No indicado'}</dd>
        </div>
      </dl>

      <div className="detail-actions">
        {tournament.enlace_foro && (
          <a href={tournament.enlace_foro} target="_blank" rel="noreferrer">
            Ver foro
            <ExternalLink size={16} />
          </a>
        )}
      </div>
    </div>
  )
}

export default App