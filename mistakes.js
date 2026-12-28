// Common ride wear mistakes. `when` says which rides a tip suits; `c` holds the feels-like range (lo, hi) in °F and the weather.
// A tip without `when` applies to any ride. Every tip links to where the advice comes from.
const MISTAKES = [
  { idea: 'Dressing so you feel cozy on the doorstep', but: 'You heat up within minutes. Then you sweat, and the sweat chills you on the first descent or stop.', instead: 'Set off feeling slightly cool.',
    when: c => c.lo < 62, src: ['Global Cycling Network', 'https://www.globalcyclingnetwork.com/tech/features/7-winter-riding-mistakes-all-cyclists-should-avoid'] },
  { idea: 'Tucking your tights into your shoe covers', but: 'Rain runs down your legs and straight into your shoes. Riders do disagree on this one.', instead: 'If the ankles are loose enough, pull your tights down over the covers.',
    when: c => c.wet && c.lo < 57, src: ['BikeRadar', 'https://bikeradar.com/features/opinion/overshoes-under-over-shoes'] },
  { idea: 'Relying on a bright vest after dark', but: 'Bright colors fade out at night. Drivers notice reflective bands on ankles and knees sooner, because they move.', instead: 'Use lights, and add reflective ankle bands.',
    when: c => c.dark, src: ['BikeRadar', 'https://www.bikeradar.com/features/tech/hi-vis-is-not-silver-bullet-for-cycling-safety'] },
  { idea: 'Doubling up on thick socks', but: 'Cramming them into a snug shoe leaves you with colder toes, not warmer ones.', instead: 'Wear one wool pair with room to wiggle your toes, plus shoe covers.',
    when: c => c.lo < 48, src: ['CTS', 'https://trainright.com/the-best-winter-cycling-clothing-tips/'] },
  { idea: 'Leaving the extra layer at home because it’s warm now', but: 'Weather turns, and long descents feel far colder than the climb did.', instead: 'Fold a thin wind vest into your back pocket.',
    when: c => c.hi >= 68 && c.hi < 85 && (c.hi - c.lo >= 12 || c.hours >= 3), src: ['BikeRadar', 'https://www.bikeradar.com/advice/buyers-guides/how-to-dress-for-summer-cycling/'] },
  { idea: 'Keeping a waterproof jacket on, just in case', but: 'It traps sweat, so you can end up as wet inside as out.', instead: 'Carry it, and put it on when the rain starts.',
    when: c => c.lo >= 45 && c.lo < 75 && !c.heavy, src: ['BikeRadar', 'https://www.bikeradar.com/advice/skills/technique/how-to-ride-in-the-rain/'] },
  { idea: 'Putting sunscreen on just your face', but: 'Your neck, ears, arms and legs face the sun for the whole ride.', instead: 'Cover them all, and the backs of your hands if you wear fingerless gloves.',
    when: c => c.sun && c.maxAir >= 55, src: ['Cycling UK', 'https://www.cyclinguk.org/article/what-cycle-clothing-wear-when-its-hot-and-sunny'] },
  { idea: 'Skipping a base layer because it’s hot', but: 'On long or hard rides, a thin mesh layer can help sweat evaporate and keep your jersey drier.', instead: 'Try a mesh one. On short, easy rides you can leave it off.',
    when: c => c.maxAir >= 77, src: ['TOUR Magazine', 'https://www.tour-magazin.de/en/buying-advice/clothing/jersey/wearing-an-undershirt-despite-the-summer-heat-why-base-layers-make-sense-in-summer/'] },
  { idea: 'Wearing the loose rain jacket you already own', but: 'Loose fabric flaps in the wind and drags on you.', instead: 'Pick a closer cut, or cinch the hem and cuffs.',
    when: c => c.wind >= 15 || c.wet, src: ['Cycling Weekly', 'https://www.cyclingweekly.com/news/latest-news/cycling-in-the-rain-how-to-survive-it-19050'] },
  { idea: 'Thin gloves, because it isn’t that cold out', but: 'Wind and spray numb your hands, and then braking and shifting get harder.', instead: 'Go warmer on your hands than you think you need.',
    when: c => c.lo < 48, src: ['Global Cycling Network', 'https://www.globalcyclingnetwork.com/tech/features/7-winter-riding-mistakes-all-cyclists-should-avoid'] },
  { idea: 'A cotton T-shirt as your bottom layer', but: 'Cotton holds sweat against your skin and turns cold when you slow down.', instead: 'Wear polyester or merino next to your skin.',
    when: c => c.lo < 65 || c.wet, src: ['road.cc', 'https://road.cc/content/feature/cycling-survival-13-beginner-mistakes-avoid-198677'] },
  { idea: 'One big warm coat', but: 'It’s either on or off, so you’re always too hot or too cold.', instead: 'Wear thin layers you can add and remove.',
    when: c => c.lo < 50, src: ['Cycling UK', 'https://www.cyclinguk.org/article/12-biggest-mistakes-made-new-cyclists'] },
  { idea: 'Riding with your hood up', but: 'Some riders find it blocks their view when they look over a shoulder.', instead: 'Wear a thin cap under your helmet. One with a peak keeps rain out of your eyes.',
    when: c => c.wet || c.lo < 45, src: ['riders on Bike Forums', 'https://www.bikeforums.net/commuting/927042-does-your-biking-rain-jacket-have-hood.html'] },
  { idea: 'Leaving a sweaty hat on after a climb', but: 'A damp hat turns cold on the way down.', instead: 'Pocket it for hard efforts, or carry a dry spare.',
    when: c => c.lo < 45, src: ['CTS', 'https://trainright.com/the-best-winter-cycling-clothing-tips/'] },
  { idea: 'Wearing underwear under padded shorts', but: 'The seams rub and hold sweat, which can lead to saddle sores.', instead: 'Wear the pad against your skin. That’s how it’s designed to work.', top: true,
    src: ['BikeRadar', 'https://www.bikeradar.com/features/should-i-wear-underwear-under-padded-cycling-shorts'] },
  { idea: 'Riding in jeans', but: 'The seams chafe, and wet denim gets cold, heavy and clingy.', instead: 'Wear padded shorts, under loose ones if you prefer the look.',
    src: ['road.cc', 'https://road.cc/content/feature/cycling-survival-13-beginner-mistakes-avoid-198677'] }
];

// Up to three matches for this ride plus the most common beginner mistake, topped up to four, then everything else.
function mistakes(R, ride) {
  const some = f => R.P.some(f);
  const c = { lo: R.lo, hi: R.hi, hours: ride.hours, maxAir: Math.max(...R.P.map(p => p.t)), wind: Math.max(...R.P.map(p => p.wind)),
    wet: some(p => ['light', 'heavy', 'snow'].includes(p.rain)), heavy: some(p => p.rain === 'heavy'), dark: some(p => p.sky === 'dark'), sun: some(p => p.sky === 'sun') };
  const fit = MISTAKES.filter(m => m.when && m.when(c)).slice(0, 3);
  const now = [...fit, ...MISTAKES.filter(m => m.top), ...MISTAKES.filter(m => !m.when && !m.top)].slice(0, 4);
  return { now, rest: MISTAKES.filter(m => !now.includes(m)) };
}
if (typeof module !== 'undefined') module.exports = { MISTAKES, mistakes };
