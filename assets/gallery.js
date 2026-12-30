(() => {
  const main = document.querySelector('main');
  const prints = document.querySelector('#prints');
  const film = document.querySelector('#film');
  const strip = document.querySelector('#strip');
  const viewer = document.querySelector('#photo-viewer');
  const layouts = document.querySelectorAll('[data-view]');
  const movie = viewer.querySelector('video');
  const live = viewer.querySelector('#play-live');
  const story = document.querySelector('#story');
  // Country-level locations for photos without GPS tags.
  const costaRica = { name: 'Costa Rica', point: [9.75, -84], pin: 'central-america' };
  const philippines = { name: 'The Philippines', point: [12.5, 122], pin: 'east' };
  const nairobi = { name: 'Nairobi, Kenya', point: [-1.29, 36.82], pin: 'middle' };
  // Regional anchor only. The three stills have no GPS tags.
  const africa = { name: 'Africa', point: [7, 15], pin: 'south' };
  const westernUS = {
    name: 'Western US', pin: 'west', point: [42, -118], center: [42, -120.6],
    span: 26, latitudeSpan: 17, cover: 'assets/gallery/california/pines.jpg'
  };
  const seattle = { name: 'Seattle, WA', point: [47.61, -122.33], pin: 'seattle', region: westernUS };
  const seattlePhotos = [
    ['lake', 'Down to the lake', 'Wooden steps lead to blue water framed by golden leaves and hills.'],
    ['dock', 'End of the dock', 'A wooden dock stretches into a still lake below forested hills.'],
    ['shore', 'Through the trees', 'Silhouettes of fallen branches frame a lake and a bright patch of sky.'],
    ['river', 'Along the river', 'A shallow river winds past a rocky bank beneath the mountains.'],
    ['falls', 'Over the edge', 'A waterfall rushes past a fallen log and mossy rock walls.'],
    ['reflections', 'Every shade of green', 'Branches reflected in a green pool under a mossy tree.'],
    ['woods', 'Into the woods', 'A narrow trail winds downhill between tall, straight tree trunks.'],
    ['deer', 'Look who we spotted!', 'A deer reaches into low branches in a patch of sunlight.'],
    ['cascade', 'A little waterfall', 'Water splits around a dark boulder between ferns and moss.'],
    ['canopy', 'Looking up', 'Sunlight filters through evergreen branches high above the forest floor.'],
    ['boardwalk', 'Behind the camera', 'A photographer on a wooden boardwalk facing a sunlit evergreen.', 'assets/gallery/seattle/boardwalk.mp4'],
    ['sunlight', 'Last light in the trees', 'Golden light catches hanging moss and evergreen branches.']
  ].map(([file, caption, alt, motion]) => ({
    src: 'assets/gallery/seattle/' + file + '.jpg', trip: seattle, caption, alt, motion
  }));
  // Nearby stops share a cover on the world map. Each has a separate viewer.
  const europe = { name: 'Europe', pin: 'europe', point: [51, 3], center: [55, 1.5], span: 58, cover: 'assets/gallery/london/bridge.jpg' };
  const middleEast = { name: 'Middle East', pin: 'middle-east', point: [30, 35], center: [30, 32], span: 23, cover: 'assets/gallery/egypt/giza.jpg' };
  function album(folder, name, point, pin, region, entries) {
    const trip = { name, point, pin, region };
    return entries.map(([file, caption, alt, location]) => ({
      src: 'assets/gallery/' + folder + '/' + file + '.jpg', trip, caption, alt, location
    }));
  }
  const featured = [
    ...seattlePhotos,
    // Confirmed stops for the California trip. The originals had no GPS tags.
    ...album('california', 'San Francisco', [37.775, -122.42], 'lower-left', westernUS, [
      ['pastels', 'A whole block of pastels', 'Pink, blue and cream bay windows above a sunny street corner.'],
      ['waterfront', 'Fog rolling in', 'A bank of fog drifts over the hills across the bay from a white pier building.'],
      ['taylor', 'Around the corner', 'A Taylor Street sign beside the curved windows of a green corner building.'],
      ['downtown', 'Down the hill we go', 'A sloping street leads toward a brown brick building framed by downtown towers.'],
      ['skyline', 'Old meets new', 'The rounded glass Salesforce Tower rises behind a white Art Deco skyscraper.']
    ]),
    ...album('california', 'Point Lobos', [36.52, -121.94], 'lower-right', westernUS, [
      ['cove', 'A tiny slice of beach', 'A sandy pocket of shoreline tucked between gray cliffs and turquoise water.'],
      ['kelp', 'Kelp in the current', 'Long strands of kelp drift through deep blue water around a sunlit rock.'],
      ['headlands', 'A blanket of fog', 'Low clouds settle on the forested headlands above the Pacific.'],
      ['arch', 'A window in the rocks', 'A small arch opens onto green water beneath the trees at the edge of the cove.'],
      ['pines', 'Peeking through the pines', 'Pine branches frame the emerald water below the cliff.']
    ]),
    ...album('wyoming', 'Grand Teton', [43.76, -110.68], 'tetons', westernUS, [
      ['tetons', 'A skyline with no buildings', 'A panorama of the jagged Teton Range above a grassy valley and a band of evergreens.', 'Grand Teton National Park, Wyoming']
    ]),
    ...album('bahamas', 'Bahamas', [25.06, -77.34], 'bahamas', null, [
      ['market', 'Meet me at the Straw Market', 'Pedestrians cross toward the colorful entrance of the Nassau Straw Market.'],
      ['aquarium', 'A window underwater', 'Fish swim in blue light beyond a rock arch in an aquarium.'],
      ['tabby', 'The marina manager', 'A gray tabby lounges on a table against a pink evening sky.'],
      ['marina', 'Last light at the marina', 'The sun dips behind waterfront buildings and a boat moored in still water.']
    ]),
    ...album('iceland', 'Iceland', [64.9, -18.6], 'northwest', europe, [
      ['falls', 'Into the mist', 'White water tumbles into a narrow gorge filled with spray.'],
      ['spring', 'Bubbling up', 'Steam drifts over a clear blue geothermal pool.'],
      ['plane', 'Grounded', 'An empty aircraft fuselage rests on black sand.'],
      ['canyon', 'Way down there', 'A river snakes between tall, moss-covered canyon walls.'],
      ['stream', 'Rock hopping', 'A rocky stream runs through green trees below a mountain.'],
      ['lagoon', 'Glacier blue', 'A turquoise lake sits below a rocky slope and a glacier.'],
      ['glacier', 'Where the ice ends', 'Mist rises over the edge of a glacier between dark rocks.'],
      ['steam', 'Steam everywhere', 'Steam blows across a field of rust-colored mineral deposits.'],
      ['cave', 'Under the rocks', 'Light slips between boulders into a pool in a cave.'],
      ['river', 'That shade of blue', 'A wide waterfall spills into a bright blue river.'],
      ['coast', 'Pools by the sea', 'Still water reflects jagged rocks beside the ocean.']
    ]),
    ...album('london', 'London', [51.51, -0.13], 'lower-left', europe, [
      ['tower', 'The Tower of London', 'Stone towers and battlements beyond a moat.'],
      ['bridge', 'Blue hour on the Thames', 'Tower Bridge lit up against deep blue clouds.'],
      ['eye', 'London Eye', 'The London Eye rises against a sky of bright, broken clouds.'],
      ['swans', 'A little too close', 'Two white swans stand close to the camera beside flowers.'],
      ['geese', 'Following the leader', 'A goose and goslings paddle toward the edge of a pond.'],
      ['palace', 'Across the lawn', 'A red brick palace beyond a wide green lawn.']
    ]),
    ...album('paris', 'Paris', [48.86, 2.35], 'lower-right', europe, [
      ['louvre', 'A splash at the Louvre', 'A fountain bubbles beside the glass pyramid in the Louvre courtyard.'],
      ['arches', 'One arch after another', 'A long row of stone arches recedes into the distance.'],
      ['iron', 'Looking down', 'A view of the gardens through the ironwork of the Eiffel Tower.'],
      ['eiffel', 'Paris after dark', 'The Eiffel Tower glows gold against a black sky.']
    ]),
    ...album('egypt', 'Egypt', [26.8, 30.8], 'lower-left', middleEast, [
      ['giza', 'The Sphinx and the pyramids', 'The Great Sphinx sits in front of the pyramids at Giza.'],
      ['camel', 'Someone stole the show', 'A camel in a colorful bridle stands in front of the pyramids.'],
      ['sphinx', 'In profile', 'The Sphinx seen from the side against a clear sky.'],
      ['nile', 'A bend in the Nile', 'The Nile winds past high-rise buildings in Cairo.'],
      ['tomb', 'Below ground', 'A dark figure lies behind a glass cover inside a tomb.'],
      ['walls', 'Painted walls', 'Figures painted on golden walls surround a stone sarcophagus.'],
      ['sign', 'Tomb No. 62', 'A sign marks the entrance to Tutankhamun’s tomb.'],
      ['temple', 'Under the cliffs', 'The terraces of a temple stretch below a towering cliff face.'],
      ['carvings', 'Carved in stone', 'Stone carvings above a doorway framed by massive columns.'],
      ['statues', 'Two giants', 'Two monumental seated statues stand in front of distant hills.']
    ]),
    ...album('jordan', 'Jordan', [30.6, 36.1], 'lower-right', middleEast, [
      ['petra', 'The Treasury at Petra', 'Carved columns and a pediment fill the face of a sandstone cliff.'],
      ['sandstone', 'Framed in sandstone', 'A tall canyon wall frames a view of the Treasury.'],
      ['rest', 'A shady spot', 'A visitor poses beside a resting camel in a rocky valley.'],
      ['selfie', 'A very tall photobomber', 'A camel looks over a visitor’s shoulder under a blue sky.'],
      ['close', 'A little closer', 'A camel’s muzzle fills the frame with cliffs in the background.'],
      ['camels', 'On the move', 'A rider leads camels past sandstone hills.'],
      ['mud', 'Dead Sea mud mask', 'A person wears a dark mud mask on a beach with white umbrellas.'],
      ['sea', 'The Dead Sea from above', 'Still blue water and a rocky shoreline beyond a terrace and pool.']
    ]),
    ...album('galilee', 'Galilee', [32.68, 35.36], 'upper-right', middleEast, [
      ['hills', 'Evening in the hills', 'Low sunlight catches a hillside above the rooftops.'],
      ['annunciation', 'Basilica of the Annunciation', 'Carved figures and Latin inscriptions on the façade of the Basilica of the Annunciation in Nazareth.', 'Nazareth'],
      ['chocolate', 'Chocolate on tap', 'A fountain of melted chocolate in a shop window.', 'Nazareth'],
      ['rooftops', 'Across the rooftops', 'Buildings follow the curve of the hillside under a blue sky.'],
      ['mosaic', 'The golden mosaic', 'A golden mosaic above the lower chapel in the Basilica of the Transfiguration.', 'Mount Tabor'],
      ['valley', 'The view from Mount Tabor', 'Clouds cast shadows on a patchwork of fields below the mountain.']
    ]),
    {
      src: 'assets/gallery/costa-rica/sunset.jpg',
      trip: costaRica,
      caption: 'Sunset in town',
      alt: 'An orange sunset lights the sky behind a volcanic peak and a busy street.'
    },
    {
      src: 'assets/gallery/costa-rica/forest.jpg',
      trip: costaRica,
      caption: 'Above the treetops',
      alt: 'Cables stretch across a lush green valley toward misty hills.'
    },
    {
      src: 'assets/gallery/costa-rica/road.jpg',
      trip: costaRica,
      caption: 'A volcano out the window',
      alt: 'A volcano rises above a band of clouds beside the road, seen from a car.'
    },
    {
      src: 'assets/gallery/africa/valley.jpg',
      trip: africa,
      caption: 'The view from up here',
      alt: 'Blue water winds between steep ridges far below a rocky lookout.'
    },
    {
      src: 'assets/gallery/africa/giraffe.jpg',
      trip: africa,
      caption: 'Found the good leaves',
      alt: 'A giraffe reaches into the branches of a tree beside a grassy clearing.'
    },
    {
      src: 'assets/gallery/africa/elephants.jpg',
      trip: africa,
      caption: 'The little ones in tow',
      alt: 'Elephant calves walk among the adults in a herd crossing tall, dry grass.'
    },
    {
      src: 'assets/gallery/philippines-coast.jpg',
      trip: philippines,
      category: 'Little adventures',
      caption: 'Clouds over the bay',
      alt: 'A rocky shore across from forested mountains under low clouds in the Philippines.',
      ratio: 2048 / 1365
    },
    {
      src: 'assets/gallery/philippines-beach.jpg',
      trip: philippines,
      category: 'Little adventures',
      caption: 'Beach day',
      alt: 'Sipping a pineapple-garnished drink on a palm-lined beach in the Philippines.',
      ratio: 2048 / 1365
    },
    {
      src: 'assets/gallery/nairobi.jpg',
      video: 'assets/gallery/nairobi.mp4',
      trip: nairobi,
      category: 'Little adventures',
      caption: 'Lunchtime in Nairobi, Kenya',
      alt: 'Two cheetahs feeding together in the shade of a tree.',
      story: 'In Nairobi, we watched two wild cheetahs share their prey in the shade.',
      ratio: 1080 / 1226
    },
    {
      src: 'assets/gallery/bonsai.jpg',
      category: 'Everyday',
      caption: 'The best matcha in LA!',
      alt: 'Two iced matchas on a sunny café table with a tablet and laptops.',
      ratio: .8
    },
    {
      src: 'assets/gallery/gizmo-snowy.jpg',
      category: 'Dogs',
      caption: 'Doggies sunbathing',
      alt: 'A little white dog and a tan dog soaking up the sun side by side on the patio.',
      ratio: 1,
      position: '50% 87%'
    },
    {
      src: 'assets/gallery/pinboard/hibiscus.jpg',
      category: 'Everyday',
      caption: 'A pop of pink',
      alt: 'Sunlight catches the pink center of a white hibiscus.',
      ratio: .8
    },
    {
      src: 'assets/gallery/pinboard/blanket.jpg',
      category: 'Dogs',
      caption: 'Five more minutes…',
      alt: 'A tiny tan dog tucked up to its chin in a blanket on a patterned pillow.',
      ratio: 1,
      position: '50% 40%'
    },
    {
      src: 'assets/gallery/pinboard/camera.jpg',
      category: 'Everyday',
      caption: 'Camera in tow',
      alt: 'A photographer with a camera strap pauses by green water beneath the trees.',
      ratio: 0.82
    },
    {
      src: 'assets/gallery/pinboard/bear.jpg',
      category: 'Everyday',
      caption: 'A sunbeam for teddy',
      alt: 'A blue stuffed bear lies in a sliver of sunlight on the bed.',
      ratio: 0.83
    },
    {
      src: 'assets/gallery/pinboard/hoodie.jpg',
      motion: 'assets/gallery/pinboard/hoodie.mp4',
      category: 'Dogs',
      caption: 'Hoodie hitchhiker',
      alt: 'A tiny tan dog peeks out from the back of a gray hoodie.',
      ratio: 0.85
    },
    {
      src: 'assets/gallery/pinboard/baking.jpg',
      motion: 'assets/gallery/pinboard/baking.mp4',
      category: 'Friends',
      caption: 'Two cooks, one mess',
      alt: 'Two friends pause behind a kitchen counter covered in baking ingredients.',
      ratio: 4 / 3
    },
    {
      src: 'assets/gallery/pinboard/sunset.jpg',
      category: 'Everyday',
      caption: 'Goodnight, sunshine!',
      alt: 'The setting sun makes an orange path across the waves and wet sand.',
      ratio: .8
    },
    {
      src: 'assets/gallery/pinboard/ride.jpg',
      motion: 'assets/gallery/pinboard/ride.mp4',
      category: 'Dogs',
      caption: 'My ride’s here!',
      alt: 'A tiny tan dog sits at the end of a driveway framed by purple flowers.',
      ratio: .75
    },
    {
      src: 'assets/gallery/pinboard/cafe-cat.jpg',
      category: 'Everyday',
      caption: 'My café plus-one',
      alt: 'A tabby and white cat perched on a shoulder at a café.',
      ratio: 0.8
    },
    {
      src: 'assets/gallery/pinboard/glow.jpg',
      category: 'Everyday',
      caption: 'Found the good lighting',
      alt: 'Warm light falls across a potted plant and a figure by a tall window.',
      ratio: 0.73
    },
    {
      src: 'assets/gallery/pinboard/movie.jpg',
      category: 'Dogs',
      caption: 'My little movie date',
      alt: 'A tan pup sits on a blanket in the glow of a movie playing on TV.',
      ratio: .85
    },
    {
      src: 'assets/gallery/pinboard/reflection.jpg',
      category: 'Everyday',
      caption: 'Seeing double',
      alt: 'A person looks across a still lake reflecting trees and a blue sky.',
      ratio: 0.76
    },
    {
      src: 'assets/gallery/pinboard/castle.jpg',
      motion: 'assets/gallery/pinboard/castle.mp4',
      category: 'Friends',
      caption: 'Castle crew',
      alt: 'Four friends in front of a castle with blue spires.',
      ratio: 0.79
    },
    {
      src: 'assets/gallery/pinboard/overalls.jpg',
      category: 'Dogs',
      caption: 'All dressed up for a nap',
      alt: 'A white dog wearing striped sleeves and corduroy overalls rests against a plush toy.',
      ratio: 0.9
    },
    {
      src: 'assets/gallery/pinboard/table.jpg',
      category: 'Family',
      caption: 'Table for six, please!',
      alt: 'Six people gathered around a restaurant table for a group selfie.',
      ratio: 16 / 9,
      wide: true
    },
    {
      src: 'assets/gallery/pinboard/snooze.jpg',
      category: 'Dogs',
      caption: 'Boop to snooze',
      alt: 'A sleepy white pup rests on a fuzzy blanket, nose close to the camera.',
      ratio: 1
    },
    {
      src: 'assets/gallery/pinboard/lake.jpg',
      motion: 'assets/gallery/pinboard/lake.mp4',
      category: 'Everyday',
      caption: 'Saving you a spot',
      alt: 'A visitor sits beside a blue mountain lake framed by evergreen branches.',
      ratio: 4 / 3
    },
    {
      src: 'assets/gallery/pinboard/stripes.jpg',
      motion: 'assets/gallery/pinboard/stripes.mp4',
      category: 'Dogs',
      caption: 'My weighted blanket',
      alt: 'A tan dog in a striped shirt rests on a person lying on the floor.',
      ratio: 0.8
    },
    {
      src: 'assets/gallery/pinboard/sprinkles.jpg',
      motion: 'assets/gallery/pinboard/sprinkles.mp4',
      category: 'Everyday',
      caption: 'Extra sprinkles, please',
      alt: 'A cupcake with rainbow sprinkles on a gingham tablecloth.',
      ratio: 1
    },
    {
      src: 'assets/gallery/pinboard/twilight.jpg',
      category: 'Everyday',
      caption: 'One more minute before dark',
      alt: 'A tall palm is silhouetted against a blue twilight sky over the ocean.',
      ratio: .75
    },
    {
      src: 'assets/gallery/pinboard/bottle.jpg',
      category: 'Dogs',
      caption: 'One water bottle tall',
      alt: 'A little tan dog sits beside a green water bottle almost as tall as its head.',
      ratio: .82
    },
    {
      src: 'assets/gallery/pinboard/pancakes.jpg',
      category: 'Everyday',
      caption: 'Pancakes, powdered sugar & matcha',
      alt: 'A green mug of matcha sits beside powdered sugar pancakes on a wooden table.',
      ratio: .75
    },
    {
      src: 'assets/gallery/pinboard/palms.jpg',
      category: 'Friends',
      caption: 'Three under the trees',
      alt: 'Three friends lean in for a selfie under tall palm trees.',
      ratio: 0.79
    },
    {
      src: 'assets/gallery/pinboard/kitten.jpg',
      category: 'Everyday',
      caption: 'A handful of trouble',
      alt: 'A person cradles a tiny black and white kitten at night.',
      ratio: 0.73
    },
    {
      src: 'assets/gallery/pinboard/bonnets.jpg',
      category: 'Dogs',
      caption: 'Will pose for snacks',
      alt: 'Two little dogs in patterned outfits and bonnets wait for a treat in the kitchen.',
      ratio: 0.85,
      position: '50% 90%'
    },
    {
      src: 'assets/gallery/pinboard/city.jpg',
      category: 'Everyday',
      caption: 'When the lights come on',
      alt: 'A downtown street at dusk with lit windows and a red crossing signal.',
      ratio: 0.75
    },
    {
      src: 'assets/gallery/pinboard/solar.jpg',
      category: 'Dogs',
      caption: 'Solar powered',
      alt: 'A little tan dog closes its eyes and stretches out in the sun.',
      ratio: .85
    },
    {
      src: 'assets/gallery/pinboard/beach.jpg',
      motion: 'assets/gallery/pinboard/beach.mp4',
      category: 'Friends',
      caption: 'Best photobomb ever',
      alt: 'A beach selfie with a friend in the background and waves at sunset.',
      ratio: 0.74
    },
    {
      src: 'assets/gallery/pinboard/snuggles.jpg',
      category: 'Dogs',
      caption: 'Did someone say treats?',
      alt: 'A curly white dog looks up from a cuddle beside a sleeping tan dog.',
      ratio: 1,
      position: '50% 43%'
    },
    {
      src: 'assets/gallery/pinboard/concert.jpg',
      motion: 'assets/gallery/pinboard/concert.mp4',
      category: 'Everyday',
      caption: 'One more song!',
      alt: 'A musician playing a red guitar under pink stage lights.',
      ratio: 0.78
    },
    {
      src: 'assets/gallery/pinboard/spa.jpg',
      category: 'Dogs',
      caption: 'Just a trim, please!',
      alt: 'A little tan dog sits on a lap with a pink comb on its head.',
      ratio: .72,
      position: '50% 65%'
    }
  ];
  const pinboard = featured.filter(photo => !photo.trip);
  let photos = pinboard;
  let current = 0;
  let selectedTrip = null;
  let tripIndex = 0;
  const pinboardPanel = document.querySelector('#pinboard-panel');
  const photoCount = document.querySelector('#gallery-count');
  const travelPanel = document.querySelector('#travel-panel');
  const tabs = [...document.querySelectorAll('.gallery-tabs button')];

  const trips = new Map();
  for (const photo of featured) {
    if (!photo.trip) continue;
    if (!trips.has(photo.trip)) trips.set(photo.trip, []);
    trips.get(photo.trip).push(photo);
  }

  function picture(photo) {
    const image = new Image();
    image.alt = photo.alt;
    image.src = photo.src;
    if (photo.position) image.style.objectPosition = photo.position;
    return image;
  }

  function stopMovie() {
    if (!movie.hasAttribute('src')) return;
    movie.pause();
    movie.removeAttribute('src');
    movie.load();
    movie.hidden = true;
  }
  live.onclick = () => {
    const photo = selectedTrip ? selectedTrip[tripIndex] : photos[current];
    movie.controls = false;
    movie.muted = true;
    movie.poster = photo.src;
    movie.src = photo.motion;
    movie.setAttribute('aria-label', photo.alt);
    viewer.querySelector('.stage img').hidden = true;
    movie.hidden = false;
    movie.play().catch(() => {
      if (movie.getAttribute('src') === photo.motion) showFrame(viewer);
    });
  };
  movie.addEventListener('ended', () => {
    if (!live.hidden && viewer.open) showFrame(viewer);
  });
  viewer.addEventListener('close', () => {
    stopMovie();
    selectedTrip = null;
  });

  function showFrame(frame) {
    const inTrip = frame === viewer && selectedTrip;
    const items = inTrip || photos;
    const index = inTrip ? tripIndex : current;
    const photo = items[index];
    const img = frame.querySelector('.stage img');
    img.src = photo.src;
    img.alt = photo.alt;
    const count = document.createElement('small');
    count.textContent = items.length > 1 ? (index + 1) + ' / ' + items.length : '';
    if (frame === viewer) {
      stopMovie();
      live.hidden = !photo.motion;
      img.hidden = Boolean(photo.video);
      story.hidden = !photo.story;
      story.textContent = photo.story || '';
      if (photo.video) {
        movie.controls = true;
        movie.muted = false;
        movie.hidden = false;
        movie.setAttribute('aria-label', photo.alt);
        movie.poster = photo.src;
        movie.src = photo.video;
        // Leave the native controls available if automatic playback is blocked.
        movie.play().catch(() => {});
      }
    }
    const place = inTrip && (photo.location || (items.length > 1 && photo.trip.name));
    const label = place ? place + ' · ' + photo.caption : photo.caption;
    frame.querySelector('.caption').replaceChildren(label, count);
    frame.querySelectorAll('[data-step]').forEach(button => button.disabled = items.length === 1);
    if (frame === film) {
      const enlarge = document.querySelector('#enlarge');
      enlarge.classList.toggle('clip', Boolean(photo.video));
      enlarge.setAttribute('aria-label', photo.video ? 'Play ' + photo.caption : 'Open full photo');
      const selected = strip.children[current];
      strip.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
      selected.setAttribute('aria-pressed', 'true');
      strip.scrollLeft = selected.offsetLeft - strip.offsetLeft + (selected.offsetWidth - strip.clientWidth) / 2;
    }
  }

  function openPhoto(index) {
    current = index;
    showFrame(viewer);
    viewer.showModal();
  }
  document.querySelector('#enlarge').onclick = () => openPhoto(current);
  document.querySelector('#close').onclick = () => viewer.close();
  viewer.onclick = event => {
    if (event.target === viewer || event.target.matches('.stage')) viewer.close();
  };
  function step(direction) {
    if (selectedTrip) {
      tripIndex = (tripIndex + direction + selectedTrip.length) % selectedTrip.length;
      showFrame(viewer);
      return;
    }
    current = (current + direction + photos.length) % photos.length;
    if (viewer.open) showFrame(viewer);
    if (!film.hidden) showFrame(film);
  }
  document.querySelectorAll('[data-step]').forEach(button => {
    button.onclick = () => step(Number(button.dataset.step));
  });
  document.addEventListener('keydown', event => {
    if ((!viewer.open && (film.hidden || pinboardPanel.hidden || tabs.includes(event.target))) || event.target === movie ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
    if (strip.contains(event.target)) strip.children[current].focus({ preventScroll: true });
  });

  const measure = new ResizeObserver(entries => {
    if (main.dataset.layout !== 'pinboard') return;
    for (const { target, borderBoxSize } of entries) {
      const style = getComputedStyle(target);
      const height = borderBoxSize[0].blockSize + parseFloat(style.marginTop) + parseFloat(style.getPropertyValue('--gap'));
      target.style.gridRowEnd = 'span ' + Math.ceil(height / 4);
    }
  });

  function render(start = 0) {
    photoCount.textContent = photos.length + (photos.length === 1 ? ' photo' : ' photos');
    if (!start) {
      measure.disconnect();
      prints.replaceChildren();
      strip.replaceChildren();
    }
    const useFilm = main.dataset.layout === 'filmstrip';
    film.hidden = !useFilm;
    prints.hidden = useFilm;
    prints.classList.toggle('pair', photos.length === 2);
    prints.classList.toggle('trio', photos.length === 3);
    photos.forEach((photo, index) => {
      if (index < start) return;
      const button = document.createElement('button');
      const img = picture(photo);
      button.append(img);
      if (useFilm) {
        button.setAttribute('aria-label', 'Show ' + photo.caption);
        button.setAttribute('aria-pressed', 'false');
        button.onclick = () => {
          current = index;
          showFrame(film);
        };
        strip.append(button);
      } else {
        button.className = 'print';
        if (photo.wide) button.classList.add('wide');
        if (index > 7) img.loading = 'lazy';
        if (photo.video) {
          button.classList.add('clip');
          button.append(document.createElement('i'));
        }
        if (main.dataset.layout === 'pinboard') {
          button.classList.add([0, 2, 5, 7].includes(index % 8) ? 'tape' : 'pin');
          button.style.setProperty('--ratio', photo.ratio);
          measure.observe(button);
        }
        const caption = document.createElement('span');
        caption.textContent = photo.caption;
        button.append(caption);
        button.setAttribute('aria-label', (photo.video ? 'Play ' : 'Open ') + photo.caption);
        button.onclick = () => openPhoto(index);
        prints.append(button);
      }
    });
    if (useFilm) showFrame(film);
  }

  function setLayout(name) {
    main.dataset.layout = name;
    layouts.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === name)));
    render();
  }
  layouts.forEach(button => {
    button.onclick = () => {
      setLayout(button.dataset.view);
      history.replaceState(null, '', '#' + button.dataset.view);
    };
  });
  const initial = [...layouts].find(button => '#' + button.dataset.view === location.hash);
  setLayout(initial?.dataset.view || 'pinboard');

  let travelMap;
  function selectTab(tab) {
    const travel = tab.id === 'travel-tab';
    pinboardPanel.hidden = travel;
    travelPanel.hidden = !travel;
    photoCount.hidden = travel;
    for (const item of tabs) {
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    if (travel) {
      travelMap ??= createTravelMap(trips, items => {
        selectedTrip = items;
        tripIndex = 0;
        showFrame(viewer);
        viewer.showModal();
      });
      travelMap.invalidateSize();
    }
    history.replaceState(null, '', '#' + (travel ? 'travel' : main.dataset.layout));
  }
  for (const tab of tabs) {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(t => t !== tab);
      next.focus();
      selectTab(next);
    };
  }
  if (location.hash === '#travel') selectTab(tabs[1]);

  // Filters work immediately, even with the studio offline. Adding an album
  // later keeps the selected filter and the currently focused button intact.
  const filters = document.querySelector('#gallery-filters');
  let selectedAlbum = 'All';
  function addFilters() {
    const available = new Set(['All', ...pinboard.map(photo => photo.category)]);
    for (const button of filters.children) available.delete(button.textContent);
    for (const name of available) {
      const button = document.createElement('button');
      button.textContent = name;
      button.setAttribute('aria-pressed', String(name === selectedAlbum));
      button.onclick = () => {
        if (name === selectedAlbum) return;
        selectedAlbum = name;
        for (const other of filters.children) other.setAttribute('aria-pressed', String(other === button));
        photos = selectedAlbum === 'All' ? pinboard : pinboard.filter(photo => photo.category === selectedAlbum);
        current = 0;
        render();
      };
      filters.append(button);
    }
    filters.hidden = false;
  }
  addFilters();

  async function loadPublishedPhotos() {
    const { connect, getPhotos } = await import('./gallery-data.js');
    const client = await connect();
    if (!client) return;
    const rows = await getPhotos(client);
    const published = rows.filter(row => row.published && row.url).map(row => ({
      src: row.url,
      alt: row.alt_text,
      caption: row.caption,
      category: row.category,
      ratio: 'auto'
    }));
    if (!published.length) return;

    const shown = photos.length;
    pinboard.push(...published);
    addFilters();
    if (selectedAlbum !== 'All') photos = pinboard.filter(photo => photo.category === selectedAlbum);
    render(shown);
  }

  if (location.protocol !== 'file:') {
    loadPublishedPhotos().catch(() => {
      document.querySelector('#gallery-status').textContent = 'Some photos couldn’t load. Refresh to try again.';
    });
  }
})();
