// INTERACTIVE MAP
export function buildMapHtml() {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta 
    name="viewport" 
    content="width=device-width, 
    initial-scale=1.0, 
    maximum-scale=1.0, 
    user-scalable=no" 
  />

  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  
  <style>
    html, body, #map { 
      height: 100%; 
      width: 100%; 
      margin: 0; 
      padding: 0; }
  </style>

</head>
<body>
  <div id="map"></div>
  
  <script>
    const map = L.map('map', { zoomControl: false }).setView([14.5995, 120.9842], 15);

    const standardLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    });

    const topoLayer = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
      attribution: '© OpenStreetMap, © OpenTopoMap'
    });

    standardLayer.addTo(map);
    
    let isTopo = false;

    const markersById = {};
    let draftMarker = null;
    let listColors = { 
      'Clover Leaf': 
      '#22a055', 
      'Date nights': 
      '#e11d48', 
      'Want to go': 
      '#1a73e8' 
    };

    const redDraftIcon = L.divIcon({
      className: '',
      html: '<svg width="36" height="46" viewBox="0 0 36 46" fill="none"><path d="M18 0C8.059 0 0 8.059 0 18C0 31.5 18 46 18 46C18 46 36 31.5 36 18C36 8.059 27.941 0 18 0Z" fill="#EA4335"/><circle cx="18" cy="17.5" r="6.5" fill="white"/></svg>',
      iconSize: [36, 46],
      iconAnchor: [18, 46],
    });

    function innerSymbolSvg(listName, color) {
      const lower = (listName || '').toLowerCase();
      if (lower.includes('date') || lower.includes('heart') || lower.includes('fav')) {
        return '<path d="M21 25.4L15.6 20.5C13.6 18.7 13.6 15.6 15.6 13.8C17.2 12.3 19.7 12.4 21 14.1C22.3 12.4 24.8 12.3 26.4 13.8C28.4 15.6 28.4 18.7 26.4 20.5L21 25.4Z" fill="' + color + '"/>';
      }
      if (lower.includes('clover')) {
        return '<circle cx="21" cy="15.8" r="3.4" fill="' + color + '"/><circle cx="21" cy="23.4" r="3.4" fill="' + color + '"/><circle cx="17.2" cy="19.6" r="3.4" fill="' + color + '"/><circle cx="24.8" cy="19.6" r="3.4" fill="' + color + '"/>';
      }
      return '<circle cx="21" cy="19.6" r="5" fill="' + color + '"/>';
    }

    function createSavedPinIcon(listName) {
      const color = listColors[listName] || '#22a055';
      return L.divIcon({
        className: '',
        html: '<svg width="42" height="52" viewBox="0 0 42 52" fill="none"><path d="M21 0C9.402 0 0 9.402 0 21C0 36.75 21 52 21 52C21 52 42 36.75 42 21C42 9.402 32.598 0 21 0Z" fill="' + color + '"/><circle cx="21" cy="19.6" r="11" fill="white"/>' + innerSymbolSvg(listName, color) + '</svg>',
        iconSize: [42, 52],
        iconAnchor: [21, 52],
      });
    }

    function sendToRN(payload) {
      const msg = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    }

    function addOrUpdatePin(pin) {
      if (markersById[pin.id]) map.removeLayer(markersById[pin.id]);
      const marker = L.marker([pin.lat, pin.lng], { icon: createSavedPinIcon(pin.list) }).addTo(map);
      marker.on('click', function(e) {
        L.DomEvent.stopPropagation(e);
        sendToRN({ type: 'SELECT_PIN', id: pin.id });
      });
      markersById[pin.id] = marker;
    }

    map.on('click', function(e) {
      if (draftMarker) map.removeLayer(draftMarker);
      draftMarker = L.marker([e.latlng.lat, e.latlng.lng], { icon: redDraftIcon }).addTo(map);
      const targetPoint = map.project(e.latlng, map.getZoom()).add([0, 140]);
      map.panTo(map.unproject(targetPoint, map.getZoom()), { animate: true });
      sendToRN({ type: 'MAP_CLICK', lat: e.latlng.lat, lng: e.latlng.lng });
    });

    function handleIncoming(raw) {
      try {
        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!data) return;
        if (data.type === 'SET_LIST_COLORS' && data.colors) {
          listColors = Object.assign({}, listColors, data.colors);
        } else if (data.type === 'SYNC_PINS' && Array.isArray(data.pins)) {
          const nextIds = new Set(data.pins.map(function(p) { return p.id; }));
          Object.keys(markersById).forEach(function(id) {
            if (!nextIds.has(id)) { map.removeLayer(markersById[id]); delete markersById[id]; }
          });
          data.pins.forEach(addOrUpdatePin);
        } else if (data.type === 'UPSERT_PIN' && data.pin) {
          if (draftMarker) { map.removeLayer(draftMarker); draftMarker = null; }
          addOrUpdatePin(data.pin);
          if (data.focus) {
            const targetPoint = map.project([data.pin.lat, data.pin.lng], map.getZoom()).add([0, 150]);
            map.panTo(map.unproject(targetPoint, map.getZoom()), { animate: true });
          }
        } else if (data.type === 'DELETE_PIN' && data.id && markersById[data.id]) {
          map.removeLayer(markersById[data.id]);
          delete markersById[data.id];
        } else if (data.type === 'CLEAR_DRAFT' && draftMarker) {
          map.removeLayer(draftMarker);
          draftMarker = null;
        } else if (data.type === 'SET_VISIBLE_IDS' && Array.isArray(data.ids)) {
          const visibleSet = new Set(data.ids);
          Object.keys(markersById).forEach(function(id) {
            const m = markersById[id];
            if (visibleSet.has(id)) { if (!map.hasLayer(m)) m.addTo(map); }
            else { if (map.hasLayer(m)) map.removeLayer(m); }
          });
        } else if (data.type === 'TOGGLE_LAYER') {
          if (!isTopo) { map.removeLayer(standardLayer); topoLayer.addTo(map); isTopo = true; }
          else { map.removeLayer(topoLayer); standardLayer.addTo(map); isTopo = false; }
        } else if (data.type === 'RECENTER') {
          map.setView([14.5995, 120.9842], 15, { animate: true });
        } else if (data.type === 'DROP_AT_CENTER') {
          const c = map.getCenter();
          if (draftMarker) map.removeLayer(draftMarker);
          draftMarker = L.marker([c.lat, c.lng], { icon: redDraftIcon }).addTo(map);
          sendToRN({ type: 'MAP_CLICK', lat: c.lat, lng: c.lng });
        }
      } catch (_) {}
    }

    document.addEventListener('message', function(e) { handleIncoming(e.data); });
    window.addEventListener('message', function(e) { handleIncoming(e.data); });
    sendToRN({ type: 'MAP_READY' });
  </script>
</body>
</html>
`;
}
