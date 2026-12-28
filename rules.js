// Clothing rules. All temperatures are °F and wind is mph; the page converts for display.
// A "point" is the weather at one stage of the ride: {t, wind, rain, sky}
// rain: dry | chance | light | heavy | snow    sky: sun | cloud | dark
const isWet = p => p.rain === 'light' || p.rain === 'heavy' || p.rain === 'snow';

// The temperature to dress for: air temperature adjusted for wind, rain, sun, effort and the rider.
function dressTemp(p, ride) {
  const cool = Math.max(0, Math.min(1, (90 - p.t) / 30)); // wind and rain matter less as it gets hot
  const parts = {
    wind: -Math.min(10, Math.max(0, p.wind - 8) * 0.35) * cool,
    rain: -({ light: 4, heavy: 7, snow: 4 }[p.rain] || 0) * cool,
    sun: p.sky === 'sun' ? 4 : 0,
    effort: { easy: -4, steady: 0, hard: 5 }[ride.effort],
    you: { cold: -5, normal: 0, hot: 5 }[ride.runs]
  };
  return { d: Object.values(parts).reduce((a, b) => a + b, p.t), parts };
}

// Optional kit a rider may not own, with what to use in its place.
const KIT = {
  thermalBase: ['Thermal base layer', 'Any snug wool or polyester long-sleeve top. Avoid cotton, which stays wet.'],
  thermalJersey: ['Thermal long-sleeve jersey', 'A thin fleece or running top over your base layer.'],
  longJersey: ['Long-sleeve jersey', 'A short-sleeve jersey with arm warmers, or a long-sleeve running top.'],
  armWarmers: ['Arm warmers', 'A thin long-sleeve base layer under your jersey. You just can’t take it off as easily.'],
  gilet: ['Wind vest', 'Any light wind jacket that folds into a pocket.'],
  windJacket: ['Windproof winter jacket', 'A light wind shell over one extra warm layer.'],
  rainJacket: ['Waterproof jacket', 'The closest-fitting rain shell you have. A loose one flaps and slows you down.'],
  tights: ['Bib tights', 'Bib shorts with running tights over the top.'],
  legWarmers: ['Leg or knee warmers', 'Three-quarter or full-length tights over or in place of shorts.'],
  winterGloves: ['Insulated gloves', 'Thin liner gloves under the largest windproof gloves you have.'],
  fullGloves: ['Light full-finger gloves', 'Thin running gloves.'],
  overshoes: ['Shoe covers', 'Thick wool socks. In rain, a plastic bag between sock and shoe works for a short ride.'],
  neck: ['Neck warmer', 'A thin scarf tucked fully inside your jacket so it can’t come loose.'],
  headband: ['Under-helmet cap or headband', 'A thin beanie, if your helmet still fits snugly and level.']
};

function recommend(ride, points, fmt) {
  const T = v => fmt.temp(v);
  const P = points.map(p => ({ ...p, ...dressTemp(p, ride) }));
  const lo = Math.min(...P.map(p => p.d)), hi = Math.max(...P.map(p => p.d));
  // Fixed layers suit the warm part of the ride; removable ones bridge up to 15° below it.
  const core = Math.min(hi, lo + 15);
  const wet = P.some(isWet), heavy = P.some(p => p.rain === 'heavy'), chance = P.some(p => p.rain === 'chance');
  const wind = Math.max(...P.map(p => p.wind)), air = P.map(p => p.t);
  const minAir = Math.min(...air), maxAir = Math.max(...air);
  const out = [], always = () => true;
  const add = (id, slot, name, why, on = always, own) => out.push({ id, slot, name, why, own, on: P.map(on), removable: on !== always });

  add('helmet', 'Head', 'Helmet', 'Every ride, whatever the weather.');
  if (lo < 32) add('skullcap', 'Head', 'Thermal cap that covers your ears', `It feels like ${T(lo)} at its coldest, and ears suffer first.`, always, 'headband');
  else if (lo < 48) add('headband', 'Head', 'Thin cap or headband under the helmet', 'Keeps the wind off your ears without overheating you.', p => p.d < 50, 'headband');
  if (wet && lo >= 32) add('peak', 'Head', 'Cycling cap with a peak', 'The peak keeps rain and spray out of your eyes.', p => isWet(p));
  if (lo < 50) add('neck', 'Head', lo < 40 ? 'Thermal neck warmer' : 'Thin neck warmer', 'Closes the gap at your collar. Pull it down when you warm up.', p => p.d < 52, 'neck');

  if (core < 42) add('base', 'Body', 'Long-sleeve thermal base layer', 'Moves sweat off your skin, so you don’t chill when you slow down.', always, 'thermalBase');
  else if (core < 62) add('base', 'Body', 'Light base layer', 'Keeps sweat off your skin, which matters on descents.');
  if (core < 45) add('jerseyT', 'Body', 'Thermal long-sleeve jersey', `This is your main warmth at a feels-like ${T(lo)}.`, always, 'thermalJersey');
  else if (core < 57) add('jerseyL', 'Body', 'Long-sleeve jersey', 'Enough warmth once you are moving, without a heavy jacket.', always, 'longJersey');
  else add('jerseyS', 'Body', core >= 82 ? 'Lightest short-sleeve jersey' : 'Short-sleeve jersey',
    core >= 82 ? 'Thin, light-coloured fabric with a full zip lets the most heat out.' : 'Right for the warmest part of the ride.');
  if (core >= 57 && lo < 65) add('arms', 'Body', 'Arm warmers', `Cover your arms while it feels below ${T(65)}, then roll them into a pocket.`, p => p.d < 65, 'armWarmers');

  const jacketForRain = (wet && (lo < 72 || heavy)) || (chance && lo < 75);
  if (jacketForRain) add('rain', 'Body', lo < 50 ? 'Waterproof jacket' : 'Packable waterproof jacket',
    wet ? (lo < 50 ? 'Cold and wet together is what ends rides. It blocks wind as well.' : 'Put it on when the rain starts. Open the zip on climbs.')
        : 'Rain is possible but not certain, so keep it in a pocket. It also works as a wind layer.',
    p => (isWet(p) && (p.d < 72 || p.rain === 'heavy')) || p.d < 52, 'rainJacket');
  else if (lo < 45) add('winter', 'Body', lo < 33 ? 'Insulated windproof jacket' : 'Windproof jacket', 'Your own speed makes a cold wind. This stops it at your chest.', p => p.d < 55, 'windJacket');
  else if (lo < 66 || (wind >= 15 && lo < 72)) add('gilet', 'Body', 'Wind vest', wind >= 15
    ? `Wind reaches ${fmt.wind(wind)}. A vest blocks it in front and lets heat out behind.` : 'Takes the edge off the cool part and folds into a pocket.',
    p => p.d < 66 || (p.wind >= 15 && p.d < 72), 'gilet');

  if (core < 45) add('tightsT', 'Legs', 'Thermal bib tights', 'Knees have little padding against cold, so keep them covered throughout.', always, 'tights');
  else if (core < 52) add('tightsL', 'Legs', 'Unlined bib tights', 'Full cover, but not so warm that you overheat.', always, 'tights');
  else {
    add('shorts', 'Legs', core >= 82 ? 'Light bib shorts' : 'Bib shorts', core < 62 ? 'With warmers over them, you can adapt mid-ride.' : 'Your legs make plenty of heat at this temperature.');
    if (lo < 55) add('legW', 'Legs', 'Leg warmers', `Full cover until it feels above ${T(58)}.`, p => p.d < 58, 'legWarmers');
    else if (lo < 63) add('kneeW', 'Legs', 'Knee warmers', `Keep your knees warm until it feels above ${T(63)}.`, p => p.d < 63, 'legWarmers');
  }

  if (lo < 25) add('gWin', 'Hands', 'Lobster-style winter gloves', 'Paired fingers share warmth, and you can still brake and shift.', always, 'winterGloves');
  else if (lo < 40 || (wet && lo < 48)) add('gWin', 'Hands', wet ? 'Waterproof insulated gloves' : 'Insulated gloves', wet ? 'Wet hands go numb quickly, and then braking gets hard.' : 'Hands sit still in the wind, so they need more than the rest of you.', always, 'winterGloves');
  else if (lo < 58) add('gFull', 'Hands', 'Light full-finger gloves', 'Hands sit still in the wind, so they chill first.', p => p.d < 62, 'fullGloves');
  else add('gHalf', 'Hands', 'Fingerless gloves', 'For grip and padding. Optional if you prefer bare hands.');

  add('socks', 'Feet', lo < 45 && core < 57 ? 'Warm wool socks' : wet && lo < 60 ? 'Thin wool socks' : 'Light, breathable socks', lo < 45 && core < 57 ? 'Wool stays warm when damp. Don’t double up if it makes shoes tight.' : wet && lo < 60 ? 'Wool stays warm even when wet.' : 'Feet swell and sweat, so keep them cool.');
  if (wet && lo < 60) add('over', 'Feet', 'Waterproof shoe covers', 'Front-wheel spray soaks shoes within minutes.', always, 'overshoes');
  else if (lo < 50 && core < 57) add('over', 'Feet', 'Insulated shoe covers', 'Shoe vents let cold air straight in.', always, 'overshoes');
  else if (lo < 57) add('toe', 'Feet', 'Toe covers', 'A little wind cover where the vents are.', always, 'overshoes');

  // Things to bring
  const bring = [], b = (name, why) => bring.push({ name, why });
  const dark = P.some(p => p.sky === 'dark'), sun = P.some(p => p.sky === 'sun');
  if (dark) b('Front and rear lights', 'Part of this ride is in the dark. Use a front light bright enough to see by.');
  else if (wet || lo < 40) b('Daytime lights', 'Drivers see less in rain and flat winter light.');
  b(sun && !dark ? 'Dark sunglasses' : sun ? 'Glasses with swappable lenses' : 'Clear glasses', sun && !dark ? 'For glare, dust and insects.' : sun ? 'You will ride in both sun and dark.' : 'Keep wind, grit and spray out without dimming the road.');
  if (sun && (maxAir >= 55)) b('Sunscreen', 'Put it on before you leave: face, neck, ears, arms and legs.');
  const bottles = Math.max(1, Math.ceil(ride.hours * (maxAir >= 82 ? 1 : maxAir >= 60 ? 0.7 : 0.5)));
  const carry = Math.min(bottles, 2);
  b(`${carry} bottle${carry > 1 ? 's' : ''}${maxAir >= 82 ? ', one with electrolytes' : ''}`, bottles > 2 ? `You may need about ${bottles} over ${ride.hours} hours, so plan a refill.` : maxAir >= 82 ? 'You will sweat a lot. Drink before you feel thirsty.' : 'You still sweat when it’s cool, even if you don’t notice.');
  if (ride.hours >= 1.5) b('Food for the ride', `At ${ride.hours} hours you’ll want to eat along the way.`);
  if (wet) b('Mudguards and a phone bag', 'Spray from the road wets you more than the rain does.');
  if (wet && lo < 50 && ride.hours >= 2) b('Spare dry gloves', 'Swapping halfway is the quickest way to get warm hands back.');
  b('Tube, levers, pump and phone', lo < 45 ? 'Standing still to fix a flat gets cold fast.' : 'For a flat far from home.');

  // Safety notes use the real air temperature, not the adjusted one
  const warn = [];
  if (minAir <= 32 || (minAir <= 37 && (wet || dark)) || P.some(p => p.rain === 'snow')) warn.push('Ice is possible. Bridges and shaded corners freeze first, so consider riding later or indoors.');
  const gust = Math.max(wind, ...P.map(p => p.gust || 0));
  if (wind >= 30 || gust >= 35) warn.push(`${gust > wind ? 'Gusts' : 'Wind'} of ${fmt.wind(gust)} can push you sideways. Avoid deep wheels and exposed roads, or pick another day.`);
  if (maxAir >= 95) warn.push('This is dangerous heat for hard riding. Go early, shorten it, and stop if you feel dizzy or stop sweating.');
  else if (maxAir >= 88) warn.push('It gets very hot. Start early if you can, and ease off on climbs.');
  if (heavy) warn.push('Heavy rain means longer braking distances and standing water that hides potholes.');
  if (lo < 10) warn.push('At this feels-like temperature skin can freeze. An indoor ride is the safer choice.');

  // What to change along the way
  const steps = [];
  for (let i = 1; i < 3; i++) {
    const on = out.filter(x => x.on[i] && !x.on[i - 1]).map(x => x.name), off = out.filter(x => !x.on[i] && x.on[i - 1]).map(x => x.name);
    steps.push({ on, off });
  }
  if (wind >= 12) steps.tip = 'Ride out into the wind and come home with it behind you. You won’t be sweaty and facing it at the end.';
  return { P, lo, hi, core, items: out, bring, warn, steps };
}
if (typeof module !== 'undefined') module.exports = { recommend, dressTemp, KIT };
