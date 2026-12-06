/* ============ Creative catalog — part 5 ============ */
'use strict';
const CATALOG_P5 = `
Дубовая табличка|minecraft:oak_sign
Еловая табличка|minecraft:spruce_sign
Берёзовая табличка|minecraft:birch_sign
Табличка из джунглевого дерева|minecraft:jungle_sign
Акациевая табличка|minecraft:acacia_sign
Вишнёвая табличка|minecraft:cherry_sign
Табличка из тёмного дуба|minecraft:dark_oak_sign
Табличка из бледного дуба|minecraft:pale_oak_sign
Мангровая табличка|minecraft:mangrove_sign
Тополевая табличка|minecraft:poplar_sign
Бамбуковая табличка|minecraft:bamboo_sign
Багровая табличка|minecraft:crimson_sign
Искажённая табличка|minecraft:warped_sign
Дубовая подвесная табличка|minecraft:oak_hanging_sign
Еловая подвесная табличка|minecraft:spruce_hanging_sign
Берёзовая подвесная табличка|minecraft:birch_hanging_sign
Подвесная табличка из джунглевого дерева|minecraft:jungle_hanging_sign
Акациевая подвесная табличка|minecraft:acacia_hanging_sign
Вишнёвая подвесная табличка|minecraft:cherry_hanging_sign
Подвесная табличка из тёмного дуба|minecraft:dark_oak_hanging_sign
Подвесная табличка из бледного дуба|minecraft:pale_oak_hanging_sign
Мангровая подвесная табличка|minecraft:mangrove_hanging_sign
Тополевая подвесная табличка|minecraft:poplar_hanging_sign
Бамбуковая подвесная табличка|minecraft:bamboo_hanging_sign
Багровая подвесная табличка|minecraft:crimson_hanging_sign
Искажённая подвесная табличка|minecraft:warped_hanging_sign
Ведро|minecraft:bucket
Ведро воды|minecraft:water_bucket
Ведро лавы|minecraft:lava_bucket
Ведро с рыхлым снегом|minecraft:powder_snow_bucket
Снежок|minecraft:snowball
Кожа|minecraft:leather
Ведро молока|minecraft:milk_bucket
Иглобрюх в ведре|minecraft:pufferfish_bucket
Лосось в ведре|minecraft:salmon_bucket
Треска в ведре|minecraft:cod_bucket
Тропическая рыба в ведре|minecraft:tropical_fish_bucket
Аксолотль в ведре|minecraft:axolotl_bucket
Серный куб в ведре|minecraft:sulfur_cube_bucket
Головастик в ведре|minecraft:tadpole_bucket
Кирпич|minecraft:brick
Комок глины|minecraft:clay_ball
Блок сушёной ламинарии|minecraft:dried_kelp_block
Бумага|minecraft:paper
Книга|minecraft:book
Сгусток слизи|minecraft:slime_ball
Яйцо|minecraft:egg
Голубое яйцо|minecraft:blue_egg
Коричневое яйцо|minecraft:brown_egg
Компас|minecraft:compass
Возвратный компас|minecraft:recovery_compass
Мешок|minecraft:bundle
Белый мешок|minecraft:white_bundle
Оранжевый мешок|minecraft:orange_bundle
Пурпурный мешок|minecraft:magenta_bundle
Голубой мешок|minecraft:light_blue_bundle
Жёлтый мешок|minecraft:yellow_bundle
Лаймовый мешок|minecraft:lime_bundle
Розовый мешок|minecraft:pink_bundle
Серый мешок|minecraft:gray_bundle
Светло-серый мешок|minecraft:light_gray_bundle
Бирюзовый мешок|minecraft:cyan_bundle
Фиолетовый мешок|minecraft:purple_bundle
Синий мешок|minecraft:blue_bundle
Коричневый мешок|minecraft:brown_bundle
Зелёный мешок|minecraft:green_bundle
Красный мешок|minecraft:red_bundle
Чёрный мешок|minecraft:black_bundle
Белая подушка|minecraft:white_cushion
Оранжевая подушка|minecraft:orange_cushion
Пурпурная подушка|minecraft:magenta_cushion
Голубая подушка|minecraft:light_blue_cushion
Жёлтая подушка|minecraft:yellow_cushion
Лаймовая подушка|minecraft:lime_cushion
Розовая подушка|minecraft:pink_cushion
Серая подушка|minecraft:gray_cushion
Светло-серая подушка|minecraft:light_gray_cushion
Бирюзовая подушка|minecraft:cyan_cushion
Фиолетовая подушка|minecraft:purple_cushion
Синяя подушка|minecraft:blue_cushion
Коричневая подушка|minecraft:brown_cushion
Зелёная подушка|minecraft:green_cushion
Красная подушка|minecraft:red_cushion
Чёрная подушка|minecraft:black_cushion
Удочка|minecraft:fishing_rod
Часы|minecraft:clock
Подзорная труба|minecraft:spyglass
Светокаменная пыль|minecraft:glowstone_dust
Сырая треска|minecraft:cod
Сырой лосось|minecraft:salmon
Тропическая рыба|minecraft:tropical_fish
Иглобрюх|minecraft:pufferfish
Жареная треска|minecraft:cooked_cod
Жареный лосось|minecraft:cooked_salmon
Чернильный мешок|minecraft:ink_sac
Светящийся чернильный мешок|minecraft:glow_ink_sac
Какао-бобы|minecraft:cocoa_beans
Белый краситель|minecraft:white_dye
Оранжевый краситель|minecraft:orange_dye
Пурпурный краситель|minecraft:magenta_dye
Голубой краситель|minecraft:light_blue_dye
Жёлтый краситель|minecraft:yellow_dye
Лаймовый краситель|minecraft:lime_dye
Розовый краситель|minecraft:pink_dye
Серый краситель|minecraft:gray_dye
Светло-серый краситель|minecraft:light_gray_dye
Бирюзовый краситель|minecraft:cyan_dye
Фиолетовый краситель|minecraft:purple_dye
Синий краситель|minecraft:blue_dye
Коричневый краситель|minecraft:brown_dye
Зелёный краситель|minecraft:green_dye
Красный краситель|minecraft:red_dye
Чёрный краситель|minecraft:black_dye
Костная мука|minecraft:bone_meal
Кость|minecraft:bone
Сахар|minecraft:sugar
Торт|minecraft:cake
Белая кровать|minecraft:white_bed
Оранжевая кровать|minecraft:orange_bed
Пурпурная кровать|minecraft:magenta_bed
Голубая кровать|minecraft:light_blue_bed
Жёлтая кровать|minecraft:yellow_bed
Лаймовая кровать|minecraft:lime_bed
Розовая кровать|minecraft:pink_bed
Серая кровать|minecraft:gray_bed
Светло-серая кровать|minecraft:light_gray_bed
Бирюзовая кровать|minecraft:cyan_bed
Фиолетовая кровать|minecraft:purple_bed
Синяя кровать|minecraft:blue_bed
Коричневая кровать|minecraft:brown_bed
Зелёная кровать|minecraft:green_bed
Красная кровать|minecraft:red_bed
Чёрная кровать|minecraft:black_bed
Соломенная кровать|minecraft:straw_bed
Печенье|minecraft:cookie
Сборщик|minecraft:crafter
Ножницы|minecraft:shears
Ломтик арбуза|minecraft:melon_slice
Сушёная ламинария|minecraft:dried_kelp
Семена тыквы|minecraft:pumpkin_seeds
Семена арбуза|minecraft:melon_seeds
Сырая говядина|minecraft:beef
Стейк|minecraft:cooked_beef
Сырая курица|minecraft:chicken
Жареная курица|minecraft:cooked_chicken
Гнилая плоть|minecraft:rotten_flesh
Эндер-жемчуг|minecraft:ender_pearl
Огненный стержень|minecraft:blaze_rod
Слеза гаста|minecraft:ghast_tear
Кусочек золота|minecraft:gold_nugget
Незерский нарост|minecraft:nether_wart
Бутылочка|minecraft:glass_bottle
Паучий глаз|minecraft:spider_eye
Маринованный паучий глаз|minecraft:fermented_spider_eye
Огненный порошок|minecraft:blaze_powder
Сгусток магмы|minecraft:magma_cream
Зельеварка|minecraft:brewing_stand
Котёл|minecraft:cauldron
Око Эндера|minecraft:ender_eye
Сверкающий ломтик арбуза|minecraft:glistering_melon_slice
Яйцо призыва курицы|minecraft:chicken_spawn_egg
Яйцо призыва коровы|minecraft:cow_spawn_egg
Яйцо призыва свиньи|minecraft:pig_spawn_egg
Яйцо призыва овцы|minecraft:sheep_spawn_egg
Яйцо призыва верблюда|minecraft:camel_spawn_egg
Яйцо призыва осла|minecraft:donkey_spawn_egg
Яйцо призыва лошади|minecraft:horse_spawn_egg
Яйцо призыва мула|minecraft:mule_spawn_egg
Яйцо призыва кошки|minecraft:cat_spawn_egg
Яйцо призыва попугая|minecraft:parrot_spawn_egg
Яйцо призыва волка|minecraft:wolf_spawn_egg
Яйцо призыва броненосца|minecraft:armadillo_spawn_egg
Яйцо призыва летучей мыши|minecraft:bat_spawn_egg
Яйцо призыва пчелы|minecraft:bee_spawn_egg
Яйцо призыва лисицы|minecraft:fox_spawn_egg
Яйцо призыва козы|minecraft:goat_spawn_egg
Яйцо призыва ламы|minecraft:llama_spawn_egg
Яйцо призыва оцелота|minecraft:ocelot_spawn_egg
Яйцо призыва панды|minecraft:panda_spawn_egg
Яйцо призыва белого медведя|minecraft:polar_bear_spawn_egg
Яйцо призыва кролика|minecraft:rabbit_spawn_egg
Яйцо призыва аксолотля|minecraft:axolotl_spawn_egg
Яйцо призыва трески|minecraft:cod_spawn_egg
Яйцо призыва дельфина|minecraft:dolphin_spawn_egg
Яйцо призыва лягушки|minecraft:frog_spawn_egg
Яйцо призыва светящегося спрута|minecraft:glow_squid_spawn_egg
Яйцо призыва наутилуса|minecraft:nautilus_spawn_egg
Яйцо призыва иглобрюха|minecraft:pufferfish_spawn_egg
Яйцо призыва лосося|minecraft:salmon_spawn_egg
Яйцо призыва спрута|minecraft:squid_spawn_egg
Яйцо призыва головастика|minecraft:tadpole_spawn_egg
Яйцо призыва тропической рыбы|minecraft:tropical_fish_spawn_egg
Яйцо призыва черепахи|minecraft:turtle_spawn_egg
Яйцо призыва тихони|minecraft:allay_spawn_egg
Яйцо призыва муушрума|minecraft:mooshroom_spawn_egg
Яйцо призыва нюхача|minecraft:sniffer_spawn_egg
Яйцо призыва серного куба|minecraft:sulfur_cube_spawn_egg
Яйцо призыва медного голема|minecraft:copper_golem_spawn_egg
Яйцо призыва железного голема|minecraft:iron_golem_spawn_egg
Яйцо призыва снежного голема|minecraft:snow_golem_spawn_egg
Яйцо призыва ламы торговца|minecraft:trader_llama_spawn_egg
Яйцо призыва крестьянина|minecraft:villager_spawn_egg
Яйцо призыва странствующего торговца|minecraft:wandering_trader_spawn_egg
Яйцо призыва болотника|minecraft:bogged_spawn_egg
Яйцо призыва верблюда-кадавра|minecraft:camel_husk_spawn_egg
Яйцо призыва утопленника|minecraft:drowned_spawn_egg
Яйцо призыва кадавра|minecraft:husk_spawn_egg
Яйцо призыва пустынника|minecraft:parched_spawn_egg
Яйцо призыва скелета|minecraft:skeleton_spawn_egg
Яйцо призыва лошади-скелета|minecraft:skeleton_horse_spawn_egg
Яйцо призыва зимогора|minecraft:stray_spawn_egg
Яйцо призыва визер-скелета|minecraft:wither_skeleton_spawn_egg
Яйцо призыва зомби|minecraft:zombie_spawn_egg
Яйцо призыва лошади-зомби|minecraft:zombie_horse_spawn_egg
Яйцо призыва наутилуса-зомби|minecraft:zombie_nautilus_spawn_egg
Яйцо призыва крестьянина-зомби|minecraft:zombie_villager_spawn_egg
Яйцо призыва пещерного паука|minecraft:cave_spider_spawn_egg
Яйцо призыва паука|minecraft:spider_spawn_egg
Яйцо призыва вихря|minecraft:breeze_spawn_egg
Яйцо призыва скрипуна|minecraft:creaking_spawn_egg
Яйцо призыва крипера|minecraft:creeper_spawn_egg
Яйцо призыва древнего стража|minecraft:elder_guardian_spawn_egg
Яйцо призыва стража|minecraft:guardian_spawn_egg
Яйцо призыва фантома|minecraft:phantom_spawn_egg
Яйцо призыва чешуйницы|minecraft:silverfish_spawn_egg
Яйцо призыва слизня|minecraft:slime_spawn_egg
Яйцо призыва хранителя|minecraft:warden_spawn_egg
Яйцо призыва ведьмы|minecraft:witch_spawn_egg
Яйцо призыва заклинателя|minecraft:evoker_spawn_egg
Яйцо призыва разбойника|minecraft:pillager_spawn_egg
Яйцо призыва разорителя|minecraft:ravager_spawn_egg
Яйцо призыва поборника|minecraft:vindicator_spawn_egg
Яйцо призыва вредины|minecraft:vex_spawn_egg
Яйцо призыва всполоха|minecraft:blaze_spawn_egg
Яйцо призыва гаста|minecraft:ghast_spawn_egg
Яйцо призыва счастливого гаста|minecraft:happy_ghast_spawn_egg
Яйцо призыва хоглина|minecraft:hoglin_spawn_egg
Яйцо призыва магмового куба|minecraft:magma_cube_spawn_egg
Яйцо призыва пиглина|minecraft:piglin_spawn_egg
Яйцо призыва брутального пиглина|minecraft:piglin_brute_spawn_egg
Яйцо призыва лавомерки|minecraft:strider_spawn_egg
Яйцо призыва зоглина|minecraft:zoglin_spawn_egg
Яйцо призыва зомбифицированного пиглина|minecraft:zombified_piglin_spawn_egg
Яйцо призыва эндермена|minecraft:enderman_spawn_egg
Яйцо призыва эндермита|minecraft:endermite_spawn_egg
Яйцо призыва шалкера|minecraft:shulker_spawn_egg
Пузырёк опыта|minecraft:experience_bottle
Огненный заряд|minecraft:fire_charge
Заряд ветра|minecraft:wind_charge
Книга и перо|minecraft:writable_book
Вихревой стержень|minecraft:breeze_rod
Булава|minecraft:mace
Рамка|minecraft:item_frame
Светящаяся рамка|minecraft:glow_item_frame
Цветочный горшок|minecraft:flower_pot
Морковь|minecraft:carrot
Картофель|minecraft:potato
Печёный картофель|minecraft:baked_potato
Ядовитый картофель|minecraft:poisonous_potato
Чистая карта|minecraft:map
Золотая морковь|minecraft:golden_carrot
Череп|minecraft:skeleton_skull
Череп визер-скелета|minecraft:wither_skeleton_skull
Голова игрока|minecraft:player_head
Голова зомби|minecraft:zombie_head
Голова крипера|minecraft:creeper_head
Голова дракона|minecraft:dragon_head
Голова пиглина|minecraft:piglin_head
Звезда Незера|minecraft:nether_star
Тыквенный пирог|minecraft:pumpkin_pie
Фейерверк|minecraft:firework_rocket
Пиротехническая звезда|minecraft:firework_star
Чародейская книга|minecraft:enchanted_book
Незерский кирпич|minecraft:nether_brick
Смоляной кирпич|minecraft:resin_brick
Осколок призмарина|minecraft:prismarine_shard
Кристалл призмарина|minecraft:prismarine_crystals
Сырая крольчатина|minecraft:rabbit
Жареная крольчатина|minecraft:cooked_rabbit
Тушёный кролик|minecraft:rabbit_stew
Кроличья лапка|minecraft:rabbit_foot
Кроличья шкурка|minecraft:rabbit_hide
Стойка для брони|minecraft:armor_stand
Медная конская броня|minecraft:copper_horse_armor
Железная конская броня|minecraft:iron_horse_armor
Золотая конская броня|minecraft:golden_horse_armor
Алмазная конская броня|minecraft:diamond_horse_armor
Незеритовая конская броня|minecraft:netherite_horse_armor
Кожаная конская броня|minecraft:leather_horse_armor
Поводок|minecraft:lead
Бирка|minecraft:name_tag
Вагонетка с командным блоком|minecraft:command_block_minecart
Сырая баранина|minecraft:mutton
Жареная баранина|minecraft:cooked_mutton
`;
;try{console.log('VCMARK:catalog_5');}catch(e){}
