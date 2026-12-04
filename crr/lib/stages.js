// The NBD CRR process — one place for the step names (used by server and screens).
//
//   Step 1  Lead Qualification  -> qualify the lead, Done = site visit scheduled
//   Step 2  Site Visit
//   Step 3  Follow Up           -> after the site visit
//   Step 4  Meeting             -> Done = Booked
//   Booked                      -> closed / won
//   Dropped                     -> Not Interested, Negotiation Failed, Deal Not Done

export const FIRST_STAGE = 'Lead Qualification';
export const BOOKED = 'Booked';
export const DROPPED = 'Dropped';

export const OPEN_STAGES = [FIRST_STAGE, 'Site Visit', 'Follow Up', 'Meeting'];
export const FINAL_STAGES = [BOOKED, DROPPED];
export const STAGES = [...OPEN_STAGES, ...FINAL_STAGES];

// Rows written with the old step names still show up in the right place
const LEGACY = {
  'New Lead': FIRST_STAGE,
  'Follow Up 1': FIRST_STAGE,
  'Follow Up 2': 'Follow Up',
  'Deal Won': BOOKED,
  'Deal Lost': DROPPED,
};
export const normalizeStage = (s) => {
  const v = (s || '').toString().trim();
  return LEGACY[v] || v;
};

// Next step after "Done" (Meeting -> Booked)
export function nextStage(stage) {
  const i = OPEN_STAGES.indexOf(stage);
  if (i < 0) return stage;
  return i === OPEN_STAGES.length - 1 ? BOOKED : OPEN_STAGES[i + 1];
}

// Step before (for "Move back")
export function prevStage(stage) {
  const i = OPEN_STAGES.indexOf(stage);
  return i > 0 ? OPEN_STAGES[i - 1] : null;
}