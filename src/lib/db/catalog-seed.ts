import type { DiscoveryCard, FeatureFlag, GiftCategory } from "@/types/domain";

export const SEED_GIFT_CATEGORIES: GiftCategory[] = [
  { id: "10000000-0000-4000-8000-000000000001", name: "Technology & Gadgets", description: "Smart accessories, audio gear, desk upgrades & everyday tech", icon: "cpu", image_url: null, active: true, sort_order: 1 },
  { id: "10000000-0000-4000-8000-000000000002", name: "Books & Reading", description: "Fiction, design books, biographies & cosy reading companions", icon: "book-open", image_url: null, active: true, sort_order: 2 },
  { id: "10000000-0000-4000-8000-000000000003", name: "Coffee & Tea", description: "Single-origin beans, matcha sets, thermal mugs & brewing gear", icon: "coffee", image_url: null, active: true, sort_order: 3 },
  { id: "10000000-0000-4000-8000-000000000004", name: "Fashion & Accessories", description: "Minimalist scarves, watches, totes & everyday style staples", icon: "shirt", image_url: null, active: true, sort_order: 4 },
  { id: "10000000-0000-4000-8000-000000000005", name: "Travel & Adventure", description: "Packing cubes, passport sleeves, weekenders & travel journals", icon: "compass", image_url: null, active: true, sort_order: 5 },
  { id: "10000000-0000-4000-8000-000000000006", name: "Sports & Fitness", description: "Recovery tools, gym bottles, yoga gear & activewear essentials", icon: "dumbbell", image_url: null, active: true, sort_order: 6 },
  { id: "10000000-0000-4000-8000-000000000007", name: "Gaming", description: "Desk mats, controller stands, indie gift cards & cosy board games", icon: "gamepad-2", image_url: null, active: true, sort_order: 7 },
  { id: "10000000-0000-4000-8000-000000000008", name: "Home & Decor", description: "Scented candles, ceramic mugs, throws & warm ambient lamps", icon: "home", image_url: null, active: true, sort_order: 8 },
  { id: "10000000-0000-4000-8000-000000000009", name: "Art & Creativity", description: "Sketchbooks, watercolour sets, craft kits & studio prints", icon: "palette", image_url: null, active: true, sort_order: 9 },
  { id: "10000000-0000-4000-8000-000000000010", name: "Stationery", description: "Fountain pens, leather notebooks, planners & desk organisers", icon: "pen-tool", image_url: null, active: true, sort_order: 10 },
  { id: "10000000-0000-4000-8000-000000000011", name: "Plants & Botanicals", description: "Easy-care houseplants, planters & herb-growing kits", icon: "sprout", image_url: null, active: true, sort_order: 11 },
  { id: "10000000-0000-4000-8000-000000000012", name: "Food & Chocolates", description: "Artisan chocolate, spice blends, gourmet snacks & snack boxes", icon: "utensils", image_url: null, active: true, sort_order: 12 },
  { id: "10000000-0000-4000-8000-000000000013", name: "Fragrances", description: "Discovery scent sets, roll-on perfumes & home diffusers", icon: "sparkles", image_url: null, active: true, sort_order: 13 },
  { id: "10000000-0000-4000-8000-000000000014", name: "Personal Care & Wellness", description: "Skincare minis, silk sleep masks, bath soaks & self-care kits", icon: "heart", image_url: null, active: true, sort_order: 14 },
  { id: "10000000-0000-4000-8000-000000000015", name: "Experiences", description: "Workshop vouchers, dining passes, concerts & cinema tickets", icon: "ticket", image_url: null, active: true, sort_order: 15 },
  { id: "10000000-0000-4000-8000-000000000016", name: "Music & Audio", description: "Vinyl records, portable speakers & playlists on physical keepsakes", icon: "music", image_url: null, active: true, sort_order: 16 },
  { id: "10000000-0000-4000-8000-000000000017", name: "Photography", description: "Instant film packs, camera straps & photo coffee-table books", icon: "camera", image_url: null, active: true, sort_order: 17 },
  { id: "10000000-0000-4000-8000-000000000018", name: "Collectibles", description: "Limited figurines, enamel pins, vintage posters & niche curios", icon: "gem", image_url: null, active: true, sort_order: 18 },
];

export const SEED_DISCOVERY_CARDS: DiscoveryCard[] = [
  { id: "20000000-0000-4000-8000-000000000001", category_id: "10000000-0000-4000-8000-000000000001", title: "Minimalist Desk Tech", description: "Magnetic chargers, sleek cable organisers, and quiet mechanical accessories.", image_url: null, active: true, sort_order: 1 },
  { id: "20000000-0000-4000-8000-000000000002", category_id: "10000000-0000-4000-8000-000000000003", title: "Artisan Coffee Rituals", description: "Single-origin specialty roast beans, pour-over drippers, or insulated tumblers.", image_url: null, active: true, sort_order: 2 },
  { id: "20000000-0000-4000-8000-000000000003", category_id: "10000000-0000-4000-8000-000000000002", title: "Page-Turning Reads", description: "Award-winning fiction, thoughtful essays, or a bookstore voucher for my TBR pile.", image_url: null, active: true, sort_order: 3 },
  { id: "20000000-0000-4000-8000-000000000004", category_id: "10000000-0000-4000-8000-000000000008", title: "Warm Cosy Home Vibes", description: "Hand-poured soy candles, textured throws, and soft ambient table lamps.", image_url: null, active: true, sort_order: 4 },
  { id: "20000000-0000-4000-8000-000000000005", category_id: "10000000-0000-4000-8000-000000000005", title: "Weekend Escape Gear", description: "Smart packing cubes, leather luggage tags, and compact travel organisers.", image_url: null, active: true, sort_order: 5 },
  { id: "20000000-0000-4000-8000-000000000006", category_id: "10000000-0000-4000-8000-000000000012", title: "Gourmet Treats & Chocolate", description: "Single-origin dark chocolate, artisanal spice jars, or curated tasting boxes.", image_url: null, active: true, sort_order: 6 },
  { id: "20000000-0000-4000-8000-000000000007", category_id: "10000000-0000-4000-8000-000000000014", title: "Slow Evening Self-Care", description: "Botanical hand creams, silk eye masks, and calming aromatherapy sets.", image_url: null, active: true, sort_order: 7 },
  { id: "20000000-0000-4000-8000-000000000008", category_id: "10000000-0000-4000-8000-000000000015", title: "Memorable Experiences", description: "Pottery workshops, live music tickets, coffee tastings, or dinner experiences.", image_url: null, active: true, sort_order: 8 },
  { id: "20000000-0000-4000-8000-000000000009", category_id: "10000000-0000-4000-8000-000000000009", title: "Creative Studio Tools", description: "Heavyweight sketchbooks, brush pens, pottery kits, and expressive art prints.", image_url: null, active: true, sort_order: 9 },
  { id: "20000000-0000-4000-8000-000000000010", category_id: "10000000-0000-4000-8000-000000000010", title: "Elevated Stationery", description: "Fountain pens, dot-grid linen notebooks, and refined desk trays.", image_url: null, active: true, sort_order: 10 },
  { id: "20000000-0000-4000-8000-000000000011", category_id: "10000000-0000-4000-8000-000000000006", title: "Active & Outdoors", description: "Insulated steel bottles, massage balls, running accessories, and yoga straps.", image_url: null, active: true, sort_order: 11 },
  { id: "20000000-0000-4000-8000-000000000012", category_id: "10000000-0000-4000-8000-000000000007", title: "Play & Board Games", description: "Strategy tabletop games, cosy Switch/Steam vouchers, or custom desk mats.", image_url: null, active: true, sort_order: 12 },
  { id: "20000000-0000-4000-8000-000000000013", category_id: "10000000-0000-4000-8000-000000000011", title: "Indoor Greenery", description: "Low-maintenance leafy plants, stoneware pots, or windowsill herb kits.", image_url: null, active: true, sort_order: 13 },
  { id: "20000000-0000-4000-8000-000000000014", category_id: "10000000-0000-4000-8000-000000000013", title: "Signature Scents", description: "Miniature fragrance discovery vials or subtle woody reed diffusers.", image_url: null, active: true, sort_order: 14 },
  { id: "20000000-0000-4000-8000-000000000015", category_id: "10000000-0000-4000-8000-000000000004", title: "Everyday Style Staples", description: "Soft knit beanies, canvas totes, sunglasses cases, and subtle jewellery.", image_url: null, active: true, sort_order: 15 },
  { id: "20000000-0000-4000-8000-000000000016", category_id: "10000000-0000-4000-8000-000000000016", title: "Music & Analog Sound", description: "Vinyl records, compact Bluetooth speakers, and concert merch.", image_url: null, active: true, sort_order: 16 },
  { id: "20000000-0000-4000-8000-000000000017", category_id: "10000000-0000-4000-8000-000000000017", title: "Capture the Moment", description: "Instant film packs, woven camera straps, and tactile photo albums.", image_url: null, active: true, sort_order: 17 },
  { id: "20000000-0000-4000-8000-000000000018", category_id: "10000000-0000-4000-8000-000000000018", title: "Curated Collectibles", description: "Design objects, enamel pins, coffee-table editions, and limited keepsakes.", image_url: null, active: true, sort_order: 18 },
];

export const SEED_FEATURE_FLAGS: FeatureFlag[] = [
  { id: "ff-1", feature_key: "secretly_yours_theme", enabled: true, configuration: { campaign: "Christmas 2026" }, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-2", feature_key: "anonymous_messaging", enabled: true, configuration: { max_messages_per_minute: 15 }, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-3", feature_key: "mystery_clues", enabled: true, configuration: { default_clue_count: 3 }, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-4", feature_key: "guess_your_santa", enabled: true, configuration: {}, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-5", feature_key: "daily_challenges", enabled: true, configuration: {}, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-6", feature_key: "gift_recommendations", enabled: true, configuration: { engine: "rule_based_v1" }, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-7", feature_key: "event_memories", enabled: true, configuration: { max_file_size_mb: 5 }, updated_at: "2026-12-01T00:00:00.000Z" },
  { id: "ff-8", feature_key: "christmas_wrapped", enabled: true, configuration: {}, updated_at: "2026-12-01T00:00:00.000Z" },
];

