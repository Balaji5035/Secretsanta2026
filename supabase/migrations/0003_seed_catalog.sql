-- ============================================================================
-- Likewise — Secretly Yours: Gift Categories, Discovery Cards & Feature Flags
-- ============================================================================

INSERT INTO public.gift_categories (id, name, description, icon, sort_order) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Technology & Gadgets', 'Smart accessories, audio gear, desk upgrades & everyday tech', 'cpu', 1),
  ('10000000-0000-4000-8000-000000000002', 'Books & Reading', 'Fiction, design books, biographies & cosy reading companions', 'book-open', 2),
  ('10000000-0000-4000-8000-000000000003', 'Coffee & Tea', 'Single-origin beans, matcha sets, thermal mugs & brewing gear', 'coffee', 3),
  ('10000000-0000-4000-8000-000000000004', 'Fashion & Accessories', 'Minimalist scarves, watches, totes & everyday style staples', 'shirt', 4),
  ('10000000-0000-4000-8000-000000000005', 'Travel & Adventure', 'Packing cubes, passport sleeves, weekenders & travel journals', 'compass', 5),
  ('10000000-0000-4000-8000-000000000006', 'Sports & Fitness', 'Recovery tools, gym bottles, yoga gear & activewear essentials', 'dumbbell', 6),
  ('10000000-0000-4000-8000-000000000007', 'Gaming', 'Desk mats, controller stands, indie gift cards & cosy board games', 'gamepad-2', 7),
  ('10000000-0000-4000-8000-000000000008', 'Home & Decor', 'Scented candles, ceramic mugs, throws & warm ambient lamps', 'home', 8),
  ('10000000-0000-4000-8000-000000000009', 'Art & Creativity', 'Sketchbooks, watercolour sets, craft kits & studio prints', 'palette', 9),
  ('10000000-0000-4000-8000-000000000010', 'Stationery', 'Fountain pens, leather notebooks, planners & desk organisers', 'pen-tool', 10),
  ('10000000-0000-4000-8000-000000000011', 'Plants & Botanicals', 'Easy-care houseplants, planters & herb-growing kits', 'sprout', 11),
  ('10000000-0000-4000-8000-000000000012', 'Food & Chocolates', 'Artisan chocolate, spice blends, gourmet snacks & snack boxes', 'utensils', 12),
  ('10000000-0000-4000-8000-000000000013', 'Fragrances', 'Discovery scent sets, roll-on perfumes & home diffusers', 'sparkles', 13),
  ('10000000-0000-4000-8000-000000000014', 'Personal Care & Wellness', 'Skincare minis, silk sleep masks, bath soaks & self-care kits', 'heart', 14),
  ('10000000-0000-4000-8000-000000000015', 'Experiences', 'Workshop vouchers, dining passes, concerts & cinema tickets', 'ticket', 15),
  ('10000000-0000-4000-8000-000000000016', 'Music & Audio', 'Vinyl records, portable speakers & playlists on physical keepsakes', 'music', 16),
  ('10000000-0000-4000-8000-000000000017', 'Photography', 'Instant film packs, camera straps & photo coffee-table books', 'camera', 17),
  ('10000000-0000-4000-8000-000000000018', 'Collectibles', 'Limited figurines, enamel pins, vintage posters & niche curios', 'gem', 18)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.discovery_cards (id, category_id, title, description, sort_order) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Minimalist Desk Tech', 'Magnetic chargers, sleek cable organisers, and quiet mechanical accessories.', 1),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'Artisan Coffee Rituals', 'Single-origin specialty roast beans, pour-over drippers, or insulated travel tumblers.', 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Page-Turning Reads', 'Award-winning fiction, thoughtful essays, or a bookstore voucher for my TBR pile.', 3),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000008', 'Warm Cosy Home Vibes', 'Hand-poured soy candles, textured throws, and soft ambient table lamps.', 4),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', 'Weekend Escape Gear', 'Smart packing cubes, leather luggage tags, and compact travel organisers.', 5),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000012', 'Gourmet Treats & Chocolate', 'Single-origin dark chocolate, artisanal spice jars, or curated tasting boxes.', 6),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000014', 'Slow Evening Self-Care', 'Botanical hand creams, silk eye masks, and calming aromatherapy sets.', 7),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000015', 'Memorable Experiences', 'Pottery workshops, live music tickets, coffee tastings, or dinner experiences.', 8),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000009', 'Creative Studio Tools', 'Heavyweight sketchbooks, brush pens, pottery kits, and expressive art prints.', 9),
  ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000010', 'Elevated Stationery', 'Fountain pens, dot-grid linen notebooks, and refined desk trays.', 10),
  ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000006', 'Active & Outdoors', 'Insulated steel bottles, massage balls, running accessories, and yoga straps.', 11),
  ('20000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000007', 'Play & Board Games', 'Strategy tabletop games, cosy Switch/Steam vouchers, or custom desk mats.', 12),
  ('20000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000011', 'Indoor Greenery', 'Low-maintenance leafy plants, stoneware pots, or windowsill herb kits.', 13),
  ('20000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000013', 'Signature Scents', 'Miniature fragrance discovery vials or subtle woody reed diffusers.', 14),
  ('20000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000004', 'Everyday Style Staples', 'Soft knit beanies, canvas totes, sunglasses cases, and subtle jewellery.', 15),
  ('20000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000016', 'Music & Analog Sound', 'Vinyl records, compact Bluetooth speakers, and concert merch.', 16),
  ('20000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000017', 'Capture the Moment', 'Instant film packs, woven camera straps, and tactile photo albums.', 17),
  ('20000000-0000-4000-8000-000000000018', '10000000-0000-4000-8000-000000000018', 'Curated Collectibles', 'Design objects, enamel pins, coffee-table editions, and limited keepsakes.', 18)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.feature_flags (feature_key, enabled, configuration) VALUES
  ('secretly_yours_theme', TRUE, '{"campaign": "Christmas 2026"}'::jsonb),
  ('anonymous_messaging', TRUE, '{"max_messages_per_minute": 15}'::jsonb),
  ('mystery_clues', TRUE, '{"default_clue_count": 3}'::jsonb),
  ('guess_your_santa', TRUE, '{}'::jsonb),
  ('daily_challenges', TRUE, '{}'::jsonb),
  ('gift_recommendations', TRUE, '{"engine": "rule_based_v1"}'::jsonb),
  ('event_memories', TRUE, '{"max_file_size_mb": 5}'::jsonb),
  ('christmas_wrapped', TRUE, '{}'::jsonb)
ON CONFLICT (feature_key) DO NOTHING;

