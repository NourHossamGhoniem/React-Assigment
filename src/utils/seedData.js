// Generates demo data: a default small trip, and a big 500+ activity trip
// (used by the "Seed 520 activities" button in the Toolbar to test performance).
import { newId, now } from './helpers.js';

function makeDay(title, isBacklog = false) {
  return {
    id: newId(),
    title,
    isBacklog,
    archived: false,
    activityIds: [],
    version: 1,
    lastModifiedAt: now(),
  };
}

function makeActivity(dayId, title, notes, duration, cost, tags) {
  return {
    id: newId(),
    dayId,
    title,
    notes,
    duration,
    cost,
    tags,
    version: 1,
    lastModifiedAt: now(),
  };
}

function buildTrip(name, budget, days, activities) {
  for (const a of activities) {
    days.find((d) => d.id === a.dayId).activityIds.push(a.id);
  }
  return {
    trip: { id: newId(), name, budget, version: 1, lastModifiedAt: now() },
    days,
    activities: Object.fromEntries(activities.map((a) => [a.id, a])),
  };
}

// Small starter trip shown on first launch.
export function createDefaultTrip() {
  const ideas = makeDay('Unscheduled Ideas', true);
  const day1 = makeDay('Day 1: Arrival');
  const day2 = makeDay('Day 2: Old Cairo');
  const activities = [
    makeActivity(ideas.id, 'Felucca ride on the Nile', 'Sunset ride', 60, 300, ['Activity']),
    makeActivity(day1.id, 'Airport taxi to hotel', 'Pre-book at arrivals', 60, 450, ['Transit']),
    makeActivity(day1.id, 'Hotel check-in', 'Downtown hotel', 30, 3500, ['Hotel']),
    makeActivity(day1.id, 'Koshary dinner', 'Try Abou Tarek', 60, 150, ['Food']),
    makeActivity(day2.id, 'Egyptian Museum', 'Buy tickets online', 180, 550, ['Sightseeing']),
    makeActivity(day2.id, 'Khan el-Khalili bazaar', 'Bring cash', 120, 800, ['Shopping']),
  ];
  return buildTrip('Cairo Getaway', 15000, [ideas, day1, day2], activities);
}

// Realistic building blocks for random activities.
const SAMPLES = [
  ['Transit', 'Metro ride to', 20, 15],
  ['Transit', 'Uber to', 30, 120],
  ['Transit', 'Train to', 150, 400],
  ['Food', 'Breakfast near', 45, 180],
  ['Food', 'Lunch at a local spot in', 60, 350],
  ['Food', 'Street food tour in', 90, 250],
  ['Sightseeing', 'Guided tour of', 120, 600],
  ['Sightseeing', 'Photo walk around', 60, 0],
  ['Sightseeing', 'Museum visit in', 150, 450],
  ['Hotel', 'Check-in at hotel in', 30, 2800],
  ['Shopping', 'Souvenir shopping in', 75, 900],
  ['Activity', 'Boat trip from', 90, 700],
  ['Activity', 'Cooking class in', 180, 1200],
];
const PLACES = [
  'Giza',
  'Luxor',
  'Aswan',
  'Alexandria',
  'Zamalek',
  'Coptic Cairo',
  'Islamic Cairo',
  'Dahab',
  'Siwa',
  'Hurghada',
];

// 520 activities over 1 ideas column + 10 days (every column has > 30 cards, so
// every column is virtualized). Uses a fixed formula instead of Math.random so the
// dataset is identical every time (easier to compare profiler runs).
export function createLargeTrip(count = 520) {
  const days = [makeDay('Unscheduled Ideas', true)];
  for (let i = 1; i <= 10; i += 1) days.push(makeDay(`Day ${i}: ${PLACES[i - 1]}`));

  const activities = [];
  for (let i = 0; i < count; i += 1) {
    const [tag, verb, duration, cost] = SAMPLES[i % SAMPLES.length];
    const place = PLACES[(i * 7) % PLACES.length];
    const day = days[i % days.length];
    activities.push(
      makeActivity(
        day.id,
        `${verb} ${place} #${i + 1}`,
        `Auto-generated activity ${i + 1} for performance testing.`,
        duration + (i % 4) * 15,
        cost + (i % 5) * 50,
        [tag],
      ),
    );
  }
  return buildTrip('Grand Egypt Tour (500+ demo)', 250000, days, activities);
}
