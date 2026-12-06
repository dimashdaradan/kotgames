/* ============ Catalog classifier: id -> block shape + texture (or item) ============ */
'use strict';

const VCInvData = (() => {

  const P = VCTextures.P;
  VCTextures.buildBase();   // base tiles get indices 0..15 (referenced by BLOCK_DEF base blocks)
  const mk = (key, painter) => VCTextures.addTile(key, painter);

  /* ---------- palettes ---------- */
  const COLORS = {
    white: '#f9fffe', orange: '#f9801d', magenta: '#c74ebd', light_blue: '#3ab3da',
    yellow: '#fed83d', lime: '#80c71f', pink: '#f38baa', gray: '#474f52',
    light_gray: '#9d9d97', cyan: '#169c9c', purple: '#8932b8', blue: '#3c44aa',
    brown: '#835432', green: '#5e7c16', red: '#b02e26', black: '#1d1d21'
  };
  const WOODS = {
    oak: { planks: '#b08c56', bark: '#6d5432' },
    spruce: { planks: '#7a5b2f', bark: '#4a3826' },
    birch: { planks: '#d3c185', bark: '#c9c1ab' },
    jungle: { planks: '#a9724c', bark: '#5d4d33' },
    acacia: { planks: '#ba633b', bark: '#6d4028' },
    cherry: { planks: '#e7b6b1', bark: '#4a2c33' },
    dark_oak: { planks: '#4f321b', bark: '#382513' },
    pale_oak: { planks: '#ccbc9c', bark: '#96907e' },
    mangrove: { planks: '#8c4e3e', bark: '#6b3a30' },
    poplar: { planks: '#a89968', bark: '#746b4d' },
    bamboo: { planks: '#c9a948', bark: '#94863a' },
    crimson: { planks: '#803d52', bark: '#6f3038' },
    warped: { planks: '#398381', bark: '#35544c' }
  };
  const LEAF_COLORS = {
    oak: '#3a7626', spruce: '#2a4a26', birch: '#6a9a3a', jungle: '#3f8a2a',
    acacia: '#6a9a2a', cherry: '#f0a8c0', dark_oak: '#2a5a1e', pale_oak: '#8aa084',
    mangrove: '#3a6a3a', red_poplar: '#c04a3a', orange_poplar: '#d07a2a',
    yellow_poplar: '#d8b83a', azalea: '#3a7a2a', flowering_azalea: '#3a7a2a'
  };
  const ORE_COLORS = { coal: '#2a2a2a', iron: '#d8af93', copper: '#c06c44', gold: '#f9eb4b', redstone: '#e02020', emerald: '#17dd62', lapis: '#2a4bb8', diamond: '#5decf5' };

  const bareOf = id => id.replace(/^minecraft:/, '').replace(/\[.*$/, '');
  const colorOf = id => {
    const bare = bareOf(id);
    for (const k of ['light_blue', 'light_gray']) if (bare.includes(k)) return COLORS[k];
    for (const k in COLORS) if (bare.includes(k)) return COLORS[k];
    return null;
  };
  const hashHue = s => {
    let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return ((h >>> 0) % 360);
  };
  const hslHex = (h, s, l) => {
    const f = n => {
      const k = (n + h / 30) % 12;
      const a = s * Math.min(l, 1 - l);
      const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(255 * v).toString(16).padStart(2, '0');
    };
    return '#' + f(0) + f(8) + f(4);
  };
  const mixHex = (a, b, t) => {
    const A = P.hexToRgb(a), B = P.hexToRgb(b);
    return '#' + P.mix(A, B, t).map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  };
  const lighten = (hex, t) => mixHex(hex, '#ffffff', t);
  const darken = (hex, t) => mixHex(hex, '#000000', t);
  const muted = hex => mixHex(hex, '#985e43', 0.42);

  /* ---------- explicit block textures ---------- */
  const STONES = {
    granite: ['noise', '#9f6d5c'], polished_granite: ['polished', '#9f6d5c'],
    diorite: ['noise', '#c4c4c6'], polished_diorite: ['polished', '#c4c4c6'],
    andesite: ['noise', '#88888a'], polished_andesite: ['polished', '#88888a'],
    deepslate: ['logSide', '#47474b'], cobbled_deepslate: ['cobble', '#3d3d41'],
    polished_deepslate: ['polished', '#47474b'],
    deepslate_bricks: ['bricks', '#3e3e42'], cracked_deepslate_bricks: ['bricks', '#3e3e42'],
    deepslate_tiles: ['tiles', '#38383c'], cracked_deepslate_tiles: ['tiles', '#38383c'],
    chiseled_deepslate: ['chiseled', '#434347'], reinforced_deepslate: ['polished', '#4a4a3e'],
    calcite: ['noise', '#dedede'], tuff: ['noise', '#6b6b5f'], polished_tuff: ['polished', '#6b6b5f'],
    chiseled_tuff: ['chiseled', '#6b6b5f'], tuff_bricks: ['bricks', '#6b6b5f'],
    sulfur: ['noise', '#d9c53e'], potent_sulfur: ['noise', '#e8d44c'],
    polished_sulfur: ['polished', '#d9c53e'], chiseled_sulfur: ['chiseled', '#d9c53e'],
    sulfur_bricks: ['bricks', '#d9c53e'],
    cinnabar: ['noise', '#a83a30'], polished_cinnabar: ['polished', '#a83a30'],
    chiseled_cinnabar: ['chiseled', '#a83a30'], cinnabar_bricks: ['bricks', '#a83a30'],
    dripstone_block: ['noise', '#96826d'],
    cobblestone: ['cobble', '#7a7a7e'], mossy_cobblestone: ['cobble', '#5c6b4a'],
    stone: ['noise', '#808084'], smooth_stone: ['polished', '#9a9a9e'],
    stone_bricks: ['bricks', '#7d7d81'], mossy_stone_bricks: ['bricks', '#6d7a5e'],
    cracked_stone_bricks: ['bricks', '#7d7d81'], chiseled_stone_bricks: ['chiseled', '#7d7d81'],
    bedrock: ['bedrock'], sand: ['noise', '#dbcfa0'], red_sand: ['noise', '#c07640'],
    sandstone: ['noise', '#d6cd9c'], cut_sandstone: ['tiles', '#d6cd9c'],
    chiseled_sandstone: ['chiseled', '#d6cd9c'], smooth_sandstone: ['polished', '#d6cd9c'],
    red_sandstone: ['noise', '#c07640'], cut_red_sandstone: ['tiles', '#c07640'],
    chiseled_red_sandstone: ['chiseled', '#c07640'], smooth_red_sandstone: ['polished', '#c07640'],
    gravel: ['gravel'],
    suspicious_sand: ['noise', '#cbbd8e'], suspicious_gravel: ['speckle', '#7a7268', '#5a544c'],
    snow: ['noise', '#eef4fa'], snow_block: ['noise', '#eef4fa'],
    ice: ['glassy', '#9ecbf5', 210], packed_ice: ['noise', '#8fb9e8'], blue_ice: ['noise', '#74a8f0'],
    clay: ['noise', '#a0a5ab'],
    mud: ['noise', '#4d4450'], packed_mud: ['noise', '#8a6f52'], mud_bricks: ['bricks', '#8a6f52'],
    coarse_dirt: ['speckle', '#7a5a3a', '#5c4426'], podzol: ['noise', '#6b4a26'],
    rooted_dirt: ['speckle', '#8a6a48', '#6b4f34'], mycelium: ['speckle', '#7b6a75', '#8d7a88'],
    dirt_path: ['noise', '#9a7f4a'], farmland: ['noise', '#6b4a2e'],
    crimson_nylium: ['speckle', '#6e2b2b', '#a03040'], warped_nylium: ['speckle', '#6e2b2b', '#2a8a7a'],
    netherrack: ['noise', '#6e2b2b'], soul_sand: ['noise', '#4d3d3a'], soul_soil: ['noise', '#423532'],
    basalt: ['logSide', '#4f4f55'], polished_basalt: ['polished', '#4f4f55'], smooth_basalt: ['noise', '#424247'],
    obsidian: ['streaks', '#150b23', '#4a2a6a'], crying_obsidian: ['streaks', '#150b23', '#4a3b8a'],
    magma_block: ['speckle', '#3a2a1e', '#e07b28'],
    glowstone: ['glow'], shroomlight: ['noise', '#e88a3a'],
    sea_lantern: ['noise', '#b8dcd8'], lantern: ['speckle', '#3a3230', '#ffcc66'],
    soul_lantern: ['speckle', '#2a3a40', '#4ad0e0'],
    copper_lantern: ['metal', '#cf7350'], exposed_copper_lantern: ['metal', '#b3794e'],
    weathered_copper_lantern: ['metal', '#6c9a68'], oxidized_copper_lantern: ['metal', '#4f9d90'],
    waxed_copper_lantern: ['metal', '#cf7350'], waxed_exposed_copper_lantern: ['metal', '#b3794e'],
    waxed_weathered_copper_lantern: ['metal', '#6c9a68'], waxed_oxidized_copper_lantern: ['metal', '#4f9d90'],
    ochre_froglight: ['noise', '#e8e0b8'], verdant_froglight: ['noise', '#c0e0c0'], pearlescent_froglight: ['noise', '#e0d0e0'],
    amethyst_block: ['gem', '#8a5fd8'], budding_amethyst: ['gem', '#8a5fd8'],
    amethyst_cluster: ['gem', '#8a5fd8'],
    end_stone: ['noise', '#dcdf9f'], end_stone_bricks: ['bricks', '#d6d995'],
    purpur_block: ['noise', '#a97ba6'], purpur_pillar: ['logSide', '#a97ba6'],
    nether_bricks: ['bricks', '#3b1f28'], cracked_nether_bricks: ['bricks', '#3b1f28'],
    chiseled_nether_bricks: ['chiseled', '#3b1f28'], red_nether_bricks: ['bricks', '#622222'],
    quartz_block: ['polished', '#ece9e2'], smooth_quartz: ['polished', '#ece9e2'],
    quartz_bricks: ['tiles', '#e2dfd6'], quartz_pillar: ['logSide', '#e5e1d8'],
    chiseled_quartz_block: ['chiseled', '#ece9e2'],
    prismarine: ['noise', '#5f9d8a'], prismarine_bricks: ['tiles', '#74b5a0'], dark_prismarine: ['tiles', '#2f5648'],
    blackstone: ['noise', '#241f26'], gilded_blackstone: ['speckle', '#241f26', '#f9d84a'],
    polished_blackstone: ['polished', '#2e2831'], chiseled_polished_blackstone: ['chiseled', '#2e2831'],
    polished_blackstone_bricks: ['bricks', '#2e2831'], cracked_polished_blackstone_bricks: ['bricks', '#2e2831'],
    bricks: ['bricks', '#96403a'], resin_block: ['noise', '#e8802a'], resin_bricks: ['bricks', '#e8802a'],
    chiseled_resin_bricks: ['chiseled', '#e8802a'],
    redstone_block: ['rsBlock'], redstone: ['rsDust'],
    coal_block: ['coal'],
    iron_block: ['metal', '#d8d8d8'], gold_block: ['metal', '#f8d94d'],
    diamond_block: ['gem', '#71e3dc'], emerald_block: ['gem', '#30c860'],
    lapis_block: ['speckle', '#2a52b0', '#5a82d8'], netherite_block: ['metal', '#4a4245'],
    raw_iron_block: ['noise', '#b08b60'], raw_copper_block: ['noise', '#a96f4a'], raw_gold_block: ['noise', '#d4a03f'],
    copper_block: ['metal', '#cf7350'], exposed_copper: ['metal', '#b3794e'],
    weathered_copper: ['metal', '#6c9a68'], oxidized_copper: ['metal', '#4f9d90'],
    cut_copper: ['tiles', '#cf7350'], exposed_cut_copper: ['tiles', '#b3794e'],
    weathered_cut_copper: ['tiles', '#6c9a68'], oxidized_cut_copper: ['tiles', '#4f9d90'],
    chiseled_copper: ['chiseled', '#cf7350'], exposed_chiseled_copper: ['chiseled', '#b3794e'],
    weathered_chiseled_copper: ['chiseled', '#6c9a68'], oxidized_chiseled_copper: ['chiseled', '#4f9d90'],
    waxed_copper_block: ['metal', '#cf7350'], waxed_exposed_copper: ['metal', '#b3794e'],
    waxed_weathered_copper: ['metal', '#6c9a68'], waxed_oxidized_copper: ['metal', '#4f9d90'],
    waxed_cut_copper: ['tiles', '#cf7350'], waxed_exposed_cut_copper: ['tiles', '#b3794e'],
    waxed_weathered_cut_copper: ['tiles', '#6c9a68'], waxed_oxidized_cut_copper: ['tiles', '#4f9d90'],
    waxed_chiseled_copper: ['chiseled', '#cf7350'], waxed_exposed_chiseled_copper: ['chiseled', '#b3794e'],
    waxed_weathered_chiseled_copper: ['chiseled', '#6c9a68'], waxed_oxidized_chiseled_copper: ['chiseled', '#4f9d90'],
    iron_bars: ['metal', '#d8d8d8'], copper_bars: ['metal', '#cf7350'],
    exposed_copper_bars: ['metal', '#b3794e'], weathered_copper_bars: ['metal', '#6c9a68'],
    oxidized_copper_bars: ['metal', '#4f9d90'], waxed_copper_bars: ['metal', '#cf7350'],
    waxed_exposed_copper_bars: ['metal', '#b3794e'], waxed_weathered_copper_bars: ['metal', '#6c9a68'],
    waxed_oxidized_copper_bars: ['metal', '#4f9d90'],
    iron_chain: ['metal', '#c8c8cc'], copper_chain: ['metal', '#cf7350'],
    exposed_copper_chain: ['metal', '#b3794e'], weathered_copper_chain: ['metal', '#6c9a68'],
    oxidized_copper_chain: ['metal', '#4f9d90'], waxed_copper_chain: ['metal', '#cf7350'],
    waxed_exposed_copper_chain: ['metal', '#b3794e'], waxed_weathered_copper_chain: ['metal', '#6c9a68'],
    waxed_oxidized_copper_chain: ['metal', '#4f9d90'],
    iron_door: ['metal', '#d8d8d8'], copper_door: ['metal', '#cf7350'],
    exposed_copper_door: ['metal', '#b3794e'], weathered_copper_door: ['metal', '#6c9a68'],
    oxidized_copper_door: ['metal', '#4f9d90'], waxed_copper_door: ['metal', '#cf7350'],
    waxed_exposed_copper_door: ['metal', '#b3794e'], waxed_weathered_copper_door: ['metal', '#6c9a68'],
    waxed_oxidized_copper_door: ['metal', '#4f9d90'],
    iron_trapdoor: ['metal', '#d8d8d8'], copper_trapdoor: ['metal', '#cf7350'],
    exposed_copper_trapdoor: ['metal', '#b3794e'], weathered_copper_trapdoor: ['metal', '#6c9a68'],
    oxidized_copper_trapdoor: ['metal', '#4f9d90'], waxed_copper_trapdoor: ['metal', '#cf7350'],
    waxed_exposed_copper_trapdoor: ['metal', '#b3794e'], waxed_weathered_copper_trapdoor: ['metal', '#6c9a68'],
    waxed_oxidized_copper_trapdoor: ['metal', '#4f9d90'],
    rail: ['metal', '#9a8a6a'], powered_rail: ['metal', '#d8b84a'],
    detector_rail: ['metal', '#9a8a7a'], activator_rail: ['metal', '#9a6a5a'],
    light_weighted: ['metal', '#f5d84a'], heavy_weighted: ['metal', '#d8d8d8'],
    sculk: ['noise', '#12333a'], sculk_vein: ['noise', '#12333a'],
    frogspawn: ['noise', '#6a5a4a'],
    moss_block: ['noise', '#61793a'], pale_moss_block: ['noise', '#b4bfa4'],
    sponge: ['speckle', '#cfc75a', '#b0aa48'], wet_sponge: ['speckle', '#a5a047', '#8a863c'],
    hay_block: ['hay'], dried_kelp_block: ['noise', '#333a28'],
    bone_block: ['planks', '#dcd6c2'],
    melon: ['melon'], pumpkin: ['pumpkin'],
    carved_pumpkin: ['carved'], jack_o_lantern: ['jack'],
    cactus: ['cactus'], chorus_plant: ['logSide', '#7a5a8a'], chorus_flower: ['noise', '#8a6a9a'],
    ancient_debris: ['speckle', '#4a382c', '#6b5342'],
    nether_gold_ore: ['speckle', '#6e2b2b', '#f9eb4b'], nether_quartz_ore: ['speckle', '#6e2b2b', '#e8e0d5'],
    slime_block: ['slime', '#79c05a'], honey_block: ['slime', '#f0a03a'],
    tinted_glass: ['glassy', '#2b2b2b', 220], terracotta: ['noise', muted('#c86a4a')],
    honeycomb_block: ['bricks', '#e8a83c'],
    bee_nest: ['noise', '#b8963a'], beehive: ['planks', '#c8a44a'],
    dragon_egg: ['noise', '#2a1030'], turtle_egg: ['noise', '#e8e0c8'], sniffer_egg: ['noise', '#c8b898'],
    conduit: ['glassy', '#4ab8b0', 140], decorated_pot: ['noise', '#a86a5a'],
    spawner: ['noise', '#1a2430'], trial_spawner: ['noise', '#2a3230'], vault: ['noise', '#2a3238'],
    sculk_catalyst: ['speckle', '#12333a', '#4ad0c0'], sculk_shrieker: ['speckle', '#12333a', '#8ad0e0'],
    sculk_sensor: ['rsSculk'], calibrated_sculk_sensor: ['rsSculk'],
    redstone_lamp: ['noise', '#8a6a3a'], note_block: ['rsNote'], jukebox: ['noise', '#7a2a2a'],
    enchanting_table: ['speckle', '#2a2030', '#a83a3a'], end_portal_frame: ['noise', '#5a5a4a'],
    ender_chest: ['cobble', '#3a3a3e'], chest: ['planks', '#7a4f1e'],
    copper_chest: ['metal', '#cf7350'], exposed_copper_chest: ['metal', '#b3794e'],
    weathered_copper_chest: ['metal', '#6c9a68'], oxidized_copper_chest: ['metal', '#4f9d90'],
    waxed_copper_chest: ['metal', '#cf7350'], waxed_exposed_copper_chest: ['metal', '#b3794e'],
    waxed_weathered_copper_chest: ['metal', '#6c9a68'], waxed_oxidized_copper_chest: ['metal', '#4f9d90'],
    crafting_table: ['crafting'], furnace: ['furnace'],
    smoker: ['cobble', '#5f5a52'], blast_furnace: ['metal', '#4a4a4e'],
    barrel: ['planks', '#8a6432'], composter: ['planks', '#8a6432'],
    loom: ['planks', '#a88a4a'], cartography_table: ['planks', '#b8a05a'],
    fletching_table: ['planks', '#c8b888'], smithing_table: ['metal', '#6a5a4a'],
    grindstone: ['cobble', '#7a7a7e'], stonecutter: ['cobble', '#6a6a6e'],
    bell: ['metal', '#e8c84a'], beacon: ['glassy', '#5adcd8', 130],
    lectern: ['planks', '#8a5c2a'], target: ['rsTarget'],
    piston: ['rsPiston'], sticky_piston: ['rsPistonSticky'],
    observer: ['rsObserver'], hopper: ['rsHopper'],
    tnt: ['tnt'],
    dispenser: ['rsDispenser'], dropper: ['rsDropper'],
    respawn_anchor: ['speckle', '#2a2440', '#5a4a8a'], lodestone: ['polished', '#8a8a92'],
    cauldron: ['metal', '#4a4a4e'], anvil: ['metal', '#4a4a4e'],
    chipped_anvil: ['metal', '#4a4a4e'], damaged_anvil: ['metal', '#4a4a4e'],
    crafter: ['planks', '#a86a32'], scaffolding: ['planks', '#b59858'],
    creaking_heart: ['logSide', '#3a3030'], daylight_detector: ['rsDaylight'],
    repeater: ['rsRepeater'], comparator: ['rsComparator'], lever: ['rsLever'],
    redstone_torch: ['rsTorch'], soul_torch: ['rsSoulTorch'], copper_torch: ['rsCopperTorch'],
    copper_grate: ['tiles', '#cf7350'], exposed_copper_grate: ['tiles', '#b3794e'],
    weathered_copper_grate: ['tiles', '#6c9a68'], oxidized_copper_grate: ['tiles', '#4f9d90'],
    waxed_copper_grate: ['tiles', '#cf7350'], waxed_exposed_copper_grate: ['tiles', '#b3794e'],
    waxed_weathered_copper_grate: ['tiles', '#6c9a68'], waxed_oxidized_copper_grate: ['tiles', '#4f9d90'],
    copper_bulb: ['metal', '#cf7350'], exposed_copper_bulb: ['metal', '#b3794e'],
    weathered_copper_bulb: ['metal', '#6c9a68'], oxidized_copper_bulb: ['metal', '#4f9d90'],
    waxed_copper_bulb: ['metal', '#cf7350'], waxed_exposed_copper_bulb: ['metal', '#b3794e'],
    waxed_weathered_copper_bulb: ['metal', '#6c9a68'], waxed_oxidized_copper_bulb: ['metal', '#4f9d90'],
    copper_golem_statue: ['metal', '#cf7350'], exposed_copper_golem_statue: ['metal', '#b3794e'],
    weathered_copper_golem_statue: ['metal', '#6c9a68'], oxidized_copper_golem_statue: ['metal', '#4f9d90'],
    waxed_copper_golem_statue: ['metal', '#cf7350'], waxed_exposed_copper_golem_statue: ['metal', '#b3794e'],
    waxed_weathered_copper_golem_statue: ['metal', '#6c9a68'], waxed_oxidized_copper_golem_statue: ['metal', '#4f9d90'],
    light: ['glassy', '#ffffff', 30], barrier: ['glassy', '#d04a4a', 50],
    structure_void: ['glassy', '#000000', 0], structure_block: ['glassy', '#5a6a8a', 110],
    jigsaw: ['glassy', '#8a6a5a', 110], test_block: ['glassy', '#8a8a8a', 110],
    test_instance_block: ['glassy', '#8a8a8a', 110],
    command_block: ['speckle', '#6a5a4a', '#d88a3a'],
    repeating_command_block: ['speckle', '#4a5a6a', '#8a8ad0'],
    chain_command_block: ['speckle', '#5a6a4a', '#8ad08a'],
    mushroom_stem: ['noise', '#cfc8b8'], brown_mushroom_block: ['noise', '#86603c'],
    red_mushroom_block: ['speckle', '#b02e26', '#e8e0d5'],
    tube_coral_block: ['noise', '#3757ad'], brain_coral_block: ['noise', '#c35fbf'],
    bubble_coral_block: ['noise', '#d054d0'], fire_coral_block: ['noise', '#cf3a3a'],
    horn_coral_block: ['noise', '#d0c53a'],
    dead_tube_coral_block: ['noise', '#8a8078'], dead_brain_coral_block: ['noise', '#8a8078'],
    dead_bubble_coral_block: ['noise', '#8a8078'], dead_fire_coral_block: ['noise', '#8a8078'],
    dead_horn_coral_block: ['noise', '#8a8078'],
    mangrove_roots: ['noise', '#6b4030'], muddy_mangrove_roots: ['noise', '#4d3d33'],
    cake: ['noise', '#e8e0c8'],
    end_rod: ['polished', '#e8e8ea'],
    infested_stone: ['noise', '#808084'], infested_cobblestone: ['cobble', '#7a7a7e'],
    infested_stone_bricks: ['bricks', '#7d7d81'], infested_mossy_stone_bricks: ['bricks', '#6d7a5e'],
    infested_cracked_stone_bricks: ['bricks', '#7d7d81'], infested_chiseled_stone_bricks: ['chiseled', '#7d7d81'],
    infested_deepslate: ['logSide', '#47474b'],
  };

  /* ---------- cross plants ---------- */
  const CROSS_SPEC = {
    dandelion: ['flower', '#f5d83a'], golden_dandelion: ['flower', '#ffe066'],
    open_eyeblossom: ['flower', '#e8e0f0'], closed_eyeblossom: ['flower', '#5a4a6a'],
    poppy: ['flower', '#d03030'], blue_orchid: ['flower', '#3ab3da'], allium: ['flower', '#c74ebd'],
    azure_bluet: ['flower', '#9db8e8'], red_tulip: ['flower', '#d03030'],
    orange_tulip: ['flower', '#f9801d'], white_tulip: ['flower', '#e8e8e8'], pink_tulip: ['flower', '#f38baa'],
    oxeye_daisy: ['flower', '#e8e8e8'], cornflower: ['flower', '#4a6ad8'],
    lily_of_the_valley: ['flower', '#e8e8f0'], wither_rose: ['flower', '#1d1d21'],
    torchflower: ['flower', '#e88a2a'], pitcher_plant: ['flower', '#8a5fd0'],
    spore_blossom: ['flower', '#f0a0d0'], sunflower: ['flower', '#f5c83a'], lilac: ['flower', '#b88ad0'],
    rose_bush: ['flower', '#d0303a'], peony: ['flower', '#f0a0c0'],
    brown_mushroom: ['mushroom', '#8a5a3a'], red_mushroom: ['mushroom', '#b03030'],
    shelf_mushroom: ['mushroom', '#b06a3a'], crimson_fungus: ['mushroom', '#7a2030'], warped_fungus: ['mushroom', '#2a7a6a'],
    crimson_roots: ['vine', '#a03040'], warped_roots: ['vine', '#2a8a7a'],
    nether_sprouts: ['vine', '#2a8a7a'], weeping_vines: ['vine', '#a03040'], twisting_vines: ['vine', '#2a8a7a'],
    sugar_cane: ['tallgrass', '#8ac04a'], kelp: ['vine', '#2a6a3a'], bamboo: ['tallgrass', '#8aa03a'],
    pink_petals: ['tallgrass', '#f0a0b8'], wildflowers: ['flower', '#d8c83a'],
    leaf_litter: ['tallgrass', '#a86a2a'], hanging_roots: ['vine', '#9a8a6a'],
    pale_hanging_moss: ['vine', '#b4bfa4'], glow_lichen: ['vine', '#7ad0c0'],
    vine: ['vine', '#3a7a2a'], dead_bush: ['deadbush'], firefly_bush: ['tallgrass', '#3a7a2a'],
    short_grass: ['tallgrass', '#5d9a3a'], tall_grass: ['tallgrass', '#54953a'],
    short_dry_grass: ['tallgrass', '#b8a04a'], tall_dry_grass: ['tallgrass', '#b0923a'],
    fern: ['tallgrass', '#4a8a3a'], large_fern: ['tallgrass', '#4a8a3a'],
    seagrass: ['tallgrass', '#3a8a5a'], bush: ['tallgrass', '#3f7a2a'], red_shrub: ['flower', '#d04a3a'],
    azalea: ['flower', '#e8a0b0'], flowering_azalea: ['flower', '#e8a0b0'],
    oak_sapling: ['sapling'], spruce_sapling: ['sapling'], birch_sapling: ['sapling'],
    jungle_sapling: ['sapling'], acacia_sapling: ['sapling'], cherry_sapling: ['sapling'],
    dark_oak_sapling: ['sapling'], pale_oak_sapling: ['sapling'], poplar_sapling: ['sapling'],
    mangrove_propagule: ['sapling'],
    cobweb: ['vine', '#e8e8e8'], sea_pickle: ['mushroom', '#6a9a4a'],
    tube_coral: ['flower', '#3757ad'], brain_coral: ['flower', '#c35fbf'], bubble_coral: ['flower', '#d054d0'],
    fire_coral: ['flower', '#cf3a3a'], horn_coral: ['flower', '#d0c53a'],
    dead_brain_coral: ['flower', '#8a8078'], dead_bubble_coral: ['flower', '#8a8078'],
    dead_fire_coral: ['flower', '#8a8078'], dead_horn_coral: ['flower', '#8a8078'], dead_tube_coral: ['flower', '#8a8078'],
    tube_coral_fan: ['flower', '#3757ad'], brain_coral_fan: ['flower', '#c35fbf'], bubble_coral_fan: ['flower', '#d054d0'],
    fire_coral_fan: ['flower', '#cf3a3a'], horn_coral_fan: ['flower', '#d0c53a'],
    dead_tube_coral_fan: ['flower', '#8a8078'], dead_brain_coral_fan: ['flower', '#8a8078'],
    dead_bubble_coral_fan: ['flower', '#8a8078'], dead_fire_coral_fan: ['flower', '#8a8078'],
    dead_horn_coral_fan: ['flower', '#8a8078'],
    dried_ghast: ['vine', '#8a8a7a'], cactus_flower: ['flower', '#f0a0b8'],
    pointed_dripstone: ['vine', '#96826d'], sulfur_spike: ['vine', '#d9c53e'],
    resin_clump: ['vine', '#e8802a'],
    torch: ['torch'], soul_torch: ['torchSoul'], copper_torch: ['torchCopper'], redstone_torch: ['torchRed'],
    small_amethyst_bud: ['flower', '#b08ae8'], medium_amethyst_bud: ['flower', '#a078e0'], large_amethyst_bud: ['flower', '#9068d8'],
  };

  /* ---------- items (non-placeable) ---------- */
  const ITEM_RES = [
    /_spawn_egg$/, /_sword$/, /_shovel$/, /_pickaxe$/, /_axe$/, /_hoe$/, /_spear$/,
    /_helmet$/, /_chestplate$/, /_leggings$/, /_boots$/, /_horse_armor$/, /_nautilus_armor$/,
    /_ingot$/, /_nugget$/, /_scute$/, /_bundle$/, /_cushion$/, /_harness$/, /_armor$/,
    /_bucket$/, /_dye$/, /_banner_pattern$/, /_smithing_template$/, /_pottery_sherd$/,
    /^minecraft:(potion|splash_potion|lingering_potion|tipped_arrow)\[/,
    /^minecraft:(music_disc_|disc_fragment_)/,
    /^minecraft:(stick|coal|charcoal|diamond|emerald|lapis_lazuli|quartz|amethyst_shard|raw_iron|raw_copper|raw_gold|netherite_ingot|netherite_scrap|brick|clay_ball|resin_brick|nether_brick|prismarine_shard|prismarine_crystals|flint|gunpowder|string|feather|leather|slime_ball|ender_pearl|blaze_rod|blaze_powder|ghast_tear|nether_wart|glass_bottle|spider_eye|fermented_spider_eye|magma_cream|echo_shard|brush|shears|flint_and_steel|bowl|mace|elytra|shield|totem_of_undying|shulker_shell|debug_stick|nether_star|dragon_breath|ominous_bottle|experience_bottle|fire_charge|wind_charge|writable_book|enchanted_book|book|paper|map|compass|recovery_compass|clock|spyglass|fishing_rod|carrot_on_a_stick|warped_fungus_on_a_stick|lead|name_tag|saddle|minecart|chest_minecart|furnace_minecart|tnt_minecart|hopper_minecart|command_block_minecart|heavy_core|heart_of_the_sea|nautilus_shell|crossbow|bow|arrow|spectral_arrow|snowball|wheat|wheat_seeds|pumpkin_seeds|melon_seeds|beetroot_seeds|torchflower_seeds|pitcher_pod|cocoa_beans|bone_meal|bone|sugar|egg|blue_egg|brown_egg|apple|bread|golden_apple|enchanted_golden_apple|golden_carrot|carrot|potato|baked_potato|poisonous_potato|beetroot|beetroot_soup|mushroom_stew|rabbit_stew|suspicious_stew|melon_slice|glistering_melon_slice|cookie|pumpkin_pie|porkchop|cooked_porkchop|beef|cooked_beef|chicken|cooked_chicken|mutton|cooked_mutton|rabbit|cooked_rabbit|rabbit_foot|rabbit_hide|cod|cooked_cod|salmon|cooked_salmon|tropical_fish|pufferfish|dried_kelp|sweet_berries|glow_berries|honey_bottle|honeycomb|milk_bucket|water_bucket|lava_bucket|powder_snow_bucket|pufferfish_bucket|salmon_bucket|cod_bucket|tropical_fish_bucket|axolotl_bucket|sulfur_cube_bucket|tadpole_bucket|ink_sac|glow_ink_sac|firework_rocket|firework_star|chorus_fruit|popped_chorus_fruit|phantom_membrane|breeze_rod|trial_key|ominous_trial_key|goat_horn|item_frame|glow_item_frame|painting|flower_pot|armor_stand|end_crystal|glowstone_dust|turtle_helmet|wolf_armor)$/,
    /_boat$|_chest_boat$|_raft$|_chest_raft$/
  ];
  const isItem = id => ITEM_RES.some(re => re.test(id));

  function itemKind(id) {
    const bare = bareOf(id);
    if (/^(potion|splash_potion|lingering_potion)/.test(bare)) return 'potion';
    if (/_spawn_egg$/.test(bare) || bare === 'egg' || bare === 'blue_egg' || bare === 'brown_egg') return 'egg';
    if (/music_disc_|disc_fragment/.test(bare)) return 'disc';
    if (/_sword$|_spear$|mace|trident/.test(bare)) return 'sword';
    if (/_pickaxe$/.test(bare)) return 'pickaxe';
    if (/_axe$/.test(bare)) return 'axe';
    if (/_shovel$/.test(bare)) return 'shovel';
    if (/_hoe$/.test(bare)) return 'hoe';
    if (/_helmet$/.test(bare)) return 'helm';
    if (/_chestplate$/.test(bare)) return 'chest';
    if (/_leggings$/.test(bare)) return 'legs';
    if (/_boots$/.test(bare)) return 'boots';
    if (/_bucket$/.test(bare)) return 'bucket';
    if (/bow$|crossbow$/.test(bare)) return 'bow';
    if (/arrow$/.test(bare)) return 'arrow';
    if (/ingot$/.test(bare)) return 'ingot';
    if (/_dye$|bone_meal|gunpowder|glowstone_dust|blaze_powder|sugar|redstone$/.test(bare)) return 'dust';
    if (/apple|berries|carrot|potato|beetroot|bread|cookie|melon_slice|kelp$|wheat$/.test(bare)) return 'food';
    if (/stew$|_soup$/.test(bare)) return 'stew';
    if (/porkchop|beef|chicken|mutton|rabbit$|cod$|salmon$|fish$|rotten_flesh/.test(bare)) return 'meat';
    if (/_boat$|_raft$|minecart/.test(bare)) return 'cart';
    if (/_scute$|leather|rabbit_hide|string$|feather/.test(bare)) return 'pouch';
    if (/book|paper|map$|writable/.test(bare)) return 'book';
    if (/pearl|shard|crystal|echo/.test(bare)) return 'gem';
    if (/_pattern$|_smithing_template$|_pottery_sherd$/.test(bare)) return 'gem';
    return 'misc';
  }

  /* ---------- tile resolution ---------- */
  function painterOf(entry) {
    const [type, c1, c2] = entry;
    switch (type) {
      case 'noise': return P.noise(c1, 0.12);
      case 'cobble': return (set, rnd) => {
        P.noise(darken(c1, 0.45), 0.1)(set, rnd);
        const spots = [[2, 2, 4, 3], [9, 1, 5, 3], [1, 7, 5, 4], [8, 6, 3, 3], [12, 7, 3, 4], [3, 12, 5, 3], [10, 12, 5, 3]];
        const [r, g, b] = P.hexToRgb(c1);
        for (const [sx, sy, w, h] of spots) {
          for (let y = sy; y < sy + h && y < 16; y++) for (let x = sx; x < sx + w && x < 16; x++) {
            const edge = (x === sx || y === sy || x === sx + w - 1 || y === sy + h - 1);
            const v = (1 - 0.12 + rnd() * 0.24) * (edge ? 0.72 : 1.05);
            set(x, y, r * v, g * v, b * v);
          }
        }
      };
      case 'polished': return P.polished(c1);
      case 'bricks': return P.bricks(c1, c2);
      case 'tiles': return P.tilesPattern(c1);
      case 'chiseled': return P.chiseled(c1);
      case 'logSide': return P.logSide(c1);
      case 'speckle': return P.speckle(c1, c2);
      case 'metal': return P.metal(c1);
      case 'planks': return P.planks(c1);
      case 'glassy': return P.glassy(c1, c2 == null ? 150 : c2);
      case 'glassyIce': return P.glassy(c1, 210);
      case 'ore': return P.ore(c1, c2);
      case 'gem': return P.gemBlock(c1);
      case 'streaks': return P.streaksP(c1, c2);
      case 'glow': return P.glowP();
      case 'tnt': return P.tntP();
      case 'furnace': return P.furnaceP();
      case 'crafting': return P.craftingP();
      case 'pumpkin': return P.pumpkinP(false, false);
      case 'carved': return P.pumpkinP(true, false);
      case 'jack': return P.pumpkinP(true, true);
      case 'melon': return P.melonP();
      case 'cactus': return P.cactusP();
      case 'hay': return P.hayP();
      case 'slime': return P.slimeP(c1);
      case 'gravel': return P.gravelP();
      case 'coal': return P.coalBlockP();
      case 'rs': return P.rsBlockP();
      case 'rsRepeater': return P.rsRepeaterP();
      case 'rsComparator': return P.rsComparatorP();
      case 'rsObserver': return P.rsObserverFaceP();
      case 'rsDispenser': return P.rsDispenserP(false);
      case 'rsDropper': return P.rsDispenserP(true);
      case 'rsHopper': return P.rsHopperP();
      case 'rsPiston': return P.rsPistonTopP(false);
      case 'rsPistonSticky': return P.rsPistonTopP(true);
      case 'rsNote': return P.rsNoteP();
      case 'rsTarget': return P.rsTargetP();
      case 'rsDaylight': return P.rsDaylightP();
      case 'rsSculk': return P.rsSculkWaveP();
      case 'rsLever': return P.rsLeverP();
      case 'rsButton': return P.rsButtonP(c1);
      case 'rsPlate': return P.rsPlateP(c1);
      case 'rsDust': return P.rsDustP();
      case 'rsTorch': return P.rsTorchP('yellow');
      case 'rsSoulTorch': return P.rsTorchP('soul');
      case 'rsCopperTorch': return P.rsTorchP('copper');
      case 'bedrock': return (set, rnd) => {
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const v = 0.5 + ((rnd() * 3) | 0) * 0.35;
          set(x, y, 62 * v, 62 * v, 66 * v);
        }
      };
      default: return P.noise(c1 || '#888888');
    }
  }
  const baseTileCache = new Map();
  function baseTiles(bare) {
    if (baseTileCache.has(bare)) return baseTileCache.get(bare);
    let spec = null;
    /* dedicated redstone component faces */
    if (/_button$/.test(bare)) {
      const wood = bare.replace(/_button$/, '');
      let col = '#9a9a9e';
      if (wood === 'polished_blackstone') col = '#2e2831';
      else if (WOODS[wood]) col = WOODS[wood].planks;
      spec = { side: mk('btn:' + bare, P.rsButtonP(col)) };
    } else if (/_pressure_plate$/.test(bare)) {
      const wood = bare.replace(/_pressure_plate$/, '');
      let col = '#9a9a9e';
      if (wood === 'polished_blackstone') col = '#2e2831';
      else if (wood === 'light_weighted') col = '#f5d84a';
      else if (wood === 'heavy_weighted') col = '#d8d8d8';
      else if (WOODS[wood]) col = WOODS[wood].planks;
      spec = { side: mk('plt:' + bare, P.rsPlateP(col)) };
    } else if (bare === 'redstone') {
      spec = { side: mk('rsd', P.rsDustP()) };
    }
    if (spec) {
      const tiles = [spec.side, spec.side, spec.side, spec.side, spec.side, spec.side];
      baseTileCache.set(bare, tiles);
      return tiles;
    }
    const stripped = bare.replace(/_(slab|stairs|wall|hanging_sign|fence_gate|fence|trapdoor|candle|pressure_plate|button|door|pane|bed|lantern|sign)$/, '');
    const tryStone = k => {
      if (!spec && STONES[k]) { spec = { side: mk('st:' + k, painterOf(STONES[k])) }; return true; }
      return false;
    };
    tryStone(bare) || tryStone(stripped) || tryStone(stripped + 's') ||
      (stripped.endsWith('_brick') && tryStone(stripped + 's'));

    if (!spec) {
      const m = bare.match(/^(deepslate_)?(\w+)_ore$/);
      if (m && ORE_COLORS[m[2]]) spec = { side: mk('ore:' + bare, P.ore(m[1] ? '#47474b' : '#7f7f83', ORE_COLORS[m[2]])) };
    }
    if (!spec) for (const w in WOODS) {
      const hit = b => b === w || b === w + '_planks' || b === w + '_shelf';
      if (hit(bare) || hit(stripped)) { spec = { side: mk('pl:' + w, P.planks(WOODS[w].planks)) }; break; }
      if (bare === w + '_log' || bare === w + '_stem') {
        spec = { side: mk('lb:' + w, P.logSide(WOODS[w].bark)), top: mk('lt:' + w, P.logTop(mixHex(WOODS[w].planks, WOODS[w].bark, 0.25), WOODS[w].bark)) }; break;
      }
      if (bare === w + '_wood' || bare === w + '_hyphae') { spec = { side: mk('lb:' + w, P.logSide(WOODS[w].bark)) }; break; }
      if (bare === 'stripped_' + w + '_log' || bare === 'stripped_' + w + '_stem') {
        spec = { side: mk('slb:' + w, P.logSide(WOODS[w].planks)), top: mk('slt:' + w, P.logTop(WOODS[w].planks, mixHex(WOODS[w].planks, WOODS[w].bark, 0.4))) }; break;
      }
      if (bare === 'stripped_' + w + '_wood' || bare === 'stripped_' + w + '_hyphae') { spec = { side: mk('slb:' + w, P.logSide(WOODS[w].planks)) }; break; }
      if (bare === 'stripped_bamboo_block') { spec = { side: mk('slb:bamboo', P.logSide(WOODS.bamboo.planks)) }; break; }
      if (bare === 'bamboo_block') {
        spec = { side: mk('lb:bamboo', P.logSide(WOODS.bamboo.bark)), top: mk('lt:bamboo', P.logTop(WOODS.bamboo.planks, WOODS.bamboo.bark)) }; break;
      }
      if (bare === 'bamboo_mosaic' || bare === 'bamboo_mosaic_slab' || bare === 'bamboo_mosaic_stairs') {
        spec = { side: mk('tz:bamboo', P.tilesPattern(WOODS.bamboo.planks)) }; break;
      }
      if (bare === w + '_leaves') { spec = { side: mk('lv:' + w, P.leavesP(LEAF_COLORS[w] || '#3a7626')) }; break; }
    }
    if (!spec) {
      const col = colorOf(bare);
      const isGlassy = /glass/.test(bare);
      if (col && (bare.includes('terracotta') || bare.includes('glazed'))) spec = { side: mk('tc:' + col, P.noise(muted(col), 0.10)) };
      else if (col && bare.includes('concrete_powder')) spec = { side: mk('cp:' + col, P.noise(col, 0.18)) };
      else if (col && bare.includes('concrete')) spec = { side: mk('cc:' + col, P.noise(col, 0.04)) };
      else if (col && (bare.includes('stained_glass'))) spec = { side: mk('sg:' + col, P.glassy(col, 150)) };
      else if (col && (bare.includes('shulker'))) spec = { side: mk('sh:' + col, P.noise(col, 0.10)) };
      else if (col && (bare.includes('wool') || bare.includes('carpet') || bare.includes('bed') ||
               bare.includes('banner') || bare.includes('harness') || bare.includes('cushion') || bare.includes('bundle'))) {
        spec = { side: mk('wl:' + col, P.noise(col, 0.07)) };
      }
      else if (col && bare.includes('candle')) spec = { side: mk('cd:' + col, P.noise(lighten(col, 0.35), 0.10)) };
      else if (isGlassy && !col) spec = { side: mk('gl', P.glassy('#e1f0fa', 60)) };
    }
    if (!spec && bare === 'grass_block') {
      spec = { side: VCTextures.addTile('grass_side', (set, rnd) => {
        P.noise('#866040', 0.16)(set, rnd);
        for (let x = 0; x < 16; x++) {
          const depth = 2 + ((x * 31 + 7) % 3);
          for (let y = 0; y < depth; y++) {
            const v = 1 - 0.15 + rnd() * 0.3;
            const f = y === depth - 1 ? 0.8 : 1;
            set(x, y, 100 * v * f, 168 * v * f, 62 * v * f);
          }
        }
      }), top: VCTextures.addTile('grass_top', P.noise('#64a838', 0.14, 0.12, 0.72)), bottom: VCTextures.addTile('dirt', P.noise('#866040', 0.18, 0.06, 1.25)) };
    }
    if (!spec) {
      const col = hslHex(hashHue(bare), 0.38, 0.5);
      spec = { side: mk('hsh:' + bare, P.noise(col, 0.12)) };
    }
    const tiles = spec.top
      ? [spec.side, spec.side, spec.top, spec.bottom || spec.top, spec.side, spec.side]
      : [spec.side, spec.side, spec.side, spec.side, spec.side, spec.side];
    baseTileCache.set(bare, tiles);
    return tiles;
  }

  function specFor(id, name) {
    const bare = bareOf(id);
    const has = re => re.test(bare) || (name && re.test(name));

    let shape = 'cube';
    if (/_slab$/.test(bare) || has(/плита|Плита/)) shape = 'slab';
    else if (/_stairs$/.test(bare) || has(/ступеньк|Ступеньки/)) shape = 'stairs';
    else if (/_wall$/.test(bare) || has(/ограда|Ограда/)) shape = 'wall';
    else if (/_fence(_gate)?$/.test(bare) || has(/забор|Забор|ворота|Ворота/)) shape = 'fence';
    else if (/_pane$/.test(bare) || /_bars$/.test(bare) || /_chain$/.test(bare) ||
             bare === 'ladder' || /_door$/.test(bare) || has(/панель/)) shape = 'pane';
    else if (/_carpet$/.test(bare) || bare === 'snow' || bare === 'sculk_vein' ||
             /redstone$/.test(bare) || /rail$/.test(bare) || bare === 'frogspawn' || bare === 'lily_pad') shape = 'carpet';
    else if (/_candle$/.test(bare) || bare === 'candle') shape = 'candle';
    else if (/_torch$/.test(bare) || bare === 'torch') shape = 'torch';
    else if (bare === 'lever') shape = 'torch';   // small stick shape
    else if (/_button$/.test(bare) || bare === 'tripwire_hook') shape = 'plate';
    else if (/_pressure_plate$/.test(bare) || has(/пластина/)) shape = 'plate';
    else if (/_trapdoor$/.test(bare)) shape = 'trapdoor';
    else if (/_bed$/.test(bare) || has(/кровать/)) shape = 'bed';
    else if (/_lantern$/.test(bare)) shape = 'lantern';
    else if (has(/табличка|флаг/)) shape = 'cross';
    if (shape === 'cube' && CROSS_SPEC[bare]) shape = 'cross';

    if (shape === 'cross') {
      const cs = CROSS_SPEC[bare];
      let painter = null;
      if (cs) {
        if (cs[0] === 'flower') painter = mk('fl:' + cs[1], P.flower(cs[1]));
        else if (cs[0] === 'sapling') painter = mk('sp', P.sapling());
        else if (cs[0] === 'tallgrass') painter = mk('tg:' + cs[1], P.tallGrass(cs[1]));
        else if (cs[0] === 'mushroom') painter = mk('mu:' + cs[1], P.mushroomP(cs[1]));
        else if (cs[0] === 'deadbush') painter = mk('db', P.deadBushP());
        else if (cs[0] === 'vine') painter = mk('vn:' + cs[1], P.vineP(cs[1]));
        else if (cs[0] === 'torch') painter = mk('tor', P.rsTorchP('yellow'));
        else if (cs[0] === 'torchSoul') painter = mk('torS', P.rsTorchP('soul'));
        else if (cs[0] === 'torchCopper') painter = mk('torC', P.rsTorchP('copper'));
        else if (cs[0] === 'torchRed') painter = mk('torR', P.rsTorchP('red'));
      }
      if (!painter) painter = baseTiles(bare)[0];
      return { shape: 'cross', tiles: [painter, painter, painter, painter, painter, painter], solid: false };
    }

    return { shape, tiles: baseTiles(bare), solid: shape !== 'plate' };
  }

  /* ---------- parse catalog & register ---------- */
  const CATALOG = [CATALOG_P1, CATALOG_P2, CATALOG_P3, CATALOG_P4, CATALOG_P5, CATALOG_P6].join('\n');
  const entries = [];
  const seen = new Set();
  let nextId = 100;

  for (const line of CATALOG.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    const sep = t.lastIndexOf('|');
    if (sep < 0) continue;
    const name = t.slice(0, sep).trim();
    const id = t.slice(sep + 1).trim();
    const dup = name + '|' + id;
    if (seen.has(dup)) continue;
    seen.add(dup);

    if (isItem(id)) { entries.push({ name, id, blockId: null, kind: itemKind(id) }); continue; }

    const spec = specFor(id, name);
    if (!spec) { entries.push({ name, id, blockId: null, kind: 'misc' }); continue; }
    const numId = nextId++;
    const bare = bareOf(id);
    const glassyCube = spec.shape === 'cube' && /glass|slime|honey|barrier|light|structure_void|conduit|beacon/.test(bare);
    BLOCK_DEF[numId] = {
      name,
      tiles: spec.tiles,
      solid: spec.solid !== false,
      opaque: spec.shape === 'cube' && !glassyCube,
      ao: spec.shape === 'cube' && !glassyCube,
      shape: spec.shape === 'cube' ? undefined : spec.shape,
      glass: glassyCube,
      sound: 'stone'
    };
    const def = BLOCK_DEF[numId];
    /* special behaviours */
    if (bare === 'scaffolding') { def.shape = 'cross'; def.solid = false; def.opaque = false; def.ao = false; def.climbable = true; }
    else if (bare === 'ladder') { def.solid = false; def.climbable = true; }
    if (bare === 'slime_block') def.slime = true;
    if (bare === 'honey_block') def.honey = true;
    entries.push({ name, id, blockId: numId, shape: spec.shape });
  }

  const api = { entries, bareOf, colorOf, specFor, itemKind };
  window.VCInvData = api;   // world.js reads catalog ids from here
  return api;
})();
;try{console.log('VCMARK:inventory');}catch(e){}
