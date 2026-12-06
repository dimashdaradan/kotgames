/* ============ Creative catalog — part 1 (data: "name|minecraft:id") ============ */
'use strict';
const CATALOG_P1 = `
Камень|minecraft:stone
Гранит|minecraft:granite
Полированный гранит|minecraft:polished_granite
Диорит|minecraft:diorite
Полированный диорит|minecraft:polished_diorite
Андезит|minecraft:andesite
Полированный андезит|minecraft:polished_andesite
Глубинный сланец|minecraft:deepslate
Колотый глубинный сланец|minecraft:cobbled_deepslate
Полированный глубинный сланец|minecraft:polished_deepslate
Кальцит|minecraft:calcite
Туф|minecraft:tuff
Туфовая плита|minecraft:tuff_slab
Туфовые ступеньки|minecraft:tuff_stairs
Туфовая ограда|minecraft:tuff_wall
Резной туф|minecraft:chiseled_tuff
Полированный туф|minecraft:polished_tuff
Плита из полированного туфа|minecraft:polished_tuff_slab
Ступеньки из полированного туфа|minecraft:polished_tuff_stairs
Ограда из полированного туфа|minecraft:polished_tuff_wall
Туфовые кирпичи|minecraft:tuff_bricks
Плита из туфового кирпича|minecraft:tuff_brick_slab
Ступеньки из туфового кирпича|minecraft:tuff_brick_stairs
Ограда из туфового кирпича|minecraft:tuff_brick_wall
Резные туфовые кирпичи|minecraft:chiseled_tuff_bricks
Сера|minecraft:sulfur
Активная сера|minecraft:potent_sulfur
Серная плита|minecraft:sulfur_slab
Серные ступеньки|minecraft:sulfur_stairs
Серная ограда|minecraft:sulfur_wall
Полированная сера|minecraft:polished_sulfur
Плита из полированной серы|minecraft:polished_sulfur_slab
Ступеньки из полированной серы|minecraft:polished_sulfur_stairs
Ограда из полированной серы|minecraft:polished_sulfur_wall
Серные кирпичи|minecraft:sulfur_bricks
Плита из серного кирпича|minecraft:sulfur_brick_slab
Ступеньки из серного кирпича|minecraft:sulfur_brick_stairs
Ограда из серного кирпича|minecraft:sulfur_brick_wall
Резная сера|minecraft:chiseled_sulfur
Киноварь|minecraft:cinnabar
Киноварная плита|minecraft:cinnabar_slab
Киноварные ступеньки|minecraft:cinnabar_stairs
Киноварная ограда|minecraft:cinnabar_wall
Полированная киноварь|minecraft:polished_cinnabar
Плита из полированной киновари|minecraft:polished_cinnabar_slab
Ступеньки из полированной киновари|minecraft:polished_cinnabar_stairs
Ограда из полированной киновари|minecraft:polished_cinnabar_wall
Киноварные кирпичи|minecraft:cinnabar_bricks
Плита из киноварного кирпича|minecraft:cinnabar_brick_slab
Ступеньки из киноварного кирпича|minecraft:cinnabar_brick_stairs
Ограда из киноварного кирпича|minecraft:cinnabar_brick_wall
Резная киноварь|minecraft:chiseled_cinnabar
Натёчный камень|minecraft:dripstone_block
Дёрн|minecraft:grass_block
Земля|minecraft:dirt
Каменистая земля|minecraft:coarse_dirt
Подзол|minecraft:podzol
Корнистая земля|minecraft:rooted_dirt
Грязь|minecraft:mud
Багровый нилий|minecraft:crimson_nylium
Искажённый нилий|minecraft:warped_nylium
Булыжник|minecraft:cobblestone
Дубовые доски|minecraft:oak_planks
Еловые доски|minecraft:spruce_planks
Берёзовые доски|minecraft:birch_planks
Доски из джунглевого дерева|minecraft:jungle_planks
Акациевые доски|minecraft:acacia_planks
Вишнёвые доски|minecraft:cherry_planks
Доски из тёмного дуба|minecraft:dark_oak_planks
Доски из бледного дуба|minecraft:pale_oak_planks
Мангровые доски|minecraft:mangrove_planks
Тополевые доски|minecraft:poplar_planks
Бамбуковые доски|minecraft:bamboo_planks
Багровые доски|minecraft:crimson_planks
Искажённые доски|minecraft:warped_planks
Бамбуковая мозаика|minecraft:bamboo_mosaic
Саженец дуба|minecraft:oak_sapling
Саженец ели|minecraft:spruce_sapling
Саженец берёзы|minecraft:birch_sapling
Саженец джунглевого дерева|minecraft:jungle_sapling
Саженец акации|minecraft:acacia_sapling
Саженец вишни|minecraft:cherry_sapling
Саженец тёмного дуба|minecraft:dark_oak_sapling
Саженец бледного дуба|minecraft:pale_oak_sapling
Мангровый отросток|minecraft:mangrove_propagule
Саженец тополя|minecraft:poplar_sapling
Бедрок|minecraft:bedrock
Песок|minecraft:sand
Подозрительный песок|minecraft:suspicious_sand
Подозрительный гравий|minecraft:suspicious_gravel
Красный песок|minecraft:red_sand
Гравий|minecraft:gravel
Угольная руда|minecraft:coal_ore
Глубинносланцевая угольная руда|minecraft:deepslate_coal_ore
Железная руда|minecraft:iron_ore
Глубинносланцевая железная руда|minecraft:deepslate_iron_ore
Медная руда|minecraft:copper_ore
Глубинносланцевая медная руда|minecraft:deepslate_copper_ore
Золотая руда|minecraft:gold_ore
Глубинносланцевая золотая руда|minecraft:deepslate_gold_ore
Редстоуновая руда|minecraft:redstone_ore
Глубинносланцевая редстоуновая руда|minecraft:deepslate_redstone_ore
Изумрудная руда|minecraft:emerald_ore
Глубинносланцевая изумрудная руда|minecraft:deepslate_emerald_ore
Лазуритовая руда|minecraft:lapis_ore
Глубинносланцевая лазуритовая руда|minecraft:deepslate_lapis_ore
Алмазная руда|minecraft:diamond_ore
Глубинносланцевая алмазная руда|minecraft:deepslate_diamond_ore
Незерская золотая руда|minecraft:nether_gold_ore
Руда незерского кварца|minecraft:nether_quartz_ore
Древние обломки|minecraft:ancient_debris
Угольный блок|minecraft:coal_block
Блок рудного железа|minecraft:raw_iron_block
Блок рудной меди|minecraft:raw_copper_block
Блок рудного золота|minecraft:raw_gold_block
Навершие булавы|minecraft:heavy_core
Аметистовый блок|minecraft:amethyst_block
Цветущий аметист|minecraft:budding_amethyst
Железный блок|minecraft:iron_block
Медный блок|minecraft:copper_block
Потемневший медный блок|minecraft:exposed_copper
Состаренный медный блок|minecraft:weathered_copper
Окисленный медный блок|minecraft:oxidized_copper
Вощёный медный блок|minecraft:waxed_copper_block
Вощёный потемневший медный блок|minecraft:waxed_exposed_copper
Вощёный состаренный медный блок|minecraft:waxed_weathered_copper
Вощёный окисленный медный блок|minecraft:waxed_oxidized_copper
Золотой блок|minecraft:gold_block
Алмазный блок|minecraft:diamond_block
Незеритовый блок|minecraft:netherite_block
Точёный медный блок|minecraft:chiseled_copper
Потемневший точёный медный блок|minecraft:exposed_chiseled_copper
Состаренный точёный медный блок|minecraft:weathered_chiseled_copper
Окисленный точёный медный блок|minecraft:oxidized_chiseled_copper
Вощёный точёный медный блок|minecraft:waxed_chiseled_copper
Вощёный потемневший точёный медный блок|minecraft:waxed_exposed_chiseled_copper
Вощёный состаренный точёный медный блок|minecraft:waxed_weathered_chiseled_copper
Вощёный окисленный точёный медный блок|minecraft:waxed_oxidized_chiseled_copper
Резной медный блок|minecraft:cut_copper
Потемневший резной медный блок|minecraft:exposed_cut_copper
Состаренный резной медный блок|minecraft:weathered_cut_copper
Окисленный резной медный блок|minecraft:oxidized_cut_copper
Вощёный резной медный блок|minecraft:waxed_cut_copper
Вощёный потемневший резной медный блок|minecraft:waxed_exposed_cut_copper
Вощёный состаренный резной медный блок|minecraft:waxed_weathered_cut_copper
Вощёный окисленный резной медный блок|minecraft:waxed_oxidized_cut_copper
Резные медные ступеньки|minecraft:cut_copper_stairs
Потемневшие резные медные ступеньки|minecraft:exposed_cut_copper_stairs
Состаренные резные медные ступеньки|minecraft:weathered_cut_copper_stairs
Окисленные резные медные ступеньки|minecraft:oxidized_cut_copper_stairs
Вощёные резные медные ступеньки|minecraft:waxed_cut_copper_stairs
Вощёные потемневшие резные медные ступеньки|minecraft:waxed_exposed_cut_copper_stairs
Вощёные состаренные резные медные ступеньки|minecraft:waxed_weathered_cut_copper_stairs
Вощёные окисленные резные медные ступеньки|minecraft:waxed_oxidized_cut_copper_stairs
Резная медная плита|minecraft:cut_copper_slab
Потемневшая резная медная плита|minecraft:exposed_cut_copper_slab
Состаренная резная медная плита|minecraft:weathered_cut_copper_slab
Окисленная резная медная плита|minecraft:oxidized_cut_copper_slab
Вощёная резная медная плита|minecraft:waxed_cut_copper_slab
Вощёная потемневшая резная медная плита|minecraft:waxed_exposed_cut_copper_slab
Вощёная состаренная резная медная плита|minecraft:waxed_weathered_cut_copper_slab
Вощёная окисленная резная медная плита|minecraft:waxed_oxidized_cut_copper_slab
Дубовое бревно|minecraft:oak_log
Еловое бревно|minecraft:spruce_log
Берёзовое бревно|minecraft:birch_log
Бревно джунглевого дерева|minecraft:jungle_log
Акациевое бревно|minecraft:acacia_log
Вишнёвое бревно|minecraft:cherry_log
Бревно бледного дуба|minecraft:pale_oak_log
Бревно тёмного дуба|minecraft:dark_oak_log
Мангровое бревно|minecraft:mangrove_log
Тополевое бревно|minecraft:poplar_log
Мангровые корни|minecraft:mangrove_roots
Грязные мангровые корни|minecraft:muddy_mangrove_roots
Багровая ножка|minecraft:crimson_stem
Искажённая ножка|minecraft:warped_stem
Блок бамбука|minecraft:bamboo_block
Обтёсанное дубовое бревно|minecraft:stripped_oak_log
Обтёсанное еловое бревно|minecraft:stripped_spruce_log
Обтёсанное берёзовое бревно|minecraft:stripped_birch_log
Обтёсанное бревно джунглевого дерева|minecraft:stripped_jungle_log
Обтёсанное акациевое бревно|minecraft:stripped_acacia_log
Обтёсанное вишнёвое бревно|minecraft:stripped_cherry_log
Обтёсанное бревно тёмного дуба|minecraft:stripped_dark_oak_log
Обтёсанное бревно бледного дуба|minecraft:stripped_pale_oak_log
Обтёсанное мангровое бревно|minecraft:stripped_mangrove_log
Обтёсанное тополевое бревно|minecraft:stripped_poplar_log
Очищенная багровая ножка|minecraft:stripped_crimson_stem
Очищенная искажённая ножка|minecraft:stripped_warped_stem
Обтёсанная дубовая древесина|minecraft:stripped_oak_wood
Обтёсанная еловая древесина|minecraft:stripped_spruce_wood
Обтёсанная берёзовая древесина|minecraft:stripped_birch_wood
Обтёсанная древесина джунглевого дерева|minecraft:stripped_jungle_wood
Обтёсанная акациевая древесина|minecraft:stripped_acacia_wood
Обтёсанная вишнёвая древесина|minecraft:stripped_cherry_wood
Обтёсанная древесина тёмного дуба|minecraft:stripped_dark_oak_wood
Обтёсанная древесина бледного дуба|minecraft:stripped_pale_oak_wood
Обтёсанная мангровая древесина|minecraft:stripped_mangrove_wood
Обтёсанная тополевая древесина|minecraft:stripped_poplar_wood
Очищенные багровые гифы|minecraft:stripped_crimson_hyphae
Очищенные искажённые гифы|minecraft:stripped_warped_hyphae
Блок обтёсанного бамбука|minecraft:stripped_bamboo_block
Дубовая древесина|minecraft:oak_wood
Еловая древесина|minecraft:spruce_wood
Берёзовая древесина|minecraft:birch_wood
Древесина джунглевого дерева|minecraft:jungle_wood
Акациевая древесина|minecraft:acacia_wood
Вишнёвая древесина|minecraft:cherry_wood
Древесина бледного дуба|minecraft:pale_oak_wood
Древесина тёмного дуба|minecraft:dark_oak_wood
Мангровая древесина|minecraft:mangrove_wood
Тополевая древесина|minecraft:poplar_wood
Багровые гифы|minecraft:crimson_hyphae
Искажённые гифы|minecraft:warped_hyphae
Дубовые листья|minecraft:oak_leaves
Хвоя|minecraft:spruce_leaves
Берёзовые листья|minecraft:birch_leaves
Листья джунглевого дерева|minecraft:jungle_leaves
Акациевые листья|minecraft:acacia_leaves
Вишнёвые листья|minecraft:cherry_leaves
Листья тёмного дуба|minecraft:dark_oak_leaves
Листья бледного дуба|minecraft:pale_oak_leaves
Мангровые листья|minecraft:mangrove_leaves
Красные тополиные листья|minecraft:red_poplar_leaves
Оранжевые тополиные листья|minecraft:orange_poplar_leaves
Жёлтые тополиные листья|minecraft:yellow_poplar_leaves
Листья азалии|minecraft:azalea_leaves
Листья цветущей азалии|minecraft:flowering_azalea_leaves
Губка|minecraft:sponge
Мокрая губка|minecraft:wet_sponge
Стекло|minecraft:glass
Тонированное стекло|minecraft:tinted_glass
Лазуритовый блок|minecraft:lapis_block
Песчаник|minecraft:sandstone
Резной песчаник|minecraft:chiseled_sandstone
Пиленый песчаник|minecraft:cut_sandstone
Паутина|minecraft:cobweb
Низкая трава|minecraft:short_grass
Папоротник|minecraft:fern
Куст|minecraft:bush
Красный куст|minecraft:red_shrub
Азалия|minecraft:azalea
Цветущая азалия|minecraft:flowering_azalea
Мёртвый куст|minecraft:dead_bush
Куст со светлячками|minecraft:firefly_bush
Низкая сухая трава|minecraft:short_dry_grass
Высокая сухая трава|minecraft:tall_dry_grass
Морская трава|minecraft:seagrass
Морской огурец|minecraft:sea_pickle
`;
;try{console.log('VCMARK:catalog_1');}catch(e){}
