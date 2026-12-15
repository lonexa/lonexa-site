/**
 * The Salvation Army Donation Value Guide, as published.
 *
 * Every row below is copied from satruck.org/Home/DonationValueGuide as it
 * read on 2026-10-31: the guide's own section, item name, and its low and high
 * figures in cents. Nothing here is estimated, adjusted or added. An item
 * the guide does not list is valued by the donor and marked as their own
 * figure, never slotted into the nearest row.
 *
 * The guide's instruction is the whole valuation method: "choose a value
 * within this range that reflects your item's relative age and quality." It
 * also says plainly that it does not set a value on anyone's donation, and the
 * app repeats that rather than implying the figure is official.
 *
 * `group` is this app's, not the guide's. It is the IRS idea of "similar
 * items" - clothing is one group whoever wore it - and it is what the $5,000
 * Section B threshold is measured against. See `rules/pc10.json`.
 */
export const GUIDE = {
  title: 'The Salvation Army Donation Value Guide',
  url: 'https://satruck.org/Home/DonationValueGuide',
  retrieved: '2026-10-31',
  instruction:
    "Choose a value within this range that reflects your item's relative age and quality.",
} as const;

export type GuideGroup =
  | 'clothing'
  | 'furniture'
  | 'appliances'
  | 'household'
  | 'electronics'
  | 'books'
  | 'toys'
  | 'sports'
  | 'tools'
  | 'other';

export interface GuideItem {
  id: string;
  section: string;
  name: string;
  group: GuideGroup;
  lowCents: number;
  highCents: number;
}

export const GROUP_LABELS: Record<GuideGroup, string> = {
  clothing: 'Clothing',
  furniture: 'Furniture',
  appliances: 'Appliances',
  household: 'Household goods',
  electronics: 'Electronics',
  books: 'Books, music and film',
  toys: 'Toys and games',
  sports: 'Sports and bikes',
  tools: 'Yard and tools',
  other: 'Other',
};

export const GUIDE_ITEMS: readonly GuideItem[] = [
  { id: 'appl-air-conditioner', section: 'Appliances', name: 'Air Conditioner', group: 'appliances', lowCents: 2100, highCents: 9300 },
  { id: 'appl-dryer', section: 'Appliances', name: 'Dryer', group: 'appliances', lowCents: 4700, highCents: 9300 },
  { id: 'appl-electric-stove', section: 'Appliances', name: 'Electric Stove', group: 'appliances', lowCents: 7800, highCents: 15600 },
  { id: 'appl-freezer', section: 'Appliances', name: 'Freezer', group: 'appliances', lowCents: 2500, highCents: 10000 },
  { id: 'appl-gas-stove', section: 'Appliances', name: 'Gas Stove', group: 'appliances', lowCents: 5200, highCents: 13000 },
  { id: 'appl-heater', section: 'Appliances', name: 'Heater', group: 'appliances', lowCents: 800, highCents: 2300 },
  { id: 'appl-microwave', section: 'Appliances', name: 'Microwave', group: 'appliances', lowCents: 1000, highCents: 5000 },
  { id: 'appl-refrigerator-working', section: 'Appliances', name: 'Refrigerator (Working)', group: 'appliances', lowCents: 7800, highCents: 25900 },
  { id: 'appl-tv-color-working', section: 'Appliances', name: 'TV (Color Working)', group: 'appliances', lowCents: 7800, highCents: 23300 },
  { id: 'appl-washing-machine', section: 'Appliances', name: 'Washing Machine', group: 'appliances', lowCents: 4100, highCents: 15600 },
  { id: 'kids-blouse', section: 'Children\'s Clothing', name: 'Blouse', group: 'clothing', lowCents: 200, highCents: 800 },
  { id: 'kids-boots', section: 'Children\'s Clothing', name: 'Boots', group: 'clothing', lowCents: 300, highCents: 2100 },
  { id: 'kids-coat', section: 'Children\'s Clothing', name: 'Coat', group: 'clothing', lowCents: 500, highCents: 2100 },
  { id: 'kids-dress', section: 'Children\'s Clothing', name: 'Dress', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'kids-jacket', section: 'Children\'s Clothing', name: 'Jacket', group: 'clothing', lowCents: 300, highCents: 2600 },
  { id: 'kids-jeans', section: 'Children\'s Clothing', name: 'Jeans', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'kids-pants', section: 'Children\'s Clothing', name: 'Pants', group: 'clothing', lowCents: 300, highCents: 1200 },
  { id: 'kids-shirt', section: 'Children\'s Clothing', name: 'Shirt', group: 'clothing', lowCents: 200, highCents: 600 },
  { id: 'kids-shoes', section: 'Children\'s Clothing', name: 'Shoes', group: 'clothing', lowCents: 300, highCents: 900 },
  { id: 'kids-skirt', section: 'Children\'s Clothing', name: 'Skirt', group: 'clothing', lowCents: 200, highCents: 600 },
  { id: 'kids-slacks', section: 'Children\'s Clothing', name: 'Slacks', group: 'clothing', lowCents: 200, highCents: 800 },
  { id: 'kids-snowsuit', section: 'Children\'s Clothing', name: 'Snowsuit', group: 'clothing', lowCents: 400, highCents: 2000 },
  { id: 'kids-socks', section: 'Children\'s Clothing', name: 'Socks', group: 'clothing', lowCents: 50, highCents: 200 },
  { id: 'kids-sweater', section: 'Children\'s Clothing', name: 'Sweater', group: 'clothing', lowCents: 300, highCents: 800 },
  { id: 'kids-underwear', section: 'Children\'s Clothing', name: 'Underwear', group: 'clothing', lowCents: 100, highCents: 400 },
  { id: 'furn-bed-full-queen-king', section: 'Furniture', name: 'Bed (full, queen, king)', group: 'furniture', lowCents: 5200, highCents: 17600 },
  { id: 'furn-bed-single', section: 'Furniture', name: 'Bed (single)', group: 'furniture', lowCents: 3600, highCents: 10400 },
  { id: 'furn-bedroom-set-complete', section: 'Furniture', name: 'Bedroom Set (complete)', group: 'furniture', lowCents: 25900, highCents: 103700 },
  { id: 'furn-chair-upholstered', section: 'Furniture', name: 'Chair (upholstered)', group: 'furniture', lowCents: 2600, highCents: 10400 },
  { id: 'furn-chest', section: 'Furniture', name: 'Chest', group: 'furniture', lowCents: 2600, highCents: 9900 },
  { id: 'furn-china-cabinet', section: 'Furniture', name: 'China Cabinet', group: 'furniture', lowCents: 8900, highCents: 31100 },
  { id: 'furn-clothes-closet', section: 'Furniture', name: 'Clothes Closet', group: 'furniture', lowCents: 1600, highCents: 5200 },
  { id: 'furn-coffee-table', section: 'Furniture', name: 'Coffee Table', group: 'furniture', lowCents: 1600, highCents: 6700 },
  { id: 'furn-crib-w-mattress', section: 'Furniture', name: 'Crib (w/mattress)', group: 'furniture', lowCents: 2600, highCents: 10400 },
  { id: 'furn-desk', section: 'Furniture', name: 'Desk', group: 'furniture', lowCents: 2600, highCents: 14500 },
  { id: 'furn-dining-room-set-complete', section: 'Furniture', name: 'Dining Room Set (complete)', group: 'furniture', lowCents: 15600, highCents: 93400 },
  { id: 'furn-dresser-w-mirror', section: 'Furniture', name: 'Dresser w/Mirror', group: 'furniture', lowCents: 2100, highCents: 10400 },
  { id: 'furn-end-table', section: 'Furniture', name: 'End Table', group: 'furniture', lowCents: 1000, highCents: 5200 },
  { id: 'furn-folding-bed', section: 'Furniture', name: 'Folding Bed', group: 'furniture', lowCents: 2100, highCents: 6200 },
  { id: 'furn-hi-riser', section: 'Furniture', name: 'Hi Riser', group: 'furniture', lowCents: 3600, highCents: 7800 },
  { id: 'furn-high-chair', section: 'Furniture', name: 'High Chair', group: 'furniture', lowCents: 1000, highCents: 5200 },
  { id: 'furn-kitchen-cabinet', section: 'Furniture', name: 'Kitchen Cabinet', group: 'furniture', lowCents: 2600, highCents: 7800 },
  { id: 'furn-kitchen-chair', section: 'Furniture', name: 'Kitchen Chair', group: 'furniture', lowCents: 300, highCents: 1000 },
  { id: 'furn-kitchen-set', section: 'Furniture', name: 'Kitchen Set', group: 'furniture', lowCents: 3600, highCents: 17600 },
  { id: 'furn-mattress-double', section: 'Furniture', name: 'Mattress (double)', group: 'furniture', lowCents: 1300, highCents: 7800 },
  { id: 'furn-mattress-single', section: 'Furniture', name: 'Mattress (single)', group: 'furniture', lowCents: 1600, highCents: 3600 },
  { id: 'furn-playpen', section: 'Furniture', name: 'Playpen', group: 'furniture', lowCents: 400, highCents: 3100 },
  { id: 'furn-rugs', section: 'Furniture', name: 'Rugs', group: 'furniture', lowCents: 2100, highCents: 9300 },
  { id: 'furn-secretary', section: 'Furniture', name: 'Secretary', group: 'furniture', lowCents: 5200, highCents: 14500 },
  { id: 'furn-sleeper-sofa-with-mattress', section: 'Furniture', name: 'Sleeper Sofa (with mattress)', group: 'furniture', lowCents: 8800, highCents: 31100 },
  { id: 'furn-sofa', section: 'Furniture', name: 'Sofa', group: 'furniture', lowCents: 3600, highCents: 20700 },
  { id: 'furn-trunk', section: 'Furniture', name: 'Trunk', group: 'furniture', lowCents: 500, highCents: 7300 },
  { id: 'furn-wardrobe', section: 'Furniture', name: 'Wardrobe', group: 'furniture', lowCents: 2100, highCents: 10400 },
  { id: 'home-bakeware', section: 'Household Goods', name: 'Bakeware', group: 'household', lowCents: 100, highCents: 300 },
  { id: 'home-bedspread-quilt', section: 'Household Goods', name: 'Bedspread/Quilt', group: 'household', lowCents: 300, highCents: 2500 },
  { id: 'home-blanket', section: 'Household Goods', name: 'Blanket', group: 'household', lowCents: 300, highCents: 1600 },
  { id: 'home-chair-sofa-cover', section: 'Household Goods', name: 'Chair/Sofa Cover', group: 'household', lowCents: 1600, highCents: 3600 },
  { id: 'home-coffeemaker', section: 'Household Goods', name: 'Coffeemaker', group: 'household', lowCents: 400, highCents: 1600 },
  { id: 'home-curtains', section: 'Household Goods', name: 'Curtains', group: 'household', lowCents: 200, highCents: 1200 },
  { id: 'home-drapes', section: 'Household Goods', name: 'Drapes', group: 'household', lowCents: 700, highCents: 4100 },
  { id: 'home-fireplace-set', section: 'Household Goods', name: 'Fireplace Set', group: 'household', lowCents: 2100, highCents: 8300 },
  { id: 'home-floor-lamp', section: 'Household Goods', name: 'Floor Lamp', group: 'household', lowCents: 600, highCents: 5200 },
  { id: 'home-glass-cup', section: 'Household Goods', name: 'Glass/Cup', group: 'household', lowCents: 50, highCents: 200 },
  { id: 'home-griddle', section: 'Household Goods', name: 'Griddle', group: 'household', lowCents: 400, highCents: 1200 },
  { id: 'home-kitchen-utensils', section: 'Household Goods', name: 'Kitchen Utensils', group: 'household', lowCents: 50, highCents: 200 },
  { id: 'home-lamp', section: 'Household Goods', name: 'Lamp', group: 'household', lowCents: 500, highCents: 7800 },
  { id: 'home-mixer-blender', section: 'Household Goods', name: 'Mixer/Blender', group: 'household', lowCents: 500, highCents: 2100 },
  { id: 'home-picture-painting', section: 'Household Goods', name: 'Picture/Painting', group: 'household', lowCents: 500, highCents: 20700 },
  { id: 'home-pillow', section: 'Household Goods', name: 'Pillow', group: 'household', lowCents: 200, highCents: 800 },
  { id: 'home-plate', section: 'Household Goods', name: 'Plate', group: 'household', lowCents: 50, highCents: 300 },
  { id: 'home-pot-pan', section: 'Household Goods', name: 'Pot/Pan', group: 'household', lowCents: 100, highCents: 300 },
  { id: 'home-sheets', section: 'Household Goods', name: 'Sheets', group: 'household', lowCents: 200, highCents: 800 },
  { id: 'home-throw-rug', section: 'Household Goods', name: 'Throw Rug', group: 'household', lowCents: 200, highCents: 1200 },
  { id: 'home-towel', section: 'Household Goods', name: 'Towel', group: 'household', lowCents: 50, highCents: 400 },
  { id: 'men-jacket', section: 'Men\'s Clothing', name: 'Jacket', group: 'clothing', lowCents: 800, highCents: 2600 },
  { id: 'men-overcoat', section: 'Men\'s Clothing', name: 'Overcoat', group: 'clothing', lowCents: 1600, highCents: 6200 },
  { id: 'men-pajamas', section: 'Men\'s Clothing', name: 'Pajamas', group: 'clothing', lowCents: 200, highCents: 800 },
  { id: 'men-raincoat', section: 'Men\'s Clothing', name: 'Raincoat', group: 'clothing', lowCents: 500, highCents: 2100 },
  { id: 'men-shirt', section: 'Men\'s Clothing', name: 'Shirt', group: 'clothing', lowCents: 300, highCents: 1200 },
  { id: 'men-shoes', section: 'Men\'s Clothing', name: 'Shoes', group: 'clothing', lowCents: 400, highCents: 2600 },
  { id: 'men-shorts', section: 'Men\'s Clothing', name: 'Shorts', group: 'clothing', lowCents: 400, highCents: 1000 },
  { id: 'men-slacks', section: 'Men\'s Clothing', name: 'Slacks', group: 'clothing', lowCents: 500, highCents: 1200 },
  { id: 'men-suit', section: 'Men\'s Clothing', name: 'Suit', group: 'clothing', lowCents: 1600, highCents: 6200 },
  { id: 'men-sweater', section: 'Men\'s Clothing', name: 'Sweater', group: 'clothing', lowCents: 300, highCents: 1200 },
  { id: 'men-swim-trunks', section: 'Men\'s Clothing', name: 'Swim Trunks', group: 'clothing', lowCents: 300, highCents: 800 },
  { id: 'men-tuxedo', section: 'Men\'s Clothing', name: 'Tuxedo', group: 'clothing', lowCents: 1000, highCents: 6200 },
  { id: 'men-undershirt', section: 'Men\'s Clothing', name: 'Undershirt', group: 'clothing', lowCents: 100, highCents: 300 },
  { id: 'men-undershorts', section: 'Men\'s Clothing', name: 'Undershorts', group: 'clothing', lowCents: 100, highCents: 300 },
  { id: 'misc-answering-machine', section: 'Miscellaneous', name: 'Answering Machine', group: 'electronics', lowCents: 1000, highCents: 3100 },
  { id: 'misc-bicycle', section: 'Miscellaneous', name: 'Bicycle', group: 'sports', lowCents: 500, highCents: 8300 },
  { id: 'misc-board-game', section: 'Miscellaneous', name: 'Board Game', group: 'toys', lowCents: 100, highCents: 300 },
  { id: 'misc-book-hardback', section: 'Miscellaneous', name: 'Book (hardback)', group: 'books', lowCents: 100, highCents: 300 },
  { id: 'misc-book-paperback', section: 'Miscellaneous', name: 'Book (paperback)', group: 'books', lowCents: 100, highCents: 200 },
  { id: 'misc-carriage', section: 'Miscellaneous', name: 'Carriage', group: 'toys', lowCents: 500, highCents: 10000 },
  { id: 'misc-cd', section: 'Miscellaneous', name: 'CD', group: 'books', lowCents: 200, highCents: 500 },
  { id: 'misc-cell-phone', section: 'Miscellaneous', name: 'Cell Phone', group: 'electronics', lowCents: 2500, highCents: 10000 },
  { id: 'misc-computer-monitor', section: 'Miscellaneous', name: 'Computer Monitor', group: 'electronics', lowCents: 500, highCents: 5100 },
  { id: 'misc-computer-printer', section: 'Miscellaneous', name: 'Computer Printer', group: 'electronics', lowCents: 500, highCents: 15500 },
  { id: 'misc-computer-system', section: 'Miscellaneous', name: 'Computer System', group: 'electronics', lowCents: 10400, highCents: 41500 },
  { id: 'misc-copier', section: 'Miscellaneous', name: 'Copier', group: 'electronics', lowCents: 4100, highCents: 20700 },
  { id: 'misc-dvd', section: 'Miscellaneous', name: 'DVD', group: 'books', lowCents: 200, highCents: 500 },
  { id: 'misc-dvd-player-vcr', section: 'Miscellaneous', name: 'DVD Player/VCR', group: 'electronics', lowCents: 800, highCents: 1600 },
  { id: 'misc-edger', section: 'Miscellaneous', name: 'Edger', group: 'tools', lowCents: 500, highCents: 2600 },
  { id: 'misc-ereader', section: 'Miscellaneous', name: 'eReader', group: 'electronics', lowCents: 1000, highCents: 5000 },
  { id: 'misc-golf-club-individual', section: 'Miscellaneous', name: 'Golf Club (individual)', group: 'sports', lowCents: 200, highCents: 2600 },
  { id: 'misc-ice-skates', section: 'Miscellaneous', name: 'Ice Skates', group: 'sports', lowCents: 300, highCents: 1600 },
  { id: 'misc-luggage', section: 'Miscellaneous', name: 'Luggage', group: 'household', lowCents: 500, highCents: 1600 },
  { id: 'misc-mower', section: 'Miscellaneous', name: 'Mower', group: 'tools', lowCents: 2600, highCents: 10400 },
  { id: 'misc-mower-riding', section: 'Miscellaneous', name: 'Mower (riding)', group: 'tools', lowCents: 10400, highCents: 31100 },
  { id: 'misc-radio', section: 'Miscellaneous', name: 'Radio', group: 'electronics', lowCents: 800, highCents: 5200 },
  { id: 'misc-roller-blades', section: 'Miscellaneous', name: 'Roller Blades', group: 'sports', lowCents: 300, highCents: 1600 },
  { id: 'misc-sewing-machine', section: 'Miscellaneous', name: 'Sewing Machine', group: 'appliances', lowCents: 1500, highCents: 8800 },
  { id: 'misc-stereo', section: 'Miscellaneous', name: 'Stereo', group: 'electronics', lowCents: 1600, highCents: 7800 },
  { id: 'misc-stuffed-animal', section: 'Miscellaneous', name: 'Stuffed Animal', group: 'toys', lowCents: 50, highCents: 100 },
  { id: 'misc-tablet', section: 'Miscellaneous', name: 'Tablet', group: 'electronics', lowCents: 2500, highCents: 15000 },
  { id: 'misc-tennis-racket', section: 'Miscellaneous', name: 'Tennis Racket', group: 'sports', lowCents: 200, highCents: 500 },
  { id: 'misc-typewriter', section: 'Miscellaneous', name: 'Typewriter', group: 'electronics', lowCents: 500, highCents: 2600 },
  { id: 'misc-umbrella', section: 'Miscellaneous', name: 'Umbrella', group: 'household', lowCents: 200, highCents: 600 },
  { id: 'misc-vacuum-cleaner', section: 'Miscellaneous', name: 'Vacuum Cleaner', group: 'appliances', lowCents: 1600, highCents: 6700 },
  { id: 'women-bathing-suit', section: 'Women\'s Clothing', name: 'Bathing Suit', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'women-bathrobe', section: 'Women\'s Clothing', name: 'Bathrobe', group: 'clothing', lowCents: 300, highCents: 1200 },
  { id: 'women-blouse', section: 'Women\'s Clothing', name: 'Blouse', group: 'clothing', lowCents: 300, highCents: 1200 },
  { id: 'women-boots', section: 'Women\'s Clothing', name: 'Boots', group: 'clothing', lowCents: 200, highCents: 500 },
  { id: 'women-bra', section: 'Women\'s Clothing', name: 'Bra', group: 'clothing', lowCents: 100, highCents: 300 },
  { id: 'women-coat', section: 'Women\'s Clothing', name: 'Coat', group: 'clothing', lowCents: 1000, highCents: 4100 },
  { id: 'women-dress', section: 'Women\'s Clothing', name: 'Dress', group: 'clothing', lowCents: 400, highCents: 2000 },
  { id: 'women-evening-dress', section: 'Women\'s Clothing', name: 'Evening Dress', group: 'clothing', lowCents: 1000, highCents: 6200 },
  { id: 'women-foundation-garment', section: 'Women\'s Clothing', name: 'Foundation Garment', group: 'clothing', lowCents: 300, highCents: 800 },
  { id: 'women-fur-coat', section: 'Women\'s Clothing', name: 'Fur Coat', group: 'clothing', lowCents: 2600, highCents: 41500 },
  { id: 'women-fur-hat', section: 'Women\'s Clothing', name: 'Fur Hat', group: 'clothing', lowCents: 700, highCents: 1600 },
  { id: 'women-handbag', section: 'Women\'s Clothing', name: 'Handbag', group: 'clothing', lowCents: 200, highCents: 2100 },
  { id: 'women-hat', section: 'Women\'s Clothing', name: 'Hat', group: 'clothing', lowCents: 100, highCents: 800 },
  { id: 'women-jacket', section: 'Women\'s Clothing', name: 'Jacket', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'women-nightgown', section: 'Women\'s Clothing', name: 'Nightgown', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'women-pants-suit', section: 'Women\'s Clothing', name: 'Pants Suit', group: 'clothing', lowCents: 700, highCents: 2600 },
  { id: 'women-shoes', section: 'Women\'s Clothing', name: 'Shoes', group: 'clothing', lowCents: 200, highCents: 2600 },
  { id: 'women-skirt', section: 'Women\'s Clothing', name: 'Skirt', group: 'clothing', lowCents: 300, highCents: 800 },
  { id: 'women-slacks', section: 'Women\'s Clothing', name: 'Slacks', group: 'clothing', lowCents: 400, highCents: 1200 },
  { id: 'women-slip', section: 'Women\'s Clothing', name: 'Slip', group: 'clothing', lowCents: 100, highCents: 600 },
  { id: 'women-socks', section: 'Women\'s Clothing', name: 'Socks', group: 'clothing', lowCents: 50, highCents: 100 },
  { id: 'women-suit', section: 'Women\'s Clothing', name: 'Suit', group: 'clothing', lowCents: 600, highCents: 2600 },
  { id: 'women-sweater', section: 'Women\'s Clothing', name: 'Sweater', group: 'clothing', lowCents: 400, highCents: 1600 },
];

const BY_ID = new Map(GUIDE_ITEMS.map((item) => [item.id, item]));

export function guideItem(id: string | null | undefined): GuideItem | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

/**
 * What to call a guide item on a record: "Men's shirt", not "Shirt".
 *
 * The guide lists a shirt three times, under men's, women's and children's
 * clothing, at three different ranges. A Section A line or a statement that
 * just says "Shirt" loses which one was valued, so clothing carries its
 * section. Everything else reads fine on its own ("Sofa", "Microwave").
 */
export function guideLabel(item: GuideItem): string {
  const m = item.section.match(/^(.*)\s+Clothing$/);
  return m ? `${m[1]} ${item.name.toLowerCase()}` : item.name;
}

/** The sections in the order the guide prints them. */
export const GUIDE_SECTIONS: readonly string[] = [...new Set(GUIDE_ITEMS.map((item) => item.section))];
