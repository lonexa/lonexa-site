// The app's src/domain/rules.ts with type annotations stripped by
// scripts/rabbitry-calendar-gestation.mjs. Do not edit.
/**
 * The breeding calendar's rule pack: six date offsets, each with its source.
 *
 * These are the defaults a new rabbitry starts with. Every one can be changed
 * in Settings, because rabbitries genuinely differ (a meat colony weaning at
 * four weeks, a show barn at eight), and the source is shown beside each so a
 * breeder can see where the number came from rather than being told it is
 * right.
 *
 * `rules/ga14.json` carries the same numbers with the verbatim quote from each
 * source, and `lonexa ship` fetches every source and checks the quote is still
 * there. `rules.test.ts` fails if this file and that one disagree.
 */

export const STEP_KINDS = ['palpate', 'nest_box', 'due', 'late_check', 'box_out', 'wean']         ;
                                                   
                                        

                         
                
              
                                                              
                
 

                           
                 
                 
                                    
                    
                                                                                
              
              
                                
                
                                           
                 
                             
 

const WABBITWIKI = 'https://www.wabbitwiki.com/wiki/Pregnant';
const WABBITWIKI_TITLE = 'Wabbitwiki: Pregnant';
const USU = 'https://extension.usu.edu/small-acreage-livestock/research/basic-rabbit-selection-and-breeding-consideration';
const USU_TITLE = 'Utah State University Extension: Basic rabbit selection and breeding considerations';
const PURINA = 'https://www.purinamills.com/rabbit-food/education/detail/rabbit-kindling-and-rabbit-weaning';
const PURINA_TITLE = 'Purina Animal Nutrition: Rabbit kindling and rabbit weaning';

export const DEFAULT_RULES                                       = {
  palpate: {
    step: 'palpate',
    anchor: 'bred',
    dayOffset: 12,
    min: 10,
    max: 14,
    label: 'Palpate',
    action: 'Feel for kits, then record positive, negative or unsure.',
    sources: [
      { title: WABBITWIKI_TITLE, url: WABBITWIKI, quote: 'Fetal palpation is possible from 10-14 days.' },
      {
        title: USU_TITLE,
        url: USU,
        quote: 'About 2 weeks after mating, the embryos can be felt through the abdomen.',
      },
    ],
  },
  nest_box: {
    step: 'nest_box',
    anchor: 'bred',
    dayOffset: 28,
    min: 25,
    max: 30,
    label: 'Nest box in',
    action: 'Put the nest box in with fresh bedding.',
    sources: [
      {
        title: WABBITWIKI_TITLE,
        url: WABBITWIKI,
        quote: 'The nestbox filled with soft bedding should be provided at around 28 days of gestation.',
      },
    ],
  },
  due: {
    step: 'due',
    anchor: 'bred',
    dayOffset: 31,
    min: 29,
    max: 33,
    label: 'Due',
    action: 'Check the box for a litter.',
    sources: [
      { title: WABBITWIKI_TITLE, url: WABBITWIKI, quote: 'The domestic rabbit gestation period is generally 30-32 days.' },
    ],
  },
  late_check: {
    step: 'late_check',
    anchor: 'bred',
    dayOffset: 34,
    min: 32,
    max: 36,
    label: 'Late check',
    action: 'No litter yet. Check her, or record the breeding as missed.',
    sources: [
      {
        title: WABBITWIKI_TITLE,
        url: WABBITWIKI,
        quote: 'About 98 percent of normal litters will be kindled between 30 and 33 days after breeding',
      },
    ],
  },
  box_out: {
    step: 'box_out',
    anchor: 'kindled',
    dayOffset: 18,
    min: 14,
    max: 28,
    label: 'Nest box out',
    action: 'Take the nest box out, weather permitting.',
    sources: [
      { title: WABBITWIKI_TITLE, url: WABBITWIKI, quote: 'The nest box can be removed once the babies are 18 days old.' },
    ],
  },
  wean: {
    step: 'wean',
    anchor: 'kindled',
    dayOffset: 42,
    min: 28,
    max: 56,
    label: 'Wean',
    action: 'Wean the litter and record how many.',
    sources: [
      {
        title: USU_TITLE,
        url: USU,
        quote: 'The young rabbits should not be separated from the doe before 4 weeks of age.',
      },
      {
        title: PURINA_TITLE,
        url: PURINA,
        quote: 'you should plan on leaving the kits with the doe until 8 weeks of age.',
      },
    ],
  },
};

/** One step's setting as the breeder has it. */
                              
                    
                   
 

                                                    

export function defaultOffsets()          {
  const out = {}           ;
  for (const k of STEP_KINDS) out[k] = { dayOffset: DEFAULT_RULES[k].dayOffset, enabled: true };
  return out;
}

/** A setting the breeder typed, accepted only inside the rule's range. */
export function acceptOffset(step          , value        )                {
  const r = DEFAULT_RULES[step];
  if (!Number.isInteger(value)) return null;
  return value >= r.min && value <= r.max ? value : null;
}

/**
 * Merge saved rows over the defaults. A missing, unknown or out-of-range row
 * falls back to the default rather than producing a nonsense date.
 */
export function offsetsFrom(
  rows                                                                ,
)          {
  const out = defaultOffsets();
  for (const row of rows) {
    if (!(STEP_KINDS                     ).includes(row.id)) continue;
    const step = row.id            ;
    const ok = acceptOffset(step, row.dayOffset);
    out[step] = { dayOffset: ok ?? DEFAULT_RULES[step].dayOffset, enabled: row.enabled };
  }
  return out;
}
