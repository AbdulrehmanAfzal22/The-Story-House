const fragranceFamilies = ['Woods & Spice', 'Floral', 'Citrus', 'Gourmand', 'Evening'];

const products = [
  ['sunlit-memories', 'Sunlit Memories', 'Citrus', 'Golden light and citrus in the Sunlit Memories campaign.'],
  ['velvet-nights', 'Velvet Nights', 'Evening', 'Deep plum colours and warm shadow in the Velvet Nights campaign.'],
  ['secret-garden', 'Secret Garden', 'Floral', 'White blossoms and fresh greenery frame Secret Garden.'],
  ['legacy', 'Legacy', 'Woods & Spice', 'The Legacy bottle, photographed against warm wood.'],
  ['vanilla-twilight', 'Vanilla Twilight', 'Gourmand', 'Vanilla pods and cream tones frame Vanilla Twilight.'],
  ['midnight', 'Midnight', 'Evening', 'The Midnight bottle under a single beam of light.'],
  ['his-story', 'His Story', 'Woods & Spice', 'Dark wood and citrus colours in the His Story campaign.'],
  ['her-story', 'Her Story', 'Floral', 'Pink roses frame the Her Story bottle.'],
  ['royal-memories', 'Royal Memories', 'Woods & Spice', 'Royal Memories, photographed with woods and warm spices.'],
  ['souvenir', 'Souvenir', 'Woods & Spice', 'Souvenir, framed by woods and a blue palette.'],
  ['majlis', 'Majlis', 'Woods & Spice', 'A warm amber setting for the Majlis bottle.'],
  ['layali', 'Layali', 'Evening', 'The Layali bottle set against deep midnight blue.'],
  ['fleur', 'Fleur', 'Floral', 'Fleur among white flowers and bright citrus colours.'],
].map(([id, name, category, description], index) => ({
  id, name, category, description, featured: index < 6,
}));

function fragranceImage(id, alternate = false) {
  return `assets/fragrances/${id}-${alternate ? 2 : 1}.webp`;
}
