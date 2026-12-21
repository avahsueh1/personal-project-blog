// Local equirectangular artwork and geographic markers use the same projection.
function createTravelMap(trips, openTrip) {
  const container = document.querySelector('#travel-map');
  const bounds = [[-90, -180], [90, 180]];
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(container, {
    crs: L.CRS.EPSG4326, maxBounds: bounds, maxBoundsViscosity: 1,
    zoomSnap: 0, zoomDelta: .4, maxZoom: 7, scrollWheelZoom: false,
    zoomControl: false, attributionControl: false, zoomAnimation: motion,
    fadeAnimation: motion, inertia: motion
  });
  const back = document.querySelector('#map-back');
  const world = new Map();
  const regions = new Map();
  for (const [place, items] of trips) {
    if (place.region) {
      if (!regions.has(place.region)) regions.set(place.region, new Map());
      regions.get(place.region).set(place, items);
      world.set(place.region, regions.get(place.region));
    } else world.set(place, items);
  }
  let region = null;
  const markers = L.layerGroup().addTo(map);
  // Resting centers of the paper prints, as fractions of the frame. The pins
  // themselves always use geographic coordinates, including after pan and zoom.
  const positions = {
    west: [[.263, .184], [.145, .165]], europe: [[.423, .16], [.61, .145]],
    'middle-east': [[.706, .216], [.86, .235]],
    bahamas: [[.405, .475], [.38, .26]],
    'central-america': [[.19, .685], [.135, .645]], south: [[.412, .803], [.375, .725]],
    middle: [[.65, .74], [.615, .675]], east: [[.895, .615], [.86, .70]],
    seattle: [[.23, .29], [.19, .21]], tetons: [[.813, .21], [.74, .285]],
    northwest: [[.41, .21], [.72, .24]], 'upper-right': [[.83, .23], [.26, .24]],
    'lower-left': [[.22, .66], [.225, .645]], 'lower-right': [[.78, .78], [.775, .72]]
  };
  function fit() {
    if (!map.getSize().x) return;
    const { x, y } = map.getSize();
    // Fit the entire 2:1 world, including on short laptop displays.
    // North-south trips can use a narrower longitude span on portrait screens.
    const scale = region
      ? 360 * Math.min(x / region.span, y / (region.latitudeSpan ?? region.span / 1.42))
      : Math.min(x, y * 2);
    const zoom = Math.log2(scale / 512);
    // Raising Leaflet's minimum before setting the center starts a second zoom
    // around the previous region and can carry the new pins out of the frame.
    if (zoom < map.getMinZoom()) map.setMinZoom(zoom);
    map.setView(region?.center || [0, 0], zoom, { animate: false, reset: true });
    map.setMinZoom(zoom);
    const portrait = x < 620 && x < 1.2 * y;
    markers.eachLayer(marker => {
      const pin = marker.getElement();
      const anchor = map.latLngToContainerPoint(marker.getLatLng());
      const slot = pin.dataset.slot;
      let [left, top] = positions[slot][portrait ? 1 : 0];
      // The wide layout has open water to the left of the western US.
      if (slot === 'west' && x > 2.12 * y) {
        left = .115;
        top = y < 300 ? .2 : .26;
      }
      if (slot === 'middle-east' && x > 2.2 * y) top = .19;
      if (portrait && !region && top > .5 && y < 445) top -= .03;
      pin.style.setProperty('--offset', (left * x - anchor.x) + 'px');
      pin.style.setProperty('--rise', (anchor.y - top * y) + 'px');
    });
    placeLabels();
  }
  function display(next) {
    region = next;
    markers.clearLayers();
    back.hidden = !region;
    container.classList.toggle('regional', Boolean(region));
    map.invalidateSize({ pan: false });
    for (const [place, items] of (regions.get(region) || world)) addPin(place, items);
    fit();
    updateControls();
  }
  function showWorld() {
    const previous = region;
    if (!previous) return fit();
    display(null);
    container.querySelector('.' + previous.pin).focus({ preventScroll: true });
  }
  back.onclick = showWorld;
  map.setView([0, 0], 0, { animate: false });
  L.imageOverlay('assets/gallery/atlas.svg', bounds, {alt: ''}).addTo(map);

  // Labels stay legible while the geography changes scale.
  const labels = [
    ['Indian Ocean', -17, 78], ['Pacific Ocean', 2, 156],
    ['Atlantic Ocean', 12, -38], ['Pacific Ocean', -10, -135],
    ['Asia', 42, 87], ['Africa', -4, 20], ['Australia', -23, 132],
    ['Europe', 52, 14], ['North America', 59, -106], ['South America', -15, -60]
  ];
  for (const [text, lat, lon] of labels) {
    const icon = L.divIcon({
      className: 'atlas-label ' + (text.includes('Ocean') ? 'sea' : 'land'),
      html: '<span>' + text + '</span>', iconSize: [180, 28]
    });
    L.marker([lat, lon], { icon, interactive: false, keyboard: false, zIndexOffset: -1000 }).addTo(map);
  }

  function addPin(place, items) {
    const group = regions.has(place);
    const print = document.createElement('span');
    print.className = 'map-print';
    const cover = new Image();
    cover.src = group ? place.cover : items[0].src;
    cover.alt = '';
    cover.draggable = false;
    const name = document.createElement('span');
    name.textContent = place.name;
    const badge = document.createElement('span');
    badge.className = 'map-count';
    badge.textContent = group ? items.size + ' stops' : items[0].video ? '▶' : items.length;
    print.append(cover, name);
    if (group || items.length > 1 || items[0].video) print.append(badge);
    const icon = L.divIcon({
      className: 'map-pin ' + place.pin + (group || items.length > 1 ? ' stack' : ''),
      html: print, iconSize: [18, 18]
    });
    const marker = L.marker(place.point, { icon, riseOnHover: true, autoPanOnFocus: false }).addTo(markers);
    const pin = marker.getElement();
    pin.dataset.slot = place.pin;
    const description = group ? 'Explore ' + [...items.keys()].map(trip => trip.name).join(', ')
      : items[0].video ? 'Play video' : items.length === 1 ? 'View photo' : 'View ' + items.length + ' photos';
    pin.setAttribute('aria-label', place.name + ', ' + description);
    function open() {
      if (!group) return openTrip(items);
      display(place);
      back.focus({ preventScroll: true });
    }
    pin.addEventListener('focus', () => {
      if (!pin.matches(':focus-visible')) return;
      const frame = container.getBoundingClientRect();
      const box = print.getBoundingClientRect();
      if (box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom) {
        fit();
      }
    });
    pin.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      open();
    });
    marker.on('click', open);
  }

  const plus = document.querySelector('#map-in');
  const minus = document.querySelector('#map-out');
  plus.onclick = () => map.zoomIn();
  minus.onclick = () => map.zoomOut();
  document.querySelector('#map-reset').onclick = showWorld;
  function updateControls() {
    plus.disabled = map.getZoom() >= map.getMaxZoom();
    minus.disabled = map.getZoom() <= map.getMinZoom();
    container.classList.toggle('zoomed-out', map.getZoom() < .55);
  }
  // Hide labels that would be cut off or run behind one of the photos.
  function placeLabels() {
    const frame = container.getBoundingClientRect();
    const obstacles = [...container.parentElement.querySelectorAll('.map-pin, .map-print, .map-actions, .compass, .map-credit, #map-back')]
      .map(element => element.getBoundingClientRect());
    for (const label of container.querySelectorAll('.atlas-label span')) {
      const box = label.getBoundingClientRect();
      const clipped = box.left < frame.left + 8 || box.right > frame.right - 8 ||
        box.top < frame.top + 8 || box.bottom > frame.bottom - 8;
      const covered = obstacles.some(r => r.left < box.right + 6 && r.right > box.left - 6 &&
        r.top < box.bottom + 6 && r.bottom > box.top - 6);
      label.style.opacity = clipped || covered ? 0 : 1;
    }
  }
  map.on('zoomend', updateControls);
  map.on('moveend', placeLabels);
  map.on('resize', fit);
  display(null);
  return map;
}
