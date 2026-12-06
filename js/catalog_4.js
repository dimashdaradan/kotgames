/* ============ Creative catalog — part 4 (redstone, doors, rails, tools, armor) ============ */
'use strict';
const CATALOG_P4 = `
Редстоуновая пыль|minecraft:redstone
Редстоуновый факел|minecraft:redstone_torch
Редстоуновый блок|minecraft:redstone_block
Редстоуновый повторитель|minecraft:repeater
Редстоуновый компаратор|minecraft:comparator
Поршень|minecraft:piston
Липкий поршень|minecraft:sticky_piston
Блок слизи|minecraft:slime_block
Блок мёда|minecraft:honey_block
Наблюдатель|minecraft:observer
Воронка|minecraft:hopper
Раздатчик|minecraft:dispenser
Выбрасыватель|minecraft:dropper
Кафедра|minecraft:lectern
Мишень|minecraft:target
Рычаг|minecraft:lever
Громоотвод|minecraft:lightning_rod
Потемневший громоотвод|minecraft:exposed_lightning_rod
Состаренный громоотвод|minecraft:weathered_lightning_rod
Окисленный громоотвод|minecraft:oxidized_lightning_rod
Вощёный громоотвод|minecraft:waxed_lightning_rod
Вощёный потемневший громоотвод|minecraft:waxed_exposed_lightning_rod
Вощёный состаренный громоотвод|minecraft:waxed_weathered_lightning_rod
Вощёный окисленный громоотвод|minecraft:waxed_oxidized_lightning_rod
Датчик дневного света|minecraft:daylight_detector
Скалковый сенсор|minecraft:sculk_sensor
Откалиброванный скалковый сенсор|minecraft:calibrated_sculk_sensor
Крюк|minecraft:tripwire_hook
Сундук-ловушка|minecraft:trapped_chest
Динамит|minecraft:tnt
Редстоуновая лампа|minecraft:redstone_lamp
Нотный блок|minecraft:note_block
Каменная кнопка|minecraft:stone_button
Кнопка из полированного чернита|minecraft:polished_blackstone_button
Дубовая кнопка|minecraft:oak_button
Еловая кнопка|minecraft:spruce_button
Берёзовая кнопка|minecraft:birch_button
Кнопка из джунглевого дерева|minecraft:jungle_button
Акациевая кнопка|minecraft:acacia_button
Вишнёвая кнопка|minecraft:cherry_button
Кнопка из тёмного дуба|minecraft:dark_oak_button
Кнопка из бледного дуба|minecraft:pale_oak_button
Мангровая кнопка|minecraft:mangrove_button
Тополевая кнопка|minecraft:poplar_button
Бамбуковая кнопка|minecraft:bamboo_button
Багровая кнопка|minecraft:crimson_button
Искажённая кнопка|minecraft:warped_button
Каменная нажимная пластина|minecraft:stone_pressure_plate
Нажимная пластина из полированного чернита|minecraft:polished_blackstone_pressure_plate
Весовая пластина|minecraft:light_weighted_pressure_plate
Большегрузная весовая пластина|minecraft:heavy_weighted_pressure_plate
Дубовая нажимная пластина|minecraft:oak_pressure_plate
Еловая нажимная пластина|minecraft:spruce_pressure_plate
Берёзовая нажимная пластина|minecraft:birch_pressure_plate
Нажимная пластина из джунглевого дерева|minecraft:jungle_pressure_plate
Акациевая нажимная пластина|minecraft:acacia_pressure_plate
Вишнёвая нажимная пластина|minecraft:cherry_pressure_plate
Нажимная пластина из тёмного дуба|minecraft:dark_oak_pressure_plate
Нажимная пластина из бледного дуба|minecraft:pale_oak_pressure_plate
Мангровая нажимная пластина|minecraft:mangrove_pressure_plate
Тополевая нажимная пластина|minecraft:poplar_pressure_plate
Бамбуковая нажимная пластина|minecraft:bamboo_pressure_plate
Багровая нажимная пластина|minecraft:crimson_pressure_plate
Искажённая нажимная пластина|minecraft:warped_pressure_plate
Железная дверь|minecraft:iron_door
Дубовая дверь|minecraft:oak_door
Еловая дверь|minecraft:spruce_door
Берёзовая дверь|minecraft:birch_door
Дверь из джунглевого дерева|minecraft:jungle_door
Акациевая дверь|minecraft:acacia_door
Вишнёвая дверь|minecraft:cherry_door
Дверь из тёмного дуба|minecraft:dark_oak_door
Дверь из бледного дуба|minecraft:pale_oak_door
Мангровая дверь|minecraft:mangrove_door
Тополевая дверь|minecraft:poplar_door
Бамбуковая дверь|minecraft:bamboo_door
Багровая дверь|minecraft:crimson_door
Искажённая дверь|minecraft:warped_door
Медная дверь|minecraft:copper_door
Потемневшая медная дверь|minecraft:exposed_copper_door
Состаренная медная дверь|minecraft:weathered_copper_door
Окисленная медная дверь|minecraft:oxidized_copper_door
Вощёная медная дверь|minecraft:waxed_copper_door
Вощёная потемневшая медная дверь|minecraft:waxed_exposed_copper_door
Вощёная состаренная медная дверь|minecraft:waxed_weathered_copper_door
Вощёная окисленная медная дверь|minecraft:waxed_oxidized_copper_door
Железный люк|minecraft:iron_trapdoor
Дубовый люк|minecraft:oak_trapdoor
Еловый люк|minecraft:spruce_trapdoor
Берёзовый люк|minecraft:birch_trapdoor
Люк из джунглевого дерева|minecraft:jungle_trapdoor
Акациевый люк|minecraft:acacia_trapdoor
Вишнёвый люк|minecraft:cherry_trapdoor
Люк из тёмного дуба|minecraft:dark_oak_trapdoor
Люк из бледного дуба|minecraft:pale_oak_trapdoor
Мангровый люк|minecraft:mangrove_trapdoor
Тополевый люк|minecraft:poplar_trapdoor
Бамбуковый люк|minecraft:bamboo_trapdoor
Багровый люк|minecraft:crimson_trapdoor
Искажённый люк|minecraft:warped_trapdoor
Медный люк|minecraft:copper_trapdoor
Потемневший медный люк|minecraft:exposed_copper_trapdoor
Состаренный медный люк|minecraft:weathered_copper_trapdoor
Окисленный медный люк|minecraft:oxidized_copper_trapdoor
Вощёный медный люк|minecraft:waxed_copper_trapdoor
Вощёный потемневший медный люк|minecraft:waxed_exposed_copper_trapdoor
Вощёный состаренный медный люк|minecraft:waxed_weathered_copper_trapdoor
Вощёный окисленный медный люк|minecraft:waxed_oxidized_copper_trapdoor
Дубовые ворота|minecraft:oak_fence_gate
Еловые ворота|minecraft:spruce_fence_gate
Берёзовые ворота|minecraft:birch_fence_gate
Ворота из джунглевого дерева|minecraft:jungle_fence_gate
Акациевые ворота|minecraft:acacia_fence_gate
Вишнёвые ворота|minecraft:cherry_fence_gate
Ворота из тёмного дуба|minecraft:dark_oak_fence_gate
Ворота из бледного дуба|minecraft:pale_oak_fence_gate
Мангровые ворота|minecraft:mangrove_fence_gate
Тополевые ворота|minecraft:poplar_fence_gate
Бамбуковые ворота|minecraft:bamboo_fence_gate
Багровые ворота|minecraft:crimson_fence_gate
Искажённые ворота|minecraft:warped_fence_gate
Энергорельсы|minecraft:powered_rail
Рельсы с датчиком|minecraft:detector_rail
Рельсы|minecraft:rail
Активирующие рельсы|minecraft:activator_rail
Седло|minecraft:saddle
Белая упряжь|minecraft:white_harness
Оранжевая упряжь|minecraft:orange_harness
Пурпурная упряжь|minecraft:magenta_harness
Голубая упряжь|minecraft:light_blue_harness
Жёлтая упряжь|minecraft:yellow_harness
Лаймовая упряжь|minecraft:lime_harness
Розовая упряжь|minecraft:pink_harness
Серая упряжь|minecraft:gray_harness
Светло-серая упряжь|minecraft:light_gray_harness
Бирюзовая упряжь|minecraft:cyan_harness
Фиолетовая упряжь|minecraft:purple_harness
Синяя упряжь|minecraft:blue_harness
Коричневая упряжь|minecraft:brown_harness
Зелёная упряжь|minecraft:green_harness
Красная упряжь|minecraft:red_harness
Чёрная упряжь|minecraft:black_harness
Вагонетка|minecraft:minecart
Грузовая вагонетка|minecraft:chest_minecart
Самоходная вагонетка|minecraft:furnace_minecart
Вагонетка с динамитом|minecraft:tnt_minecart
Загрузочная вагонетка|minecraft:hopper_minecart
Удочка с морковкой|minecraft:carrot_on_a_stick
Удочка с искажённым грибом|minecraft:warped_fungus_on_a_stick
Мембрана фантома|minecraft:phantom_membrane
Элитры|minecraft:elytra
Дубовая лодка|minecraft:oak_boat
Дубовая грузовая лодка|minecraft:oak_chest_boat
Еловая лодка|minecraft:spruce_boat
Еловая грузовая лодка|minecraft:spruce_chest_boat
Берёзовая лодка|minecraft:birch_boat
Берёзовая грузовая лодка|minecraft:birch_chest_boat
Лодка из джунглевого дерева|minecraft:jungle_boat
Грузовая лодка из джунглевого дерева|minecraft:jungle_chest_boat
Акациевая лодка|minecraft:acacia_boat
Акациевая грузовая лодка|minecraft:acacia_chest_boat
Вишнёвая лодка|minecraft:cherry_boat
Вишнёвая грузовая лодка|minecraft:cherry_chest_boat
Лодка из тёмного дуба|minecraft:dark_oak_boat
Грузовая лодка из тёмного дуба|minecraft:dark_oak_chest_boat
Лодка из бледного дуба|minecraft:pale_oak_boat
Грузовая лодка из бледного дуба|minecraft:pale_oak_chest_boat
Мангровая лодка|minecraft:mangrove_boat
Мангровая грузовая лодка|minecraft:mangrove_chest_boat
Тополевая лодка|minecraft:poplar_boat
Тополевая грузовая лодка|minecraft:poplar_chest_boat
Бамбуковый плот|minecraft:bamboo_raft
Грузовой бамбуковый плот|minecraft:bamboo_chest_raft
Блок-конструктор|minecraft:structure_block
Пазл|minecraft:jigsaw
Блок-тестер|minecraft:test_block
Блок-тестер экземпляра|minecraft:test_instance_block
Черепаший панцирь|minecraft:turtle_helmet
Черепаший щиток|minecraft:turtle_scute
Щиток броненосца|minecraft:armadillo_scute
Волчья броня|minecraft:wolf_armor
Огниво|minecraft:flint_and_steel
Миска|minecraft:bowl
Яблоко|minecraft:apple
Лук|minecraft:bow
Стрела|minecraft:arrow
Уголь|minecraft:coal
Древесный уголь|minecraft:charcoal
Алмаз|minecraft:diamond
Изумруд|minecraft:emerald
Лазурит|minecraft:lapis_lazuli
Незерский кварц|minecraft:quartz
Осколок аметиста|minecraft:amethyst_shard
Рудное железо|minecraft:raw_iron
Железный слиток|minecraft:iron_ingot
Рудная медь|minecraft:raw_copper
Медный слиток|minecraft:copper_ingot
Рудное золото|minecraft:raw_gold
Золотой слиток|minecraft:gold_ingot
Незеритовый слиток|minecraft:netherite_ingot
Незеритовый лом|minecraft:netherite_scrap
Деревянный меч|minecraft:wooden_sword
Деревянная лопата|minecraft:wooden_shovel
Деревянная кирка|minecraft:wooden_pickaxe
Деревянный топор|minecraft:wooden_axe
Деревянная мотыга|minecraft:wooden_hoe
Медный меч|minecraft:copper_sword
Медная лопата|minecraft:copper_shovel
Медная кирка|minecraft:copper_pickaxe
Медный топор|minecraft:copper_axe
Медная мотыга|minecraft:copper_hoe
Каменный меч|minecraft:stone_sword
Каменная лопата|minecraft:stone_shovel
Каменная кирка|minecraft:stone_pickaxe
Каменный топор|minecraft:stone_axe
Каменная мотыга|minecraft:stone_hoe
Золотой меч|minecraft:golden_sword
Золотая лопата|minecraft:golden_shovel
Золотая кирка|minecraft:golden_pickaxe
Золотой топор|minecraft:golden_axe
Золотая мотыга|minecraft:golden_hoe
Железный меч|minecraft:iron_sword
Железная лопата|minecraft:iron_shovel
Железная кирка|minecraft:iron_pickaxe
Железный топор|minecraft:iron_axe
Железная мотыга|minecraft:iron_hoe
Алмазный меч|minecraft:diamond_sword
Алмазная лопата|minecraft:diamond_shovel
Алмазная кирка|minecraft:diamond_pickaxe
Алмазный топор|minecraft:diamond_axe
Алмазная мотыга|minecraft:diamond_hoe
Незеритовый меч|minecraft:netherite_sword
Незеритовая лопата|minecraft:netherite_shovel
Незеритовая кирка|minecraft:netherite_pickaxe
Незеритовый топор|minecraft:netherite_axe
Незеритовая мотыга|minecraft:netherite_hoe
Палка|minecraft:stick
Тушёные грибы|minecraft:mushroom_stew
Нить|minecraft:string
Перо|minecraft:feather
Порох|minecraft:gunpowder
Семена пшеницы|minecraft:wheat_seeds
Пшеница|minecraft:wheat
Хлеб|minecraft:bread
Кожаный шлем|minecraft:leather_helmet
Кожаная куртка|minecraft:leather_chestplate
Кожаные штаны|minecraft:leather_leggings
Кожаные ботинки|minecraft:leather_boots
Медный шлем|minecraft:copper_helmet
Медный нагрудник|minecraft:copper_chestplate
Медные поножи|minecraft:copper_leggings
Медные ботинки|minecraft:copper_boots
Койф|minecraft:chainmail_helmet
Кольчуга|minecraft:chainmail_chestplate
Кольчужные поножи|minecraft:chainmail_leggings
Кольчужные ботинки|minecraft:chainmail_boots
Железный шлем|minecraft:iron_helmet
Железный нагрудник|minecraft:iron_chestplate
Железные поножи|minecraft:iron_leggings
Железные ботинки|minecraft:iron_boots
Алмазный шлем|minecraft:diamond_helmet
Алмазный нагрудник|minecraft:diamond_chestplate
Алмазные поножи|minecraft:diamond_leggings
Алмазные ботинки|minecraft:diamond_boots
Золотой шлем|minecraft:golden_helmet
Золотой нагрудник|minecraft:golden_chestplate
Золотые поножи|minecraft:golden_leggings
Золотые ботинки|minecraft:golden_boots
Незеритовый шлем|minecraft:netherite_helmet
Незеритовый нагрудник|minecraft:netherite_chestplate
Незеритовые поножи|minecraft:netherite_leggings
Незеритовые ботинки|minecraft:netherite_boots
Кремень|minecraft:flint
Сырая свинина|minecraft:porkchop
Жареная свинина|minecraft:cooked_porkchop
Картина|minecraft:painting
Золотое яблоко|minecraft:golden_apple
Зачарованное золотое яблоко|minecraft:enchanted_golden_apple
`;
;try{console.log('VCMARK:catalog_4');}catch(e){}
