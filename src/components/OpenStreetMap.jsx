import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Minus, Plus } from 'lucide-react';

const TILE_SIZE = 256;
const MAX_LATITUDE = 85.05112878;
const DEFAULT_CENTER = { latitude: 31.5204, longitude: 74.3587 };

export function hasMapCoordinates(report) {
  const latitude = Number(report?.latitude);
  const longitude = Number(report?.longitude);
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && report?.latitude !== null
    && report?.longitude !== null
    && String(report?.latitude ?? '').trim() !== ''
    && String(report?.longitude ?? '').trim() !== ''
    && Math.abs(latitude) <= MAX_LATITUDE
    && Math.abs(longitude) <= 180;
}

function project(latitude, longitude, zoom) {
  const scale = TILE_SIZE * (2 ** zoom);
  const safeLatitude = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude));
  const sin = Math.sin((safeLatitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function unproject(x, y, zoom) {
  const scale = TILE_SIZE * (2 ** zoom);
  const longitude = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const latitude = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return { latitude, longitude };
}

function getFitView(reports, width, height) {
  const points = reports.filter(hasMapCoordinates);
  if (!points.length) return { ...DEFAULT_CENTER, zoom: 11 };
  if (points.length === 1) {
    return { latitude: Number(points[0].latitude), longitude: Number(points[0].longitude), zoom: 14 };
  }

  const projected = points.map((report) => project(Number(report.latitude), Number(report.longitude), 0));
  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);
  const spanX = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const spanY = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const availableWidth = Math.max(120, width - 104);
  const availableHeight = Math.max(120, height - 104);
  const zoom = Math.max(3, Math.min(17, Math.floor(Math.min(
    Math.log2(availableWidth / spanX),
    Math.log2(availableHeight / spanY),
  ))));
  const center = unproject((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 0);
  return { ...center, zoom };
}

function getTiles(view, width, height) {
  if (!width || !height) return [];
  const worldSize = TILE_SIZE * (2 ** view.zoom);
  const center = project(view.latitude, view.longitude, view.zoom);
  const leftEdge = center.x - width / 2;
  const topEdge = center.y - height / 2;
  const minX = Math.floor(leftEdge / TILE_SIZE);
  const maxX = Math.floor((leftEdge + width) / TILE_SIZE);
  const minY = Math.floor(topEdge / TILE_SIZE);
  const maxY = Math.floor((topEdge + height) / TILE_SIZE);
  const tileCount = 2 ** view.zoom;
  const tiles = [];

  for (let rawY = minY; rawY <= maxY; rawY += 1) {
    if (rawY < 0 || rawY >= tileCount) continue;
    for (let rawX = minX; rawX <= maxX; rawX += 1) {
      const x = ((rawX % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${view.zoom}/${rawX}/${rawY}`,
        src: `https://tile.openstreetmap.org/${view.zoom}/${x}/${rawY}.png`,
        left: rawX * TILE_SIZE - leftEdge,
        top: rawY * TILE_SIZE - topEdge,
      });
    }
  }
  return { tiles, center, worldSize };
}

export default function OpenStreetMap({ reports = [], onSelect, className = '' }) {
  const mapRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState({ ...DEFAULT_CENTER, zoom: 11 });
  const reportKey = useMemo(() => reports.map((report) => `${report.id}:${report.latitude}:${report.longitude}`).join('|'), [reports]);

  const mappedReports = useMemo(() => reports.filter(hasMapCoordinates), [reports]);

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return undefined;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (size.width && size.height) setView(getFitView(reports, size.width, size.height));
  }, [reportKey, size.width, size.height]);

  const tileLayout = useMemo(() => getTiles(view, size.width, size.height), [view, size]);
  const tiles = tileLayout.tiles || [];
  const center = tileLayout.center || project(view.latitude, view.longitude, view.zoom);
  const worldSize = tileLayout.worldSize || TILE_SIZE * (2 ** view.zoom);

  const changeZoom = (amount) => setView((current) => ({
    ...current,
    zoom: Math.max(3, Math.min(18, current.zoom + amount)),
  }));

  const onPointerDown = (event) => {
    if (event.button !== 0 || event.target.closest('button, a')) return;
    const mapCenter = project(view.latitude, view.longitude, view.zoom);
    dragRef.current = { x: event.clientX, y: event.clientY, center: mapCenter, zoom: view.zoom };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    setView({
      ...unproject(drag.center.x - (event.clientX - drag.x), drag.center.y - (event.clientY - drag.y), drag.zoom),
      zoom: drag.zoom,
    });
  };

  const onPointerUp = () => { dragRef.current = null; };

  return (
    <div
      className={`mini-map osm-map ${className}`}
      ref={mapRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={(event) => {
        event.preventDefault();
        changeZoom(event.deltaY < 0 ? 1 : -1);
      }}
      onDoubleClick={() => changeZoom(1)}
      role="region"
      aria-label={`OpenStreetMap with ${mappedReports.length} report locations`}
    >
      <div className="osm-tile-layer" aria-hidden="true">
        {tiles.map((tile) => <img key={tile.key} src={tile.src} alt="" draggable="false" style={{ left: tile.left, top: tile.top }} />)}
      </div>
      <div className="osm-marker-layer">
        {mappedReports.map((report, index) => {
          const point = project(Number(report.latitude), Number(report.longitude), view.zoom);
          let x = point.x - center.x;
          if (x > worldSize / 2) x -= worldSize;
          if (x < -worldSize / 2) x += worldSize;
          const left = x + size.width / 2;
          const top = point.y - center.y + size.height / 2;
          return (
            <button
              key={report.id}
              className={`map-pin pin-${String(report.priority || 'normal').toLowerCase()} ${['Resolved', 'Closed'].includes(report.status) ? 'map-pin-resolved' : ''}`}
              style={{ left, top, zIndex: index + 1 }}
              aria-label={`${report.id}: ${report.title}, ${report.priority} priority`}
              title={`${report.id} · ${report.title}`}
              onClick={() => onSelect?.(report.id)}
            >
              <MapPin size={20} fill="currentColor" />
            </button>
          );
        })}
      </div>
      <div className="osm-zoom" aria-label="Map zoom controls">
        <button type="button" aria-label="Zoom in" onClick={() => changeZoom(1)}><Plus size={16} /></button>
        <button type="button" aria-label="Zoom out" onClick={() => changeZoom(-1)}><Minus size={16} /></button>
      </div>
      <div className="osm-map-count">{mappedReports.length} location{mappedReports.length === 1 ? '' : 's'}</div>
      <div className="osm-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></div>
    </div>
  );
}
