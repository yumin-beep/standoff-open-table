// Standoff: Open Table — the case generator.
//
// Every site at the table runs this same open module. A case is fully determined by its
// case code, so the table and each suspect's own site compute the same night from the
// code alone. Only the case code and the detective's question cross between sites.
//
// This file is open, so anyone who reads it can work out the answer to a case. What it
// guarantees is that no model is told: a suspect's agent reads only that suspect's
// statement sheet, and nothing on the culprit's sheet says it is a lie. The table's
// accuse() reveals the answer after the player commits.
//
// The four statements alone never settle a case: they always leave exactly two people who
// could have done it (see tests/table.test.mjs), so the detective has to open a file.

/** Alphabet for case codes: no 0/O, 1/I/L. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** How many evidence files a detective may open in one case. */
export const EVIDENCE_DRAWS = 2;

/** The four people who were in the building. Public: this is the team photo. */
export const SUSPECTS = [
  {
    id: "juno",
    name: "Juno Park",
    role: "Lead programmer",
    hoodie: "charcoal",
    shade: "dark",
    card: "PARK J.",
    badge: "S-2291",
    home: "table",
    motive: "Late in the night the team cut her procedural map generator to save time. She argued for an hour.",
    feeling: "They cut my map generator at 1 a.m. to save time. I argued for an hour. I lost. That's a jam.",
    voice: "Precise, tired, a little sarcastic. Short sentences. Talks like a programmer.",
  },
  {
    id: "dara",
    name: "Dara Choi",
    role: "Pixel artist",
    hoodie: "mustard",
    shade: "light",
    card: "CHOI D.",
    badge: "S-3107",
    home: "table",
    motive: "At midnight her hand-drawn title screen was swapped for a plain placeholder.",
    feeling: "My title screen took me two days, and at midnight they swapped it for a grey placeholder. Yes, I was upset. Who wouldn't be?",
    voice: "Warm and chatty, gets defensive fast when she feels accused.",
  },
  {
    id: "theo",
    name: "Theo Han",
    role: "Sound designer",
    hoodie: "green",
    shade: "light",
    card: "HAN T.",
    badge: "S-1846",
    home: "table",
    motive: "The team muted his soundtrack and shipped a free placeholder loop instead.",
    feeling: "They muted my soundtrack. Put a free loop in its place. It was... out of tune with the whole thing.",
    voice: "Quiet, slow to answer, uses music words. Avoids eye contact.",
  },
  {
    id: "mika",
    name: "Mika Sato",
    role: "Visiting jam mentor",
    hoodie: "navy",
    shade: "dark",
    card: "SATO M.",
    badge: "GUEST-02",
    home: "guest",
    motive: "She pushed the team to build on her own engine fork. They said no, twice.",
    feeling: "I offered them my engine fork. Twice. They said no. Mentors get told no all the time, detective.",
    voice: "Confident, friendly, a mentor's patience. Answers a question with a question when cornered.",
  },
];

/** Where someone could have been at the moment of the push, and the record that proves it. */
export const PLACES = {
  store: {
    name: "the 24-hour convenience store across the street",
    at: "at the 24-hour convenience store across the street",
    short: "convenience store",
    evidence: "store_receipts",
  },
  rooftop: {
    name: "the rooftop of the engineering building",
    at: "up on the rooftop of the engineering building",
    short: "rooftop",
    evidence: "rooftop_badges",
  },
  lounge: {
    name: "the student lounge on the 2nd floor",
    at: "in the student lounge on the 2nd floor",
    short: "student lounge",
    evidence: "lounge_vending",
  },
  library: {
    name: "the 24-hour reading room in the library",
    at: "in the 24-hour reading room of the library",
    short: "library reading room",
    evidence: "library_seats",
  },
};

/** The sealed files. A detective may open EVIDENCE_DRAWS of them. */
export const EVIDENCE = {
  store_receipts: {
    title: "Convenience store receipts",
    blurb: "Card payments at the store across the street, 02:20 to 04:30.",
  },
  rooftop_badges: {
    title: "Rooftop door badge log",
    blurb: "Every badge tap on the rooftop door, 02:20 to 04:30.",
  },
  lounge_vending: {
    title: "Lounge vending machine log",
    blurb: "Student-card payments at the 2nd-floor lounge machine, 02:20 to 04:30.",
  },
  library_seats: {
    title: "Reading room seat log",
    blurb: "Seat check-ins and check-outs at the library reading room.",
  },
  club_door: {
    title: "Club room door log",
    blurb: "Badge taps and the door sensor on the 3rd-floor club room.",
  },
  hallway_cam: {
    title: "3rd-floor hallway camera notes",
    blurb: "The security office's notes on the hallway camera. Night mode: black and white.",
  },
};

const FILLER_PEOPLE = ["KIM S.", "LEE H.", "OH J.", "YOON B.", "JUNG W.", "SEO A."];
const STORE_ITEMS = [
  "two cans of iced coffee",
  "a tuna kimbap",
  "a cup of instant ramen",
  "a pack of gummy bears",
  "a bottle of barley tea",
  "a triangle sandwich",
  "a banana milk",
  "a bag of shrimp crackers",
];
const VENDING_ITEMS = ["an energy drink", "a can of cider", "a hot corn tea", "a lemon soda"];
const SEATS = ["A-12", "A-15", "B-03", "B-09", "C-21", "C-22", "D-07"];

/**
 * A small seeded random generator (mulberry32), so every site computes the same night.
 */
class Rng {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}

/** Format minutes after midnight as HH:MM. */
export function clock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Normalize a case code typed by a person or an agent: "ot-7f3k", "7F3K" and
 * "Case OT-7F3K" all become "OT-7F3K". Returns null when there is no valid code.
 */
export function normalizeCode(text) {
  if (typeof text !== "string") {
    return null;
  }
  const upper = text.toUpperCase();
  const valid = (body) => body.length === 4 && [...body].every((ch) => CODE_ALPHABET.includes(ch));
  // A code with its prefix anywhere in the text: "Case OT-7F3K. Detective asks: ..."
  for (const match of upper.matchAll(/\bOT-?([A-Z0-9]{4})\b/g)) {
    if (valid(match[1])) {
      return `OT-${match[1]}`;
    }
  }
  // A bare code on its own: "7F3K".
  const bare = upper.trim();
  return valid(bare) ? `OT-${bare}` : null;
}

/** Make a new random case code. */
export function randomCode(random = Math.random) {
  let body = "";
  for (let i = 0; i < 4; i += 1) {
    body += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return `OT-${body}`;
}

/** Turn a case code into a 32-bit seed (FNV-1a). */
function seedOf(code) {
  let hash = 0x811c9dc5;
  for (const ch of code) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function suspectById(id) {
  return SUSPECTS.find((s) => s.id === id) || null;
}

/**
 * Build the whole night from a case code. This is the truth: only the table's own code
 * and the suspects' own codes read it, never a prompt.
 *
 * :param code: A case code such as "OT-7F3K".
 * :return: The night, or null for an invalid code.
 */
export function buildNight(rawCode) {
  const code = normalizeCode(rawCode);
  if (!code) {
    return null;
  }
  const rng = new Rng(seedOf(code));
  const pushAt = rng.int(2 * 60 + 50, 3 * 60 + 35); // 02:50–03:35
  const culprit = rng.pick(SUSPECTS).id;
  const placeIds = rng.shuffle(Object.keys(PLACES));
  const claims = {};
  SUSPECTS.forEach((s, i) => {
    claims[s.id] = placeIds[i];
  });
  const culpritShade = suspectById(culprit).shade;
  // Somebody innocent passed the culprit on the stairs. They always wear the other shade:
  // a witness in the same shade would clear themselves and leave one name.
  const witness = rng.pick(SUSPECTS.filter((s) => s.shade !== culpritShade)).id;
  // In half the cases the culprit tells the same kind of story, with the shades swapped.
  const falseWitness = rng.next() < 0.5 ? culprit : null;
  // These two lines go to anyone, the culprit included, so they never point at or clear anybody.
  const doorPropper = rng.pick(SUSPECTS).id;
  const gossip = rng.pick(SUSPECTS).id;

  // When the witness and the culprit passed each other, and the culprit's invented version.
  const passing = () => {
    const upAt = pushAt - rng.int(3, 6);
    return {upAt, leftAt: upAt - rng.int(1, 2)};
  };
  const seen = passing();
  const invented = passing();
  const sightings = {[witness]: {...seen, shade: culpritShade}};
  if (falseWitness) {
    sightings[falseWitness] = {...invented, shade: suspectById(witness).shade};
  }

  // Each person's alibi: the claimed place, the window and one checkable detail.
  const alibis = {};
  for (const s of SUSPECTS) {
    const place = claims[s.id];
    const sighting = sightings[s.id];
    const arrive = sighting ? sighting.leftAt + rng.int(2, 4) : pushAt - rng.int(12, 22);
    const leave = pushAt + rng.int(14, 26);
    const proofAt = sighting ? arrive + rng.int(1, 3) : rng.int(Math.max(arrive + 2, pushAt - 7), pushAt + 6);
    const detail = {};
    if (place === "store") {
      detail.items = rng.shuffle(STORE_ITEMS).slice(0, 2);
    } else if (place === "lounge") {
      detail.item = rng.pick(VENDING_ITEMS);
    } else if (place === "library") {
      detail.seat = rng.pick(SEATS);
    }
    alibis[s.id] = {place, arrive, leave, proofAt, detail};
  }

  const night = {
    code,
    pushAt,
    culprit,
    claims,
    alibis,
    witness,
    falseWitness,
    sightings,
    doorPropper,
    gossip,
    gossipAbout: rng.pick(SUSPECTS.filter((s) => s.id !== gossip)).id,
    pizzaAt: 2 * 60 + rng.int(12, 24),
    doorClosedAt: 4 * 60 + rng.int(5, 15),
    walkAwayAt: seen.leftAt,
    walkInAt: seen.upAt,
    fillers: [],
    rng,
  };
  night.records = buildRecords(night);
  delete night.rng;
  return night;
}

/** Build every sealed file's rows. Innocents appear where they say; the culprit does not. */
function buildRecords(night) {
  const {rng} = night;
  const people = rng.shuffle(FILLER_PEOPLE);
  const nextFiller = () => people.shift() || "VISITOR";
  const records = {
    store_receipts: [],
    rooftop_badges: [],
    lounge_vending: [],
    library_seats: [],
    club_door: [],
    hallway_cam: [],
  };

  for (const s of SUSPECTS) {
    if (s.id === night.culprit) {
      continue;
    }
    const a = night.alibis[s.id];
    if (a.place === "store") {
      records.store_receipts.push({time: clock(a.proofAt), paidBy: s.card, items: a.detail.items.join(" + ")});
    } else if (a.place === "rooftop") {
      records.rooftop_badges.push({time: clock(a.arrive), badge: s.badge, direction: "out to the roof"});
      records.rooftop_badges.push({time: clock(a.leave), badge: s.badge, direction: "back inside"});
    } else if (a.place === "lounge") {
      records.lounge_vending.push({time: clock(a.proofAt), paidBy: s.card, item: a.detail.item});
    } else if (a.place === "library") {
      records.library_seats.push({seat: a.detail.seat, name: s.card, checkIn: clock(a.arrive), checkOut: clock(a.leave)});
    }
  }

  // Strangers fill every log, so an empty log proves nothing by itself.
  for (let i = 0; i < 2; i += 1) {
    records.store_receipts.push({
      time: clock(night.pushAt + rng.int(-28, 40)),
      paidBy: nextFiller(),
      items: rng.shuffle(STORE_ITEMS).slice(0, 2).join(" + "),
    });
  }
  const roofStranger = `S-${rng.int(1000, 4999)}`;
  const roofOut = night.pushAt + rng.int(-28, -24);
  records.rooftop_badges.push({time: clock(roofOut), badge: roofStranger, direction: "out to the roof"});
  records.rooftop_badges.push({time: clock(roofOut + rng.int(6, 12)), badge: roofStranger, direction: "back inside"});
  for (let i = 0; i < 2; i += 1) {
    records.lounge_vending.push({time: clock(night.pushAt + rng.int(-28, 45)), paidBy: nextFiller(), item: rng.pick(VENDING_ITEMS)});
  }
  for (let i = 0; i < 2; i += 1) {
    const inAt = night.pushAt - rng.int(30, 90);
    records.library_seats.push({seat: rng.pick(SEATS.filter((x) => !records.library_seats.some((r) => r.seat === x))), name: nextFiller(), checkIn: clock(inAt), checkOut: clock(inAt + rng.int(70, 150))});
  }

  const propper = suspectById(night.doorPropper);
  records.club_door.push(
    {time: "01:52", event: "badge tap, door opened", by: "S-2291 (Juno Park)"},
    {time: clock(night.pizzaAt), event: "badge tap, door opened", by: `${propper.badge} (${propper.name})`},
    {time: clock(night.pizzaAt + 1), event: "door sensor: held open, no closing signal", by: "—"},
    {time: clock(night.pushAt), event: "CLUB-PC-1: git push --force to origin/main (shared 'jam' account)", by: "—"},
    {time: clock(night.doorClosedAt), event: "door sensor: closed", by: "—"},
  );

  const witness = suspectById(night.witness);
  const culprit = suspectById(night.culprit);
  records.hallway_cam.push(
    {time: clock(night.pizzaAt + 3), note: "Delivery rider with a pizza box walks to the club room, leaves a minute later."},
    {time: clock(night.walkAwayAt), note: `One person walks away from the club room toward the stairs. ${witness.shade === "dark" ? "Dark" : "Light"} hoodie, hood down. Face turned away.`},
    {time: clock(night.walkInAt), note: `One person walks from the stairs into the club room. ${culprit.shade === "dark" ? "Dark" : "Light"} hoodie, hood up. Night mode: colours not readable.`},
    {time: clock(night.pushAt + rng.int(4, 9)), note: "The same hooded person walks out of the club room to the stairs, fast."},
  );

  const byTime = (a, b) => (a.time || a.checkIn).localeCompare(b.time || b.checkIn);
  for (const key of Object.keys(records)) {
    if (key !== "club_door" && key !== "hallway_cam") {
      records[key].sort(byTime);
    }
  }
  records.hallway_cam.sort(byTime);
  return records;
}

/** The public case file: what every detective gets before asking anything. */
export function caseFile(night) {
  return {
    caseCode: night.code,
    crime: `During the Night Owl 48-hour game jam, someone on the club room computer force-pushed over the team's main branch at ${clock(night.pushAt)}. The jam build, six hours of work, was gone. The deadline is 09:00.`,
    facts: [
      `${clock(night.pushAt)}: git push --force to main from CLUB-PC-1, on the shared 'jam' account that everyone on the team can use.`,
      "Four people worked in the club room that night. Each says they were somewhere else at the time. One of them is lying. The other three tell the truth.",
      "The club room is on the 3rd floor. The stairs are at the end of the 3rd-floor hallway, past a security camera.",
      `You may open ${EVIDENCE_DRAWS} of the 6 sealed files. Choose with care: ask the suspects first.`,
    ],
    suspects: SUSPECTS.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      hoodie: s.hoodie,
      card: s.card,
      badge: s.badge,
      livesOn: s.home === "guest" ? "her own website (another origin), reached through the open agentic web" : "this table",
    })),
    evidence: Object.entries(EVIDENCE).map(([id, e]) => ({id, title: e.title, blurb: e.blurb})),
  };
}

/** Human-readable place name for a claim. */
function placeLine(night, id) {
  return PLACES[night.alibis[id].place].name;
}

/**
 * One suspect's statement sheet. The agent playing them may say only what it says.
 * The culprit's sheet has the same lines as an innocent's: the lie is in what they claim.
 *
 * :param night: From buildNight().
 * :param id: The suspect's id.
 * :return: The sheet.
 */
export function statementSheet(night, id) {
  const s = suspectById(id);
  if (!s) {
    return null;
  }
  const a = night.alibis[id];
  const statements = {};
  const window = `from about ${clock(a.arrive)} until about ${clock(a.leave)}`;
  statements.whereabouts = `I was ${PLACES[a.place].at}, ${window}.`;
  if (a.place === "store") {
    statements.proof = `I paid with my student card for ${a.detail.items.join(" and ")} at ${clock(a.proofAt)}.`;
  } else if (a.place === "rooftop") {
    statements.proof = `I tapped my badge ${s.badge} on the rooftop door going out at ${clock(a.arrive)} and coming back at ${clock(a.leave)}. I needed air and quiet.`;
  } else if (a.place === "lounge") {
    statements.proof = `I lay on the lounge couch, and I bought ${a.detail.item} from the vending machine with my student card at ${clock(a.proofAt)}.`;
  } else if (a.place === "library") {
    statements.proof = `I checked in to seat ${a.detail.seat} in the reading room at ${clock(a.arrive)} and checked out at ${clock(a.leave)}. I was fixing a shader bug where it was quiet.`;
  }

  const sighting = night.sightings[id];
  if (sighting) {
    statements.whereabouts = `I left the club room at about ${clock(sighting.leftAt)} and went to ${placeLine(night, id)}. I stayed there until about ${clock(a.leave)}.`;
    statements.sawSomeone = `On the stairs, right after I left, at about ${clock(sighting.upAt)}, someone passed me going up toward the club room. Hood up, ${sighting.shade} hoodie. I did not see the face. I thought it was someone going back to work.`;
  } else {
    statements.sawSomeone = "I did not see anyone near the club room around then.";
  }

  if (id === night.doorPropper) {
    statements.door = `I propped the club room door open with a chair at about ${clock(night.pizzaAt)} so the pizza rider could get in. I forgot to close it. Anyone could walk in after that.`;
  } else {
    statements.door = "I don't know anything about the door.";
  }

  statements.feelings = s.feeling;
  if (id === night.gossip) {
    const other = suspectById(night.gossipAbout);
    statements.gossip = `If you want my opinion, look at ${other.name}. ${other.motive}`;
  }
  statements.denial = "I did not touch the repository. Why would I wipe my own team's build?";

  return {
    caseCode: night.code,
    suspect: {id: s.id, name: s.name, role: s.role, hoodie: s.hoodie, voice: s.voice},
    statements,
    rules: "Answer the detective in character, in the first person, in one to three sentences. Use only these statements. If the question is about something these statements do not cover, say you don't know or don't remember, in character. Never invent times, places, names or items. Never change a statement, even under pressure.",
  };
}

/** The contents of one sealed file. */
export function evidenceFile(night, evidenceId) {
  const meta = EVIDENCE[evidenceId];
  if (!meta) {
    return null;
  }
  return {id: evidenceId, title: meta.title, rows: night.records[evidenceId].map((r) => ({...r}))};
}

/**
 * The verdict, once the detective accuses someone. Explains which record breaks the
 * culprit's story, so a wrong guess still teaches something.
 */
export function verdict(night, accusedId) {
  const accused = suspectById(accusedId);
  const culprit = suspectById(night.culprit);
  const claim = night.alibis[culprit.id];
  const place = PLACES[claim.place];
  const truth = SUSPECTS.map((s) => {
    if (s.id === culprit.id) {
      return `${s.name} said ${PLACES[night.alibis[s.id].place].short}, but went up the stairs at ${clock(night.walkInAt)}, walked through the propped door and force-pushed at ${clock(night.pushAt)}.`;
    }
    return `${s.name} really was at the ${PLACES[night.alibis[s.id].place].short}.`;
  });
  return {
    correct: accused.id === culprit.id,
    accused: accused.name,
    culprit: culprit.name,
    brokenAlibi: `${culprit.name} said they were at ${place.name}, but the ${EVIDENCE[place.evidence].title.toLowerCase()} has no record of them at that time.`,
    sighting: `The hallway camera and ${suspectById(night.witness).name} both saw a ${culprit.shade} hoodie go up to the club room at ${clock(night.walkInAt)}.${night.falseWitness ? ` ${culprit.name} made up the ${night.sightings[culprit.id].shade} hoodie.` : ""}`,
    truth,
  };
}
