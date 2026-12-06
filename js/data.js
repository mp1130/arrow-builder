// Arrow Lab data: shafts, components, purposes, rules.
// src: 'mfr' = manufacturer published spec, 'typ' = typical value (weigh yours to confirm), 'est' = estimated.

const s = (spine, gpi, od, extra = {}) => ({ spine, gpi, od, ...extra });

// Outside diameter estimate from inside diameter and GPI (carbon about 1.55 g/cc).
export function estOD(id, gpi) {
  return Math.sqrt(id * id + 0.003248 * gpi);
}

// ---------------------------------------------------------------------------
// SHAFTS
// system: which insert/nock family fits. id = inside diameter (in).
// use: hunt, target, 3d, trad, xbow
// ---------------------------------------------------------------------------
export const SHAFTS = [
  // ---------------- Easton ----------------
  { id: 'e_axis5', brand: 'Easton', model: '5MM Axis (Axis, Axis Sport, Match Grade)', system: '5mm', idIn: 0.204,
    use: ['hunt', '3d'], straight: '.003 / .001 (Match Grade)', wtTol: 0.5,
    sizes: [s(200, 12.0, 0.286), s(260, 11.5, 0.280), s(300, 10.7, 0.275), s(340, 9.5, 0.267), s(400, 9.0, 0.264), s(500, 8.1, 0.258), s(600, 7.2, 0.253)],
    defInsert: 'e_hit5', defNock: 'e_x5', src: 'Easton 2024 hunting catalog' },
  { id: 'e_fmj5', finish: 'metal', brand: 'Easton', model: '5MM FMJ', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.003', wtTol: 1,
    sizes: [s(300, 12.0, 0.273), s(340, 11.3, 0.269), s(400, 10.2, 0.263), s(500, 9.1, 0.256)],
    defInsert: 'e_hit5', defNock: 'e_x5', src: 'Easton 2024 hunting catalog' },
  { id: 'e_fmj5dg', finish: 'metal', brand: 'Easton', model: '5MM FMJ Dangerous Game', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.003', wtTol: 1,
    sizes: [s(250, 17.7, 0.290)], defInsert: 'e_hit5', defNock: 'e_x5', src: 'Easton 2024 hunting catalog' },
  { id: 'e_fmj4', finish: 'metal', brand: 'Easton', model: '4MM FMJ', system: '4mm', idIn: 0.166, use: ['hunt'], straight: '.003', wtTol: 1,
    sizes: [s(250, 12.3, 0.247), s(300, 11.7, 0.244), s(340, 11.0, 0.240), s(400, 9.8, 0.234)],
    defInsert: 'e_d6hit4', defNock: 'e_micro4', src: 'Easton 2024 hunting catalog' },
  { id: 'e_axislr4', brand: 'Easton', model: '4MM Axis Long Range', system: '4mm', idIn: 0.166, use: ['hunt', '3d'], straight: '.003 / .001', wtTol: 0.5,
    sizes: [s(250, 9.8, 0.244), s(300, 9.3, 0.241), s(340, 8.3, 0.234), s(400, 7.6, 0.229)],
    defInsert: 'e_d6hit4', defNock: 'e_micro4', src: 'Easton 2024 hunting catalog' },
  { id: 'e_x10pp', brand: 'Easton', model: 'X10 Parallel Pro (4MM)', system: '4mm', idIn: 0.166, use: ['target', '3d'], straight: '.001', wtTol: 0.5,
    sizes: [s(250, 10.8, 0.245), s(300, 9.5, 0.236), s(340, 8.9, 0.231), s(380, 8.3, 0.227), s(420, 7.8, 0.224), s(470, 7.3, 0.220), s(520, 7.0, 0.217), s(570, 6.6, 0.215), s(610, 7.3, 0.218), s(660, 6.9, 0.215)],
    defInsert: 'e_d6hit4', defNock: 'e_micro4', src: 'Easton 2024 and 2026 catalogs' },
  { id: 'e_sonic6', brand: 'Easton', model: 'Sonic 6.0', system: '6mm', idIn: 0.232, use: ['hunt', '3d'], straight: '.003', wtTol: 1,
    sizes: [s(250, 9.5, 0.291), s(300, 8.8, 0.286), s(340, 7.8, 0.279), s(400, 7.2, 0.275), s(500, 6.7, 0.273), s(600, 5.8, 0.268)],
    defInsert: 'e_rps6', defNock: 'e_h6', src: 'Easton 2024 hunting catalog' },
  { id: 'e_65', brand: 'Easton', model: '6.5 (Hunter Classic, Bowhunter, Match Grade)', system: 'std', idIn: 0.246, use: ['hunt'], straight: '.003 / .001', wtTol: 1,
    sizes: [s(250, 10.0, 0.301), s(300, 9.5, 0.300), s(340, 9.3, 0.298), s(400, 8.4, 0.294), s(500, 7.3, 0.287)],
    defInsert: 'e_ins65', defNock: 'e_micro65', src: 'Easton 2024 hunting catalog' },
  { id: 'e_65wo', finish: 'white', brand: 'Easton', model: '6.5 Whiteout', system: 'std', idIn: 0.246, use: ['hunt'], straight: '.003', wtTol: 1,
    sizes: [s(300, 9.6, 0.301), s(340, 8.8, 0.298), s(400, 8.1, 0.294), s(500, 7.5, 0.291)],
    defInsert: 'e_ins65', defNock: 'e_micro65', src: 'Easton 2024 hunting catalog' },
  { id: 'e_legacy5', finish: 'woodgrain', brand: 'Easton', model: '5MM Carbon Legacy (traditional)', system: '5mm', idIn: 0.204, use: ['trad', 'hunt'], straight: '.003', wtTol: 1,
    sizes: [s(340, 9.8, 0.272), s(400, 8.9, 0.267), s(500, 8.0, 0.261), s(600, 7.0, 0.256), s(700, 6.8, 0.254)],
    defInsert: 'e_hit5', defNock: 'e_x5', src: 'Easton 2024 hunting catalog' },
  { id: 'e_legacy65', finish: 'woodgrain', brand: 'Easton', model: '6.5MM Carbon Legacy (traditional)', system: 'std', idIn: 0.246, use: ['trad', 'hunt'], straight: '.003', wtTol: 1,
    sizes: [s(340, 10.1, 0.307), s(400, 9.3, 0.301), s(500, 8.3, 0.296), s(600, 7.5, 0.291), s(700, 7.1, 0.289)],
    defInsert: 'e_ins65', defNock: 'e_super3d', src: 'Easton 2024 hunting catalog' },
  { id: 'e_sd19', brand: 'Easton', model: 'Superdrive 19', system: 'sd19', idIn: 0.2, use: ['target', '3d'], straight: '.002', wtTol: 1,
    sizes: [s(330, 8.3, 0.281), s(380, 7.8, 0.278), s(460, 6.9, 0.273)],
    defInsert: 'gen_target_ins', defNock: 'e_g4', src: 'Easton product page' },
  { id: 'e_sd23', brand: 'Easton', model: 'Superdrive 23 (indoor / 3D)', system: 'sd23', idIn: 0.3, use: ['target', '3d'], straight: '.002', wtTol: 1,
    sizes: [s(325, 7.4, 0.361), s(375, 6.9, 0.359), s(475, 6.4, 0.356)],
    defInsert: 'e_sd23ins', defNock: 'e_pin25', src: 'Easton product page' },
  { id: 'e_sd25', brand: 'Easton', model: 'Superdrive 25 (indoor / 3D)', system: 'sd25', idIn: 0.33, use: ['target', '3d'], straight: '.002', wtTol: 1,
    sizes: [s(290, 7.8, 0.396)], defInsert: 'e_sd25ins', defNock: 'e_pin25', src: 'Easton product page' },
  { id: 'e_avance', brand: 'Easton', model: 'Avance (4MM target)', system: '4mm', idIn: 0.166, use: ['target', 'trad'], straight: '.003', wtTol: 1,
    sizes: [[340, 8.8], [400, 7.9], [450, 7.4], [500, 6.9], [550, 6.5], [660, 6.2], [730, 5.7], [810, 5.5], [900, 5.2], [1000, 4.9], [1400, 4.2], [1600, 3.8], [1800, 3.6], [2000, 3.4]]
      .map(([sp, g]) => s(sp, g, +estOD(0.166, g).toFixed(3), { odEst: true })),
    defInsert: 'e_d6hit4', defNock: 'e_micro4', src: 'Easton 2026 catalog (OD estimated)' },
  { id: 'e_gamegetter', finish: 'camo', brand: 'Easton', model: 'XX75 Gamegetter (aluminum)', system: 'alu', idIn: 0.25, use: ['hunt', 'trad'], straight: '.003', wtTol: 2,
    sizes: [s(340, 11.7, 0.296), s(400, 10.6, 0.291), s(500, 10.0, 0.289)],
    defInsert: 'gen_rps_alu', defNock: 'e_super3d', src: 'Easton 2024 hunting catalog' },
  { id: 'e_camohunter', finish: 'camo', brand: 'Easton', model: 'XX75 Camo Hunter (aluminum, by size)', system: 'alu', idIn: 0.25, use: ['hunt', 'trad'], straight: '.003', wtTol: 2,
    sizes: [s(627, 10.0, 0.297, { label: '1916' }), s(537, 10.6, 0.3125, { label: '2016' }), s(468, 12.3, 0.3125, { label: '2018' }), s(513, 10.4, 0.328, { label: '2114' }),
      s(413, 12.0, 0.328, { label: '2117' }), s(464, 9.8, 0.344, { label: '2213' }), s(425, 10.7, 0.344, { label: '2215' }), s(382, 12.0, 0.344, { label: '2216' }),
      s(342, 13.8, 0.344, { label: '2219' }), s(303, 13.3, 0.359, { label: '2317' }), s(372, 10.5, 0.375, { label: '2413' })],
    defInsert: 'gen_rps_alu', defNock: 'e_super3d', src: 'Easton 2024 hunting catalog' },
  { id: 'e_x7', finish: 'alu', brand: 'Easton', model: 'X7 / XX75 indoor aluminum (23 to 27 series)', system: 'alu', idIn: 0.33, use: ['target'], straight: '.002', wtTol: 1,
    sizes: [s(429, 9.5, 0.359, { label: '2312' }), s(377, 10.7, 0.359, { label: '2314' }), s(340, 11.7, 0.359, { label: '2315' }), s(372, 10.4, 0.375, { label: '2413' }),
      s(329, 10.3, 0.391, { label: '2512' }), s(272, 11.5, 0.406, { label: '2613' }), s(267, 11.3, 0.422, { label: '2712' })],
    defInsert: 'gen_target_ins', defNock: 'e_super3d', src: 'Easton 2024 catalog alloy table' },
  { id: 'e_9mm', brand: 'Easton', model: '9MM crossbow bolt', system: 'xbow', idIn: 0.3, use: ['xbow'], straight: '.003', wtTol: 2,
    sizes: [s(0, 8.9, 0.344, { label: '9MM' })], defInsert: 'e_9mmins', defNock: 'e_halfmoon', src: 'Easton 2024 hunting catalog' },
  { id: 'e_xx75mag', finish: 'alu', brand: 'Easton', model: 'XX75 Magnum crossbow bolt', system: 'xbow', idIn: 0.306, use: ['xbow'], straight: '.003', wtTol: 2,
    sizes: [s(0, 13.8, 0.344, { label: 'XX75 Mag' })], defInsert: 'e_9mmins', defNock: 'e_halfmoon', src: 'Easton 2024 hunting catalog' },

  // ---------------- Gold Tip ----------------
  { id: 'gt_hunterxt', brand: 'Gold Tip', model: 'Hunter XT / Hunter', system: 'std', idIn: 0.246, use: ['hunt'], straight: '.003 (XT) / .006', wtTol: 2,
    sizes: [s(250, 10.6, 0.309), s(300, 9.3, 0.302), s(340, 8.9, 0.300), s(400, 8.2, 0.295), s(500, 7.3, 0.291)],
    defInsert: 'gt_acculite', defNock: 'gt_gtnock', src: 'Gold Tip specs via Lancaster, Pyramyd' },
  { id: 'gt_airstrike', brand: 'Gold Tip', model: 'Airstrike', system: '5mm', idIn: 0.204, use: ['hunt', '3d'], straight: '.001', wtTol: 0.5,
    sizes: [s(250, 9.6, 0.269), s(300, 8.5, 0.262), s(340, 7.8, 0.258), s(400, 7.2, 0.254)],
    defInsert: 'gen_ins_204', defNock: 'aae204', src: 'Gold Tip catalog' },
  { id: 'gt_pierce', brand: 'Gold Tip', model: 'Pierce Platinum / Pierce Tour (4mm)', system: '4mm', idIn: 0.166, use: ['hunt', '3d'], straight: '.001', wtTol: 0.5,
    sizes: [s(250, 9.8, 0.245), s(300, 9.1, 0.240), s(340, 8.3, 0.234), s(400, 7.6, 0.229), s(500, 6.6, 0.222)],
    defInsert: 'gt_bis', defNock: 'gt_gto', src: 'Gold Tip catalog, Lancaster' },
  { id: 'gt_kinetic', brand: 'Gold Tip', model: 'Kinetic Hunter (.204)', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.006', wtTol: 2,
    sizes: [s(200, 11.6, 0.282), s(300, 10.4, 0.274), s(340, 9.9, 0.272), s(400, 9.5, 0.270), s(500, 7.6, 0.258)],
    defInsert: 'gt_accutough', defNock: 'gt_accutoughnock', src: 'Gold Tip catalog, Lancaster' },

  // ---------------- Victory ----------------
  { id: 'v_vaptko', brand: 'Victory', model: 'VAP TKO (4mm)', system: '4mm', idIn: 0.166, use: ['hunt', '3d'], straight: '.001 / .003 / .006', wtTol: 1,
    sizes: [s(175, 13.1, 0.265), s(235, 11.1, 0.252), s(300, 9.5, 0.242), s(350, 8.7, 0.236), s(400, 7.9, 0.231), s(500, 8.0, 0.231)],
    defInsert: 'gen_out4', defNock: 'gen_nock4', src: 'Victory specs via Scheels' },
  { id: 'v_vap', brand: 'Victory', model: 'VAP (Elite, Gamer, Sport)', system: '4mm', idIn: 0.166, use: ['hunt', '3d', 'target'], straight: '.001 / .003 / .006', wtTol: 1,
    sizes: [s(200, 11.3, 0.252), s(250, 9.8, 0.244), s(300, 8.7, 0.237), s(350, 7.8, 0.232), s(400, 7.2, 0.227), s(450, 6.6, 0.223), s(500, 6.1, 0.218), s(600, 5.5, 0.214)],
    defInsert: 'gen_out4', defNock: 'gen_nock4', src: 'Victory specs via Scheels' },
  { id: 'v_vapss', finish: 'steel', brand: 'Victory', model: 'VAP SS (stainless jacket)', system: '4mm', idIn: 0.166, use: ['hunt'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(200, 12.5, 0.256), s(250, 11.0, 0.249), s(300, 9.9, 0.241), s(350, 8.8, 0.234), s(400, 8.6, 0.232)],
    defInsert: 'gen_out4', defNock: 'gen_nock4', src: 'Victory specs via Scheels' },
  { id: 'v_riptko', brand: 'Victory', model: 'RIP TKO (5mm)', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.001 / .003 / .006', wtTol: 1,
    sizes: [s(200, 10.6, 0.276), s(250, 8.9, 0.266), s(300, 8.8, 0.266), s(350, 8.7, 0.265), s(400, 9.0, 0.266)],
    defInsert: 'v_hlrshok', defNock: 'aae204', src: 'Victory specs via Scheels, Lancaster' },
  { id: 'v_rip', brand: 'Victory', model: 'RIP (5mm)', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.003 / .006', wtTol: 2,
    sizes: [s(300, 8.8, +estOD(0.204, 8.8).toFixed(3), { odEst: true }), s(400, 7.5, +estOD(0.204, 7.5).toFixed(3), { odEst: true })],
    defInsert: 'gen_ins_204', defNock: 'aae204', src: 'Victory GPI via EuroOptic (OD estimated)' },
  { id: 'v_ripxv', brand: 'Victory', model: 'RIP XV (5mm)', system: '5mm', idIn: 0.204, use: ['hunt', '3d'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(250, 8.1, +estOD(0.204, 8.1).toFixed(3), { odEst: true }), s(350, 6.4, +estOD(0.204, 6.4).toFixed(3), { odEst: true })],
    defInsert: 'gen_ins_204', defNock: 'aae204', src: 'Victory GPI via EuroOptic (OD estimated)' },
  { id: 'v_vftko', brand: 'Victory', model: 'VF TKO', system: 'std', idIn: 0.245, use: ['hunt'], straight: '.001 / .003 / .006', wtTol: 1,
    sizes: [s(250, 9.4, 0.301), s(300, 9.5, 0.302), s(350, 8.7, 0.297), s(400, 8.1, 0.295)],
    defInsert: 'gen_alu246', defNock: 'bohning_blazer_nock', src: 'Victory specs via Scheels' },
  { id: 'v_vforce', brand: 'Victory', model: 'VForce', system: 'std', idIn: 0.245, use: ['hunt'], straight: '.003 / .006', wtTol: 2,
    sizes: [[250, 10.8], [300, 9.7], [350, 8.7], [400, 8.2]].map(([sp, g]) => s(sp, g, +estOD(0.245, g).toFixed(3), { odEst: true })),
    defInsert: 'gen_alu246', defNock: 'bohning_blazer_nock', src: 'Victory GPI via EuroOptic (OD estimated)' },
  { id: 'v_vtac23', brand: 'Victory', model: 'V-TAC 23 (indoor)', system: 'sd23', idIn: 0.3, use: ['target', '3d'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(380, 6.8, 0.359, { odEst: true })], defInsert: 'e_sd23ins', defNock: 'e_pin25', src: 'Victory GPI via EuroOptic (OD from 23/64 class)' },

  // ---------------- Black Eagle ----------------
  { id: 'be_rampage', brand: 'Black Eagle', model: 'Rampage (5mm)', system: '5mm', idIn: 0.204, use: ['hunt'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(300, 8.7, 0.264), s(350, 8.2, 0.261), s(400, 7.0, 0.253)],
    defInsert: 'gen_ins_204', defNock: 'aae204', src: 'Black Eagle specs via Scheels' },
  { id: 'be_ximpact', brand: 'Black Eagle', model: 'X-Impact (4mm)', system: '4mm', idIn: 0.165, use: ['hunt', '3d', 'target'], straight: '.001', wtTol: 1,
    sizes: [s(200, 11.0, 0.256, { outsertGr: 43 }),
      ...[[250, 9.5, 42], [300, 8.1, 40], [350, 7.4, 44], [400, 6.7, 46], [500, 5.8, 44], [600, 5.9], [700, 5.9], [800, 5.4], [900, 5.1]]
        .map(([sp, g, o]) => s(sp, g, +estOD(0.165, g).toFixed(3), { odEst: true, outsertGr: o }))],
    defInsert: 'be_xout', defNock: 'be_m', src: 'Black Eagle specs via Ribos, OnPoint (OD estimated except 200)' },
  { id: 'be_deepimpact', brand: 'Black Eagle', model: 'Deep Impact (4mm)', system: '4mm', idIn: 0.165, use: ['hunt'], straight: '.001', wtTol: 1,
    sizes: [[300, 11.0], [350, 9.6], [400, 8.6], [500, 7.6]].map(([sp, g]) => s(sp, g, +estOD(0.165, g).toFixed(3), { odEst: true })),
    defInsert: 'be_xout', defNock: 'be_m', src: 'Black Eagle specs via Lancaster (OD estimated)' },
  { id: 'be_outlaw', brand: 'Black Eagle', model: 'Outlaw', system: 'std', idIn: 0.2445, use: ['hunt'], straight: '.003 / .005', wtTol: 2,
    sizes: [s(300, 9.1, 0.300), s(350, 8.6, 0.297), s(400, 8.1, 0.294), s(500, 7.4, 0.285), s(600, 6.8, 0.278)],
    defInsert: 'be_outlawins', defNock: 'be_std', src: 'Black Eagle catalog' },
  { id: 'be_carnivore', brand: 'Black Eagle', model: 'Carnivore', system: 'std', idIn: 0.2445, use: ['hunt'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(250, 9.7, 0.303), s(300, 8.5, 0.296), s(350, 7.5, 0.291), s(400, 6.8, 0.287)],
    defInsert: 'be_outlawins', defNock: 'be_std', src: 'Black Eagle catalog, Pyramyd' },
  { id: 'be_spartan', brand: 'Black Eagle', model: 'Spartan (.224)', system: '.224', idIn: 0.224, use: ['hunt'], straight: '.001 / .003', wtTol: 1,
    sizes: [s(250, 10.0, 0.289, { odEst: true }), s(300, 9.0, 0.283, { odEst: true }), s(350, 8.0, 0.279, { odEst: true }), s(400, 7.2, 0.275, { odEst: true }), s(500, 6.4, 0.272, { odEst: true })],
    defInsert: 'be_spartanss', defNock: 'be_r', src: 'Black Eagle specs via Black Ovis (OD range .272 to .289)' },
  { id: 'be_trad', brand: 'Black Eagle', model: 'Traditional (19/64)', system: 'std', idIn: 0.244, use: ['trad', 'hunt'], straight: '.005', wtTol: 2,
    sizes: [s(350, 9.8, 0.303), s(400, 9.2, 0.301), s(500, 8.5, 0.297), s(600, 7.9, 0.293)],
    defInsert: 'be_outlawins', defNock: 'be_std', src: 'Black Eagle 2024 catalog' },

  // ---------------- Custom ----------------
  { id: 'custom', brand: 'Custom', model: 'Custom shaft (enter your own specs)', system: 'any', idIn: 0.246, use: ['hunt', 'target', '3d', 'trad', 'xbow'], straight: 'n/a', wtTol: 1,
    sizes: [s(340, 9.0, 0.300)], defInsert: 'gen_alu246', defNock: 'bohning_blazer_nock', custom: true, src: 'Your numbers' },
  { id: 'wood', finish: 'wood', brand: 'Custom', model: 'Wood shaft (cedar, enter spine in lbs)', system: 'wood', idIn: 0, use: ['trad'], straight: 'n/a', wtTol: 15,
    sizes: [s(573, 10.5, 0.344)], defInsert: 'none', defNock: 'gen_wood_nock', custom: true, wood: true, src: 'Your numbers' },
];

// ---------------------------------------------------------------------------
// FRONT COMPONENTS (inserts, half-outs, outserts, collars, footers, weights)
// kind: insert | halfout | outsert | collar | footer | weight
// len = length in inches, mat = alu | brass | steel | ti | carbon | plastic
// ---------------------------------------------------------------------------
export const FRONT = [
  { id: 'none', label: 'None', kind: 'none', gr: 0, len: 0, mat: 'alu', sys: ['any'], src: 'mfr' },
  // Easton 5mm
  { id: 'e_hit5', label: 'Easton 5MM HIT insert', kind: 'insert', gr: 16, len: 0.75, mat: 'alu', sys: ['5mm'], src: 'mfr' },
  { id: 'e_d6rps5', label: 'Easton 5MM Deep Six steel RPS insert', kind: 'insert', gr: 25, len: 0.6, mat: 'steel', sys: ['5mm'], src: 'mfr' },
  { id: 'e_brasshit5_50', label: 'Easton 5MM brass HIT (broken to 50 gr)', kind: 'insert', gr: 50, len: 0.85, mat: 'brass', sys: ['5mm'], src: 'mfr' },
  { id: 'e_brasshit5_75', label: 'Easton 5MM brass HIT (75 gr)', kind: 'insert', gr: 75, len: 1.15, mat: 'brass', sys: ['5mm'], src: 'mfr' },
  { id: 'e_ho5al', label: 'Easton 5MM aluminum 8-32 half-out', kind: 'halfout', gr: 25, len: 0.9, mat: 'alu', sys: ['5mm'], src: 'mfr' },
  { id: 'e_ho5st', label: 'Easton 5MM steel 8-32 half-out', kind: 'halfout', gr: 75, len: 0.9, mat: 'steel', sys: ['5mm'], src: 'mfr' },
  // Easton 4mm
  { id: 'e_d6hit4', label: 'Easton 4MM Deep Six steel HIT insert', kind: 'insert', gr: 20, len: 0.6, mat: 'steel', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4al', label: 'Easton 4MM aluminum half-out', kind: 'halfout', gr: 50, len: 1.0, mat: 'alu', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4ti', label: 'Easton 4MM titanium half-out', kind: 'halfout', gr: 55, len: 1.0, mat: 'ti', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4st', label: 'Easton 4MM steel half-out', kind: 'halfout', gr: 95, len: 1.0, mat: 'steel', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4mg75', label: 'Easton 4MM match grade aluminum/steel half-out (75)', kind: 'halfout', gr: 75, len: 1.0, mat: 'steel', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4mg100', label: 'Easton 4MM match grade titanium/steel half-out (100)', kind: 'halfout', gr: 100, len: 1.1, mat: 'ti', sys: ['4mm'], src: 'mfr' },
  { id: 'e_ho4mg150', label: 'Easton 4MM match grade steel/steel half-out (150)', kind: 'halfout', gr: 150, len: 1.2, mat: 'steel', sys: ['4mm'], src: 'mfr' },
  // Easton 6mm / 6.5 / target
  { id: 'e_rps6', label: 'Easton 6MM ST RPS 8-32 insert', kind: 'insert', gr: 18, len: 0.7, mat: 'alu', sys: ['6mm'], src: 'mfr' },
  { id: 'e_brass6_50', label: 'Easton 6MM brass break-off (broken to 50 gr)', kind: 'insert', gr: 50, len: 0.85, mat: 'brass', sys: ['6mm'], src: 'mfr' },
  { id: 'e_brass6_75', label: 'Easton 6MM brass break-off (75 gr)', kind: 'insert', gr: 75, len: 1.15, mat: 'brass', sys: ['6mm'], src: 'mfr' },
  { id: 'e_ins65', label: 'Easton 6.5 insert', kind: 'insert', gr: 23, len: 0.75, mat: 'alu', sys: ['std'], src: 'mfr' },
  { id: 'e_brass65_50', label: 'Easton 6.5 brass insert (50 gr)', kind: 'insert', gr: 50, len: 0.8, mat: 'brass', sys: ['std'], src: 'mfr' },
  { id: 'e_brass65_75', label: 'Easton 6.5 brass insert (75 gr)', kind: 'insert', gr: 75, len: 1.1, mat: 'brass', sys: ['std'], src: 'mfr' },
  { id: 'e_sd23ins', label: 'Easton Superdrive 23 insert', kind: 'insert', gr: 40, len: 0.8, mat: 'alu', sys: ['sd23'], src: 'mfr' },
  { id: 'e_sd25ins', label: 'Easton Superdrive 25 insert', kind: 'insert', gr: 50, len: 0.8, mat: 'alu', sys: ['sd25'], src: 'mfr' },
  { id: 'e_9mmins', label: 'Easton 9MM crossbow insert', kind: 'insert', gr: 61, len: 0.9, mat: 'alu', sys: ['xbow'], src: 'mfr' },
  { id: 'e_9mmbrass', label: 'Easton 9MM brass crossbow insert', kind: 'insert', gr: 100, len: 1.0, mat: 'brass', sys: ['xbow'], src: 'mfr' },
  // Gold Tip
  { id: 'gt_acculite', label: 'Gold Tip Accu-Lite insert (.246)', kind: 'insert', gr: 11.4, len: 0.6, mat: 'alu', sys: ['std'], src: 'mfr' },
  { id: 'gt_brass246', label: 'Gold Tip .246 brass insert (100 gr)', kind: 'insert', gr: 100, len: 1.35, mat: 'brass', sys: ['std'], src: 'mfr' },
  { id: 'gt_accutough', label: 'Gold Tip Accu-Tough insert (.204)', kind: 'insert', gr: 24.8, len: 0.7, mat: 'alu', sys: ['5mm'], src: 'mfr' },
  { id: 'gt_bis', label: 'Gold Tip Ballistic Insert System (Pierce)', kind: 'outsert', gr: 43.5, len: 0.9, mat: 'steel', sys: ['4mm'], src: 'mfr' },
  { id: 'gt_wt10', label: 'Gold Tip weight module +10 gr', kind: 'weight', gr: 10, len: 0.2, mat: 'brass', sys: ['5mm', 'std'], src: 'mfr' },
  { id: 'gt_wt20', label: 'Gold Tip weight module +20 gr', kind: 'weight', gr: 20, len: 0.35, mat: 'brass', sys: ['5mm', 'std'], src: 'mfr' },
  // Victory
  { id: 'v_hlrshok', label: 'Victory HLR Shok insert', kind: 'insert', gr: 50, len: 0.8, mat: 'steel', sys: ['5mm'], src: 'mfr' },
  // Black Eagle
  { id: 'be_spartanss', label: 'Black Eagle Spartan stainless insert', kind: 'insert', gr: 26, len: 0.6, mat: 'steel', sys: ['.224'], src: 'mfr' },
  { id: 'be_brass30', label: 'Black Eagle brass weight +30 gr (Spartan)', kind: 'weight', gr: 30, len: 0.4, mat: 'brass', sys: ['.224'], src: 'mfr' },
  { id: 'be_brass75', label: 'Black Eagle brass weight +75 gr (Spartan)', kind: 'weight', gr: 75, len: 0.9, mat: 'brass', sys: ['.224'], src: 'mfr' },
  { id: 'be_outlawins', label: 'Black Eagle Outlaw / Carnivore insert', kind: 'insert', gr: 14, len: 0.6, mat: 'alu', sys: ['std'], src: 'mfr' },
  { id: 'be_xout', label: 'Black Eagle X-Impact outsert (40 to 46 gr by spine)', kind: 'outsert', gr: 43, len: 0.8, mat: 'alu', sys: ['4mm'], src: 'mfr' },
  { id: 'be_ssout100', label: 'Black Eagle stainless outsert (100 gr)', kind: 'outsert', gr: 100, len: 1.0, mat: 'steel', sys: ['std'], src: 'mfr' },
  // Generic / typical
  { id: 'gen_alu246', label: 'Standard aluminum insert .246 (typical)', kind: 'insert', gr: 15, len: 0.6, mat: 'alu', sys: ['std'], src: 'typ' },
  { id: 'gen_ins_204', label: 'Standard .204 insert (typical)', kind: 'insert', gr: 15, len: 0.6, mat: 'alu', sys: ['5mm'], src: 'typ' },
  { id: 'gen_out4', label: '4mm stock outsert (typical)', kind: 'outsert', gr: 30, len: 0.7, mat: 'alu', sys: ['4mm'], src: 'typ' },
  { id: 'gen_rps_alu', label: 'RPS insert for aluminum (typical)', kind: 'insert', gr: 15, len: 0.6, mat: 'alu', sys: ['alu'], src: 'typ' },
  { id: 'gen_target_ins', label: 'Target insert (typical)', kind: 'insert', gr: 20, len: 0.6, mat: 'alu', sys: ['sd19', 'alu'], src: 'typ' },
  { id: 'gen_brass50', label: 'Brass insert 50 gr (generic)', kind: 'insert', gr: 50, len: 0.8, mat: 'brass', sys: ['std', '5mm', '6mm', 'any'], src: 'typ' },
  { id: 'gen_brass75', label: 'Brass insert 75 gr (generic)', kind: 'insert', gr: 75, len: 1.1, mat: 'brass', sys: ['std', '5mm', '6mm', 'any'], src: 'typ' },
  { id: 'gen_brass100', label: 'Brass insert 100 gr (generic)', kind: 'insert', gr: 100, len: 1.35, mat: 'brass', sys: ['std', '5mm', 'any'], src: 'typ' },
  { id: 'gen_footer_al', label: 'Aluminum footer 2 in (typical)', kind: 'footer', gr: 30, len: 2.0, mat: 'alu', sys: ['any'], src: 'typ' },
  { id: 'gen_footer_c', label: 'Carbon footer 4 in (typical)', kind: 'footer', gr: 22, len: 4.0, mat: 'carbon', sys: ['any'], src: 'typ' },
  { id: 'gen_collar', label: 'Impact collar (typical)', kind: 'collar', gr: 8, len: 0.25, mat: 'alu', sys: ['any'], src: 'typ' },
  { id: 'e_mgcollar13', label: 'Easton match grade HIT collar (13 gr)', kind: 'collar', gr: 13, len: 0.25, mat: 'alu', sys: ['5mm'], src: 'mfr' },
  { id: 'e_mgcollar21', label: 'Easton match grade HIT collar (21 gr)', kind: 'collar', gr: 21, len: 0.3, mat: 'steel', sys: ['5mm'], src: 'mfr' },
];

// ---------------------------------------------------------------------------
// NOCKS (kind: press | pin | lighted | xbow). collar / bushing grains included where the system needs one.
// ---------------------------------------------------------------------------
export const NOCKS = [
  { id: 'e_x5', label: 'Easton 5MM X nock', gr: 9, kind: 'press', sys: ['5mm'], src: 'mfr' },
  { id: 'e_micro4', label: 'Easton 4MM Microlite nock + collar', gr: 6, collarGr: 3, kind: 'press', sys: ['4mm'], src: 'mfr' },
  { id: 'e_g4', label: 'Easton 4MM G nock + collar', gr: 6, collarGr: 3, kind: 'press', sys: ['4mm', 'sd19'], src: 'mfr' },
  { id: 'e_h6', label: 'Easton 6MM H nock', gr: 9, kind: 'press', sys: ['6mm'], src: 'mfr' },
  { id: 'e_micro65', label: 'Easton 6.5MM Microlite nock', gr: 8, kind: 'press', sys: ['std'], src: 'mfr' },
  { id: 'e_super3d', label: 'Easton 3D Super Nock', gr: 13, kind: 'press', sys: ['std', 'alu'], src: 'mfr' },
  { id: 'e_pin25', label: 'Easton Pin nock + Superdrive pin', gr: 2, bushingGr: 14, kind: 'pin', sys: ['sd23', 'sd25', 'alu'], src: 'mfr' },
  { id: 'e_halfmoon', label: 'Easton 9MM half moon nock (crossbow)', gr: 11, kind: 'xbow', sys: ['xbow'], src: 'mfr' },
  { id: 'e_flatback', label: 'Easton 9MM flat back nock (crossbow)', gr: 9, kind: 'xbow', sys: ['xbow'], src: 'mfr' },
  { id: 'gt_gto', label: 'Gold Tip GTO nock + collar', gr: 5.3, collarGr: 2.5, kind: 'press', sys: ['4mm'], src: 'mfr' },
  { id: 'gt_accutoughnock', label: 'Gold Tip Accu-Tough nock', gr: 11.6, kind: 'press', sys: ['5mm'], src: 'mfr' },
  { id: 'gt_gtnock', label: 'Gold Tip GT series nock (typical)', gr: 9, kind: 'press', sys: ['std'], src: 'typ' },
  { id: 'bohning_blazer_nock', label: 'Bohning Blazer nock (.246)', gr: 9, kind: 'press', sys: ['std'], src: 'mfr' },
  { id: 'aae204', label: 'AAE .204 nock', gr: 8, kind: 'press', sys: ['5mm'], src: 'mfr' },
  { id: 'be_r', label: 'Black Eagle R nock + Spartan stainless bushing', gr: 9, bushingGr: 10, kind: 'press', sys: ['.224'], src: 'mfr' },
  { id: 'be_m', label: 'Black Eagle M nock (4mm)', gr: 7, kind: 'press', sys: ['4mm'], src: 'mfr' },
  { id: 'be_std', label: 'Black Eagle standard nock (8 to 10 gr)', gr: 9, kind: 'press', sys: ['std'], src: 'mfr' },
  { id: 'gen_nock4', label: '4mm nock + collar (typical)', gr: 6, collarGr: 3, kind: 'press', sys: ['4mm'], src: 'typ' },
  { id: 'gen_wood_nock', label: 'Glue-on nock for wood (typical)', gr: 8, kind: 'press', sys: ['wood'], src: 'typ' },
  { id: 'glorynock', label: 'GloryNock lighted nock', gr: 22, kind: 'lighted', sys: ['any'], src: 'mfr' },
  { id: 'lighted_typ', label: 'Lighted nock, Nockturnal / Lumenok (typical)', gr: 24, kind: 'lighted', sys: ['any'], src: 'typ' },
];

// ---------------------------------------------------------------------------
// FLETCHING. len and h in inches, gr each. profile drives 3D shape and area.
// ---------------------------------------------------------------------------
export const VANES = [
  { id: 'bohning_blazer', label: 'Bohning Blazer 2.0 in', len: 2.0, h: 0.55, gr: 6.0, profile: 'shield', mat: 'vane', src: 'mfr' },
  { id: 'bohning_air', label: 'Bohning Air 2.0 in (low profile)', len: 2.0, h: 0.30, gr: 4.5, profile: 'low', mat: 'vane', src: 'mfr' },
  { id: 'bohning_alpha', label: 'Bohning Alpha 2.8 in', len: 2.8, h: 0.45, gr: 8.5, profile: 'low', mat: 'vane', src: 'mfr' },
  { id: 'bohning_atlas', label: 'Bohning Atlas 2.8 in', len: 2.8, h: 0.45, gr: 9.0, profile: 'low', mat: 'vane', src: 'mfr' },
  { id: 'bohning_xvane', label: 'Bohning X Vane 2.25 in shield', len: 2.25, h: 0.5, gr: 6.0, profile: 'shield', mat: 'vane', src: 'typ' },
  { id: 'bohning_zen', label: 'Bohning Zen 4.0 in (indoor)', len: 4.0, h: 0.37, gr: 12.5, profile: 'parabolic', mat: 'vane', src: 'mfr' },
  { id: 'bohning_bronco4', label: 'Bohning Bronco 4.0 in', len: 4.0, h: 0.50, gr: 12.5, profile: 'parabolic', mat: 'vane', src: 'mfr' },
  { id: 'q2i_raptx', label: 'Q2i Rapt-X 2.0 in', len: 2.0, h: 0.53, gr: 7.3, profile: 'shield', mat: 'vane', src: 'typ' },
  { id: 'q2i_fusion21', label: 'Q2i Fusion X-II 2.1 in', len: 2.1, h: 0.50, gr: 6.0, profile: 'shield', mat: 'vane', src: 'typ' },
  { id: 'q2i_fusion4', label: 'Q2i Fusion X-II 4.0 in', len: 4.0, h: 0.50, gr: 12.5, profile: 'parabolic', mat: 'vane', src: 'mfr' },
  { id: 'aae_maxstealth', label: 'AAE Max Stealth (about 2.4 in)', len: 2.4, h: 0.51, gr: 5.6, profile: 'shield', mat: 'vane', src: 'est' },
  { id: 'aae_hybrid26', label: 'AAE Hybrid 26 (2.6 in)', len: 2.6, h: 0.50, gr: 6.0, profile: 'low', mat: 'vane', src: 'est' },
  { id: 'aae_hybrid23', label: 'AAE Hybrid 23 (2.3 in)', len: 2.3, h: 0.45, gr: 5.0, profile: 'low', mat: 'vane', src: 'est' },
  { id: 'tacdriver275', label: 'TAC Driver 2.75 in', len: 2.75, h: 0.42, gr: 6.5, profile: 'low', mat: 'vane', src: 'est' },
  { id: 'tacdriver225', label: 'TAC Driver 2.25 in', len: 2.25, h: 0.42, gr: 5.3, profile: 'low', mat: 'vane', src: 'est' },
  { id: 'gt_raptor', label: 'Gold Tip Raptor 2.0 in', len: 2.0, h: 0.50, gr: 6.5, profile: 'shield', mat: 'vane', src: 'est' },
  { id: 'feather3', label: 'Feather 3 in shield cut', len: 3.0, h: 0.45, gr: 2.3, profile: 'feather', mat: 'feather', src: 'typ' },
  { id: 'feather4', label: 'Feather 4 in shield cut', len: 4.0, h: 0.50, gr: 3.0, profile: 'feather', mat: 'feather', src: 'mfr' },
  { id: 'feather5', label: 'Feather 5 in shield cut', len: 5.0, h: 0.55, gr: 4.5, profile: 'feather', mat: 'feather', src: 'typ' },
  { id: 'feather55p', label: 'Feather 5.5 in parabolic', len: 5.5, h: 0.55, gr: 5.5, profile: 'parabolic', mat: 'feather', src: 'typ' },
  { id: 'spinwing', label: 'Spin Wing 1.75 in (mylar)', len: 1.75, h: 0.35, gr: 1.2, profile: 'spin', mat: 'spin', src: 'typ' },
  { id: 'custom_vane', label: 'Custom vane (enter specs)', len: 2.0, h: 0.5, gr: 6.0, profile: 'shield', mat: 'vane', src: 'typ' },
];

export const WRAPS = [
  { id: 'none', label: 'No wrap', gr: 0, len: 0 },
  { id: 'wrap4', label: 'Arrow wrap 4 in (typical)', gr: 6, len: 4 },
  { id: 'wrap7', label: 'Arrow wrap 7 in (typical)', gr: 10, len: 7 },
  { id: 'cresting12', label: 'Full cresting wrap (GrizzlyStik spec, 12 gr)', gr: 12, len: 7 },
];

// Insert glue (grains per standard 0.75 in insert, scaled by length).
export const INSERT_GLUES = [
  { id: 'none', label: 'No glue (press fit)', gr: 0 },
  { id: 'hotmelt', label: 'Hot melt', gr: 1.5 },
  { id: 'epoxy', label: '2-part epoxy', gr: 2.0 },
  { id: 'ca', label: 'CA / super glue', gr: 0.5 },
];

// Fletching glue (grains per inch of vane base).
export const FLETCH_GLUES = [
  { id: 'ca', label: 'CA fletching glue, Platinum type', grPerIn: 0.12 },
  { id: 'solvent', label: 'Solvent cement, Fletch-Tite type', grPerIn: 0.25 },
  { id: 'tape', label: 'Fletching tape', grPerIn: 0.35 },
  { id: 'none', label: 'Ignore glue', grPerIn: 0 },
];

// ---------------------------------------------------------------------------
// POINTS and BROADHEADS (real products plus generic shapes for anything not listed)
// len = how far it extends past the end of the shaft (in); cg = centroid offset from shaft end (in).
// Maker specs (weights, cut, blades, blade thickness) are from maker and retailer listings.
// Lengths marked lenEst are measured-style estimates; set Head length to match yours.
// Style fields drive the 3D shape: tip (bullet, chisel, chisel4, coc = cut on contact, trocar,
// tanto, hypo, trophy), shape (straight, swept, convex, curved, long, over = blades over the
// shaft), vents, ferrule (steel, alu, ti, black), finish (steel, black), bleeder = bleeder cut (in),
// b0 = where the blades start, measured from the end of the shaft (negative sits over the shaft),
// bevel = single bevel direction, rot = the way the head itself turns the arrow,
// deploy = how a mechanical opens (rear or front), flightDia = closed diameter of a mechanical.
// ---------------------------------------------------------------------------
const H = (o) => ({ len: 1.6, cg: 0.68, blades: 3, bladeLen: 1.1, b0: 0.3, thick: 0.035, tip: 'chisel', shape: 'straight', vents: 0, ferrule: 'steel', finish: 'steel', bleeder: 0, ...o });
export const POINT_TYPES = [
  // Field and target
  { id: 'field', group: 'field', label: 'Screw-in bullet field point (Easton, Bohning, NAP, VPA and others)', cat: 'field', len: 0.85, cg: 0.30, cut: 0, blades: 0, tip: 'bullet', weights: [75, 85, 100, 125, 150, 175, 200, 250, 300], src: 'typ' },
  { id: 'target', group: 'field', label: 'Target / glue-in point', cat: 'field', len: 0.55, cg: -0.12, cut: 0, blades: 0, tip: 'bullet', weights: [80, 100, 110, 120, 130], src: 'typ' },

  // Fixed blade, double bevel
  H({ id: 'g5_montec', group: 'fixed', brand: 'G5', model: 'Montec', cat: 'fixed', cut: 1.0625, cutBy: { 125: 1.125 }, weights: [85, 100, 125], defGr: 100, len: 1.45, cg: 0.55, bladeLen: 1.2, b0: 0.18, thick: 0.041, tip: 'coc', vents: 1, ferrule: 'steel', onePiece: true, lenEst: true, src: 'G5 / retailer specs: one piece steel, cut on contact, 1-1/16 in (100 gr), 1-1/8 in (125 gr)' }),
  H({ id: 'g5_montec_m3', group: 'fixed', brand: 'G5', model: 'Montec M3 (no vents)', cat: 'fixed', cut: 1.0635, weights: [100, 125], defGr: 100, len: 1.45, cg: 0.55, bladeLen: 1.2, b0: 0.18, thick: 0.041, tip: 'coc', vents: 0, ferrule: 'steel', onePiece: true, lenEst: true, src: 'Machined from one piece of 420 stainless, no vents, 1.0635 in cut' }),
  H({ id: 'g5_striker_v2', group: 'fixed', brand: 'G5', model: 'Striker V2', cat: 'fixed', cut: 1.25, weights: [100, 125], defGr: 100, len: 1.65, cg: 0.7, bladeLen: 1.0, b0: 0.38, thick: 0.03, tip: 'chisel', vents: 1, ferrule: 'steel', ferDia: 0.3125, lenEst: true, src: 'Machined steel ferrule (5/16 in), Lutz blades about 1 in long, 1-1/4 in cut' }),
  H({ id: 'st_standard', group: 'fixed', brand: 'Slick Trick', model: 'Standard (4 blade)', cat: 'fixed', cut: 1.0, blades: 4, weights: [85, 100, 125], defGr: 100, len: 1.3, cg: 0.52, bladeLen: 0.95, b0: 0.16, thick: 0.035, tip: 'chisel4', vents: 0, ferrule: 'steel', lenEst: true, src: '4 blade, 1 in cut, .035 in blades, steel ferrule, 4 edge bone splitting tip' }),
  H({ id: 'st_magnum', group: 'fixed', brand: 'Slick Trick', model: 'Magnum (4 blade)', cat: 'fixed', cut: 1.125, blades: 4, weights: [100, 125], defGr: 100, len: 1.4, cg: 0.56, bladeLen: 1.0, b0: 0.16, thick: 0.035, tip: 'chisel4', vents: 0, ferrule: 'steel', lenEst: true, src: '4 blade, 1-1/8 in cut, .035 in blades' }),
  H({ id: 'qad_exodus', group: 'fixed', brand: 'QAD', model: 'Exodus (full blade)', cat: 'fixed', cut: 1.25, weights: [85, 100, 125], defGr: 100, len: 1.0, cg: 0.32, bladeLen: 1.12, b0: -0.32, thick: 0.04, tip: 'coc', shape: 'over', vents: 0, ferrule: 'steel', lenEst: true, src: '1-1/4 in cut, .040 in blades swept back over the shaft, field point length, blade .77 in past the ferrule' }),
  H({ id: 'qad_exodus_swept', group: 'fixed', brand: 'QAD', model: 'Exodus (swept blade)', cat: 'fixed', cut: 1.25, weights: [85, 100, 125], defGr: 100, len: 1.0, cg: 0.32, bladeLen: 1.12, b0: -0.32, thick: 0.04, tip: 'coc', shape: 'overswept', vents: 0, ferrule: 'steel', lenEst: true, src: 'Same as the full blade Exodus with swept blades' }),
  H({ id: 'muzzy_trocar', group: 'fixed', brand: 'Muzzy', model: 'Trocar (right helix blades)', cat: 'fixed', cut: 1.1875, weights: [100], defGr: 100, len: 1.75, cg: 0.72, bladeLen: 1.05, b0: 0.3, thick: 0.035, tip: 'trocar', vents: 0, ferrule: 'steel', ferDia: 0.3125, helix: 2, rot: 'right', lenEst: true, src: 'Solid stainless ferrule, .035 in right helical blades, 1-3/16 in cut, trocar tip' }),
  H({ id: 'muzzy_3blade', group: 'fixed', brand: 'Muzzy', model: '3 Blade (classic)', cat: 'fixed', cut: 1.1875, weights: [75, 90, 100, 125], defGr: 100, len: 1.7, cg: 0.7, bladeLen: 1.1, b0: 0.3, thick: 0.02, tip: 'trocar', vents: 1, ferrule: 'steel', lenEst: true, src: '1-3/16 in cut, .020 in stainless blades, trocar tip' }),
  H({ id: 'ramcat', group: 'fixed', brand: 'Ramcat', model: 'Original (blade over shaft)', cat: 'fixed', cut: 1.375, weights: [100, 125], defGr: 100, len: 1.25, cg: 0.4, bladeLen: 1.15, b0: -0.28, thick: 0.032, tip: 'coc', shape: 'over', vents: 0, ferrule: 'steel', onePiece: true, lenEst: true, src: 'One piece stainless body, 1-3/8 in cut, .032 in blades over the shaft, front and back sharpened' }),
  H({ id: 'daysix_evo', group: 'fixed', brand: 'Day Six', model: 'Evo (main + bleeder)', cat: 'fixed', cut: 1.0625, blades: 4, bleeder: 0.5, weights: [100, 125, 150], defGr: 100, len: 1.7, cg: 0.72, bladeLen: 1.25, b0: 0.22, thick: 0.04, tip: 'coc', shape: 'convex', vents: 0, ferrule: 'steel', bleederFront: true, lenEst: true, src: 'Convex main blade 1-1/16 in with forward 1/2 in bleeder (3/4 in option), hardened stainless or Ti ferrule' }),
  H({ id: 'ironwill_s100', group: 'fixed', brand: 'Iron Will', model: 'S100 series (main + bleeder)', cat: 'fixed', cut: 1.0625, blades: 4, bleeder: 0.75, weights: [100, 125, 150, 175, 200, 250], defGr: 125, len: 1.85, cg: 0.78, bladeLen: 1.45, b0: 0.25, thick: 0.062, tip: 'tanto', vents: 0, ferrule: 'steel', lenEst: true, src: '.062 in A2 tool steel, 1-1/16 in main blade and 3/4 in bleeders, 100 to 250 gr' }),
  H({ id: 'cutthroat_3b', group: 'fixed', brand: 'Cutthroat', model: '3 Blade (one piece)', cat: 'fixed', cut: 1.125, weights: [100, 125, 150, 200, 250], defGr: 125, len: 1.7, cg: 0.7, bladeLen: 1.35, b0: 0.18, thick: 0.045, tip: 'coc', shape: 'curved', vents: 0, ferrule: 'black', finish: 'black', onePiece: true, lenEst: true, src: 'One piece machined high carbon tool steel, black oxide, 1-1/8 in cut, curved blades' }),

  // Single bevel
  H({ id: 'cutthroat_sb', group: 'single', brand: 'Cutthroat', model: '2 Blade single bevel', cat: 'fixed', cut: 1.125, blades: 2, weights: [125, 150, 200, 250], defGr: 150, len: 2.2, cg: 0.9, bladeLen: 1.95, b0: 0.14, thick: 0.08, tip: 'coc', shape: 'long', vents: 0, ferrule: 'black', finish: 'black', onePiece: true, bevel: 'right', lenEst: true, src: 'One piece machined steel, 1-1/8 in cut (1-1/2 in wide cut version), 125 to 250 gr' }),
  H({ id: 'ironwill_wide_sb', group: 'single', brand: 'Iron Will', model: 'Wide single bevel (main + bleeder)', cat: 'fixed', cut: 1.375, blades: 4, bleeder: 0.75, weights: [100, 125, 150, 175, 200, 250], defGr: 150, len: 2.0, cg: 0.84, bladeLen: 1.55, b0: 0.25, thick: 0.062, tip: 'tanto', vents: 0, ferrule: 'steel', bevel: 'right', lenEst: true, src: 'Main 1-3/8 in, bleeder 3/4 in, .062 in A2 steel, right rotating (use right helical or offset vanes)' }),
  H({ id: 'magnus_sb', group: 'single', brand: 'Magnus', model: 'Single Bevel Buzzcut 2 blade', cat: 'fixed', cut: 1.0625, blades: 2, weights: [125, 150], defGr: 125, len: 1.75, cg: 0.72, bladeLen: 1.45, b0: 0.2, thick: 0.059, tip: 'coc', shape: 'long', vents: 0, ferrule: 'black', ferDia: 0.344, bevel: 'right', src: '1-3/4 in long, 1-1/16 in cut, .059 in main blade, 11/32 in ferrule, right or left bevel' }),
  H({ id: 'nap_deepcuts_sb', group: 'single', brand: 'NAP', model: 'Deep Cuts single bevel (main + bleeder)', cat: 'fixed', cut: 1.0625, blades: 4, bleeder: 0.75, weights: [100, 125, 150], defGr: 125, len: 1.7, cg: 0.7, bladeLen: 1.3, b0: 0.25, thick: 0.039, tip: 'coc', shape: 'curved', vents: 0, ferrule: 'steel', bevel: 'right', lenEst: true, src: 'Curved main blade 1-1/16 in, 3/4 in bleeder, .039 in hardened stainless' }),

  // Mechanical
  H({ id: 'rage_hypo_nc', group: 'mech', brand: 'Rage', model: 'Hypodermic NC (2 in)', cat: 'mech', cut: 2.0, blades: 2, weights: [100], defGr: 100, len: 1.8, cg: 0.8, bladeLen: 1.25, thick: 0.035, tip: 'hypo', deploy: 'rear', ferrule: 'steel', flightDia: 0.42, lenEst: true, src: '2 blade rear deploy, .035 in blades, machined stainless ferrule, hybrid Hypodermic tip, 2 in cut' }),
  H({ id: 'rage_hypo_ncp', group: 'mech', brand: 'Rage', model: 'Hypodermic NC +P (1-3/4 in)', cat: 'mech', cut: 1.75, blades: 2, weights: [100, 125], defGr: 100, len: 1.8, cg: 0.8, bladeLen: 1.15, thick: 0.035, tip: 'hypo', deploy: 'rear', ferrule: 'steel', flightDia: 0.4, lenEst: true, src: '1-3/4 in cut, .035 in blades, no collar blade lock' }),
  H({ id: 'rage_trypan_nc', group: 'mech', brand: 'Rage', model: 'Trypan NC (titanium)', cat: 'mech', cut: 2.0, blades: 2, weights: [100], defGr: 100, len: 1.85, cg: 0.8, bladeLen: 1.3, thick: 0.039, tip: 'hypo', deploy: 'rear', ferrule: 'ti', flightDia: 0.42, lenEst: true, src: 'Titanium ferrule, .039 in super swept back blades, 2 in cut' }),
  H({ id: 'sevr_ti20', group: 'mech', brand: 'SEVR', model: 'Ti 2.0', cat: 'mech', cut: 2.0, blades: 2, collar: 'oring', weights: [100, 125], defGr: 100, len: 1.85, cg: 0.82, bladeLen: 1.3, thick: 0.035, tip: 'chisel', deploy: 'rear', ferrule: 'ti', flightDia: 0.4, lenEst: true, src: 'Titanium ferrule, lock and pivot rear deploy blades, 2 in cut' }),
  H({ id: 'sevr_ti15', group: 'mech', brand: 'SEVR', model: 'Ti 1.5', cat: 'mech', cut: 1.5, blades: 2, collar: 'oring', weights: [100, 125], defGr: 100, len: 1.8, cg: 0.8, bladeLen: 1.1, thick: 0.035, tip: 'chisel', deploy: 'rear', ferrule: 'ti', flightDia: 0.38, lenEst: true, src: 'Titanium ferrule, 1.5 in cut' }),
  H({ id: 'nap_spitfire', group: 'mech', brand: 'NAP', model: 'Spitfire (3 blade)', cat: 'mech', cut: 1.5, blades: 3, weights: [100, 125], defGr: 100, len: 1.65, cg: 0.72, bladeLen: 1.05, thick: 0.03, tip: 'trophy', deploy: 'front', ferrule: 'alu', flightDia: 0.625, lenEst: true, src: '3 blade, 1-1/2 in cut, .030 to .031 in blades, Trophy Tip, 5/8 in flight diameter' }),
  H({ id: 'nap_spitfire_maxx', group: 'mech', brand: 'NAP', model: 'Spitfire Maxx (3 blade)', cat: 'mech', cut: 1.75, blades: 3, weights: [100], defGr: 100, len: 1.7, cg: 0.74, bladeLen: 1.15, thick: 0.03, tip: 'coc', deploy: 'front', ferrule: 'alu', flightDia: 0.625, lenEst: true, src: '3 blade, 1-3/4 in cut, .030 in blades, spring clip' }),
  H({ id: 'grim_razorcut', group: 'mech', brand: 'Grim Reaper', model: 'RazorCut SS (3 blade)', cat: 'mech', cut: 1.375, cutBy: { 75: 1.125 }, blades: 3, weights: [75, 85, 100, 125], defGr: 100, len: 1.6, cg: 0.7, bladeLen: 1.0, thick: 0.035, tip: 'coc', deploy: 'front', ferrule: 'alu', flightDia: 0.55, lenEst: true, src: '3 blade, .035 in, 40 degree swept blades, stainless cut on contact tip, 1-3/8 in cut' }),
  H({ id: 'g5_deadmeat_v2', group: 'mech', brand: 'G5', model: 'Deadmeat V2 (3 blade)', cat: 'mech', cut: 1.5, blades: 3, collar: 'snap', weights: [100, 125], defGr: 100, len: 1.55, cg: 0.68, bladeLen: 1.0, thick: 0.035, tip: 'chisel', deploy: 'rear', ferrule: 'black', finish: 'steel', flightDia: 0.5, lenEst: true, src: '3 blade rear deploy, Snaplock collar, steel, 1-1/2 in cut' }),

  // Hybrid
  H({ id: 'muzzy_trocar_hb', group: 'hybrid', brand: 'Muzzy', model: 'Trocar HB (hybrid)', cat: 'fixed', cut: 1.0, mechCut: 1.625, blades: 2, weights: [100], defGr: 100, len: 1.8, cg: 0.76, bladeLen: 1.05, b0: 0.3, thick: 0.035, tip: 'trocar', vents: 0, ferrule: 'steel', rot: 'right', helix: 2, hybrid: true, lenEst: true, src: '1 in offset fixed blades plus 1-5/8 in expandable blades, trocar tip' }),

  // Small game
  { id: 'judo', group: 'small', brand: 'Zwickey', model: 'Judo (screw-in)', label: 'Zwickey Judo (screw-in)', cat: 'judo', len: 1.1, cg: 0.55, cut: 1.0, blades: 0, weights: [100, 125], defGr: 125, src: 'Spring arm small game point, 100 or 125 gr' },
  { id: 'blunt', group: 'small', label: 'Small game blunt (rubber or steel)', cat: 'blunt', len: 0.9, cg: 0.35, cut: 0.5, blades: 0, weights: [100, 125, 145], src: 'typ' },

  // Generic shapes for heads not listed
  H({ id: 'fixed2', group: 'generic', label: 'Other fixed blade, 2 blade cut on contact', cat: 'fixed', len: 1.6, cg: 0.65, cut: 1.0, blades: 2, bladeLen: 1.35, tip: 'coc', shape: 'long', src: 'typ' }),
  H({ id: 'fixed3', group: 'generic', label: 'Other fixed blade, 3 blade', cat: 'fixed', len: 1.75, cg: 0.75, cut: 1.125, blades: 3, bladeLen: 1.15, vents: 1, src: 'typ' }),
  H({ id: 'fixed4', group: 'generic', label: 'Other fixed blade, 4 blade (main + bleeder)', cat: 'fixed', len: 1.75, cg: 0.75, cut: 1.125, blades: 4, bleeder: 0.62, bladeLen: 1.1, src: 'typ' }),
  H({ id: 'singlebevel', group: 'generic', label: 'Other single bevel 2 blade (long, heavy)', cat: 'fixed', len: 2.4, cg: 0.95, cut: 1.05, blades: 2, bladeLen: 2.0, tip: 'coc', shape: 'long', bevel: 'right', src: 'typ' }),
  H({ id: 'mechrear', group: 'generic', label: 'Other mechanical, rear deploy', collar: 'oring', cat: 'mech', len: 1.9, cg: 0.85, cut: 2.0, blades: 2, bladeLen: 1.3, deploy: 'rear', flightDia: 0.42, src: 'typ' }),
  H({ id: 'mechfront', group: 'generic', label: 'Other mechanical, over the top', cat: 'mech', len: 1.8, cg: 0.8, cut: 1.75, blades: 2, bladeLen: 1.2, deploy: 'front', tip: 'trophy', flightDia: 0.55, src: 'typ' }),
  H({ id: 'hybrid', group: 'generic', label: 'Other hybrid (fixed + mechanical)', cat: 'fixed', len: 1.8, cg: 0.8, cut: 1.0, blades: 2, bladeLen: 1.1, mechCut: 1.75, hybrid: true, src: 'typ' }),
].map((p) => ({ ...p, label: p.label || `${p.brand} ${p.model}` }));

export const POINT_GROUPS = [['field', 'Field and target points'], ['fixed', 'Fixed blade broadheads'], ['single', 'Single bevel broadheads'], ['mech', 'Mechanical broadheads'], ['hybrid', 'Hybrid broadheads'], ['small', 'Small game'], ['generic', 'Generic shape (not listed)']];

export const POINT_WEIGHTS = [60, 75, 85, 90, 100, 110, 120, 125, 130, 140, 150, 175, 200, 250, 300];

// ---------------------------------------------------------------------------
// BOW TYPES
// sf = stored energy factor (area under the draw curve / peak x power stroke), k = virtual mass (gr)
// ---------------------------------------------------------------------------
export const BOW_TYPES = [
  { id: 'compound', label: 'Compound', trad: false, k: 100, brace: 6.25 },
  { id: 'olympic', label: 'Olympic recurve', trad: true, sf: 0.62, k: 90, adj: 0, brace: 8.75 },
  { id: 'barebow', label: 'Barebow recurve', trad: true, sf: 0.60, k: 100, adj: 0, brace: 8.5 },
  { id: 'recurve', label: 'Traditional recurve', trad: true, sf: 0.58, k: 100, adj: 0, brace: 8.0 },
  { id: 'longbow', label: 'Longbow', trad: true, sf: 0.50, k: 105, adj: -2, brace: 7.25 },
  { id: 'selfbow', label: 'Self bow', trad: true, sf: 0.47, k: 140, adj: -4, brace: 6.5 },
  { id: 'crossbow', label: 'Crossbow', trad: false, xbow: true, k: 150, brace: 0 },
];

// ---------------------------------------------------------------------------
// RULE SETS
// ---------------------------------------------------------------------------
export const RULES = {
  WA: { label: 'World Archery / USA Archery', maxDia: 0.366, pointMaxDia: 0.370, compoundMaxDraw: 60,
    note: 'Shaft max 9.3 mm (wraps excluded), points max 9.4 mm. Compound peak draw weight max 60 lb.' },
  NFAA: { label: 'NFAA (indoor, field, Vegas)', maxDia: 0.422, pointMaxDia: 0.425, maxSpeed: 300, speedTol: 0.03, maxDraw: 80,
    note: 'Shaft max 0.422 in including wrap and nock, point max 0.425 in, 300 fps max (3% variance), 80 lb peak.' },
  ASA280: { label: 'ASA 3D (Open / Known 45 and 40 classes)', maxDia: 0.422, pointMaxDia: 0.425, maxSpeed: 280,
    note: 'Most ASA 45 and 40 yard classes are 280 fps. Shaft max 0.422 in.' },
  ASA290: { label: 'ASA 3D (Known 50, Semi-Pro, Men\'s Hunter 45)', maxDia: 0.422, pointMaxDia: 0.425, maxSpeed: 290,
    note: 'Known 50, Semi-Pro and Men\'s Hunter 45 are 290 fps. Shaft max 0.422 in.' },
  IBO: { label: 'IBO 3D', maxSpeed: 290, minGpp: 5,
    note: '290 fps with arrows at least 5 grains per pound of draw weight.' },
};

// Easton kinetic energy guide (ft-lb)
export const KE_CLASSES = [
  { min: 0, max: 25, label: 'Small game (rabbit, turkey, varmints)' },
  { min: 25, max: 42, label: 'Medium game (deer, antelope)' },
  { min: 42, max: 65, label: 'Large game (elk, black bear, wild boar)' },
  { min: 65, max: 1e9, label: 'Toughest game (cape buffalo, grizzly, moose)' },
];

// ---------------------------------------------------------------------------
// PURPOSES and target numbers
// gpp: [min, ideal, max]; foc: [low, high]; ke / mom = good level; face = simulator target
// ---------------------------------------------------------------------------
export const PURPOSES = [
  { id: 'whitetail', group: 'hunt', label: 'Whitetail / mule deer', gpp: [6.0, 7.0, 8.5], foc: [10, 15], ke: 41, mom: 0.40, face: 'v8', pts: [100, 125, 150], defPoint: 'g5_montec' },
  { id: 'longrange', group: 'hunt', label: 'Western hunting, longer shots (elk, mule deer)', gpp: [6.5, 7.5, 9.0], foc: [12, 16], ke: 55, mom: 0.50, face: 'v10', pts: [100, 125, 150], defPoint: 'g5_montec' },
  { id: 'elk', group: 'hunt', label: 'Elk / large game', gpp: [7.0, 8.5, 10], foc: [12, 19], ke: 60, mom: 0.55, face: 'v12', pts: [125, 150, 175, 200], defPoint: 'ironwill_s100' },
  { id: 'hog', group: 'hunt', label: 'Hog / black bear', gpp: [7.0, 8.0, 10], foc: [12, 18], ke: 50, mom: 0.50, face: 'v9', pts: [125, 150, 175], defPoint: 'g5_montec' },
  { id: 'moose', group: 'hunt', label: 'Moose, brown bear, bison', gpp: [8.5, 10, 12], foc: [15, 25], ke: 65, mom: 0.65, weightMin: 600, face: 'v14', pts: [150, 175, 200, 250], defPoint: 'cutthroat_sb' },
  { id: 'dangerous', group: 'hunt', label: 'Cape buffalo / dangerous game', gpp: [10, 12, 15], foc: [19, 30], ke: 80, mom: 0.75, weightMin: 750, face: 'v16', pts: [200, 250, 300], defPoint: 'cutthroat_sb' },
  { id: 'turkey', group: 'hunt', label: 'Turkey', gpp: [5.5, 6.5, 8.0], foc: [8, 15], ke: 25, mom: 0.30, face: 'v4', pts: [100, 125], defPoint: 'rage_hypo_nc' },
  { id: 'smallgame', group: 'hunt', label: 'Small game (rabbit, squirrel)', gpp: [5.5, 6.5, 8.0], foc: [8, 15], ke: 20, mom: 0.25, face: 'v3', pts: [100, 125], defPoint: 'judo' },
  { id: 'trad_hunt', group: 'trad', label: 'Traditional hunting (recurve, longbow)', gpp: [8, 10, 12.5], foc: [12, 20], ke: 30, mom: 0.40, face: 'v8', pts: [125, 150, 175, 200], defPoint: 'magnus_sb' },
  { id: 'indoor_wa', group: 'target', label: 'Indoor target, World Archery 18 m', gpp: [5, 6.5, 9], foc: [8, 15], gppTrad: [6.5, 8, 10], focTrad: [10, 16], rules: ['WA'], face: 'wa40', pts: [85, 100, 110, 120, 130], defPoint: 'field' },
  { id: 'indoor_nfaa', group: 'target', label: 'Indoor target, NFAA / Vegas', gpp: [5, 7, 10], foc: [8, 15], gppTrad: [6.5, 8.5, 10.5], focTrad: [10, 16], rules: ['NFAA'], face: 'wa40', pts: [100, 120, 130, 150], defPoint: 'field' },
  { id: 'outdoor_wa', group: 'target', label: 'Outdoor target, World Archery 50 to 70 m', gpp: [5, 5.8, 7], foc: [7, 13], gppTrad: [6.3, 7.2, 8.5], focTrad: [10, 16], rules: ['WA'], face: 'wa80', pts: [85, 100, 110, 120], defPoint: 'field' },
  { id: 'field_nfaa', group: 'target', label: 'Field archery, NFAA', gpp: [5, 6, 7.5], foc: [8, 14], gppTrad: [6.5, 7.5, 9], focTrad: [10, 16], rules: ['NFAA'], face: 'wa40', pts: [85, 100, 110, 120], defPoint: 'field' },
  { id: '3d_asa280', group: '3d', label: '3D, ASA 280 fps classes', gpp: [5, 5.5, 7], foc: [8, 14], rules: ['ASA280'], face: 'd3', pts: [85, 100, 110, 120], defPoint: 'field' },
  { id: '3d_asa290', group: '3d', label: '3D, ASA 290 fps classes', gpp: [5, 5.5, 7], foc: [8, 14], rules: ['ASA290'], face: 'd3', pts: [85, 100, 110, 120], defPoint: 'field' },
  { id: '3d_ibo', group: '3d', label: '3D, IBO', gpp: [5, 5.5, 7], foc: [8, 14], rules: ['IBO'], face: 'd3', pts: [85, 100, 110, 120], defPoint: 'field' },
  { id: 'practice', group: 'target', label: 'Backyard practice / general', gpp: [5, 6.5, 8.5], foc: [9, 15], gppTrad: [7, 8.5, 11], focTrad: [10, 18], face: 'v8', pts: [100, 125], defPoint: 'field' },
  { id: 'xbow_hunt', group: 'xbow', label: 'Crossbow hunting', gpp: [0, 0, 0], foc: [10, 20], ke: 60, mom: 0.50, weightMin: 400, face: 'v8', pts: [100, 125, 150], defPoint: 'g5_montec' },
];

// Simulator target faces. Rings are radii in inches (outer to inner) with scores.
const cm = (x) => x / 2.54;
export const FACES = {
  v3: { label: 'Small game vitals (3 in)', vital: 1.5 },
  v4: { label: 'Turkey vitals (4 in)', vital: 2.0 },
  v8: { label: 'Deer vitals (8 in)', vital: 4.0 },
  v9: { label: 'Hog / bear vitals (9 in)', vital: 4.5 },
  v10: { label: 'Mule deer / elk vitals, conservative (10 in)', vital: 5.0 },
  v12: { label: 'Elk vitals (12 in)', vital: 6.0 },
  v14: { label: 'Moose vitals (14 in)', vital: 7.0 },
  v16: { label: 'Buffalo vitals (16 in)', vital: 8.0 },
  wa40: { label: 'WA / Vegas 40 cm face', rings: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((sc, i) => ({ score: sc, r: cm(2 * (i + 1)) })), x: cm(1) },
  wa80: { label: 'WA 80 cm face', rings: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((sc, i) => ({ score: sc, r: cm(4 * (i + 1)) })), x: cm(2) },
  wa122: { label: 'WA 122 cm face', rings: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((sc, i) => ({ score: sc, r: cm(6.1 * (i + 1)) })), x: cm(3.05) },
  d3: { label: '3D deer scoring (approx: 12 = 1.5 in, 10 = 4 in, 8 = 9 in)', rings: [{ score: 12, r: 0.75 }, { score: 10, r: 2.0 }, { score: 8, r: 4.5 }, { score: 5, r: 9 }] },
};

export const DEFAULT_STATE = {
  v: 1,
  bow: { type: 'compound', drawWeight: 65, drawLength: 29, ibo: 335, braceHeight: 6.25, stringExtras: 10, release: 'release',
    chronoOn: false, chronoFps: 285, chronoGr: 420, xbowSpeed: 400, xbowBolt: 400 },
  purpose: 'whitetail',
  env: { altitudeFt: 1000, tempF: 50, sightHeight: 4.0, eyeToPin: 34, zeroYd: 20, windMph: 10 },
  arrow: { length: 28.5, shaftId: 'e_axis5', spine: 260, customGpi: 9.0, customOd: 0.300, customId: 0.246, customSpine: 340, woodLbs: 55 },
  front: { pointType: 'g5_montec', pointGr: 125, cut: 1.125, headLen: 1.45, bladeLen: 1.2, insertId: 'e_hit5', insertGr: 16, insertLen: 0.75,
    collarId: 'none', collarGr: 0, footerId: 'none', footerGr: 0, footerLen: 2, weightId: 'none', weightGr: 0, insertGlue: 'hotmelt', bevel: 'right' },
  rear: { nockId: 'e_x5', nockGr: 9, bushingGr: 0, nockCollarGr: 0, wrapId: 'none', wrapGr: 0, wrapLen: 4 },
  fletch: { vaneId: 'bohning_blazer', count: 3, len: 2.0, h: 0.55, gr: 6.0, offset: 1, helical: 2, dist: 1.0, glue: 'ca', color: '#f4f4f0', cock: '#ff6a13', profile: 'shield', mat: 'vane', hand: 'right' },
  extra: { gr: 0, pos: 14 },
};
