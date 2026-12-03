/** كل أرقام اللعبة في مكان واحد لتسهيل الضبط. */
export const CFG = {
  viewH: 720,            // الارتفاع المرجعي للمشهد (وحدات العالم)
  viewWmin: 640,         // أقل عرض مرئي
  fixedDt: 1 / 120,      // خطوة الفيزياء الثابتة

  gravity: 2100,
  walkSpeed: 190,
  runSpeed: 400,
  accel: 1900,
  decel: 2600,
  airAccel: 1100,
  airDecel: 450,
  jumpSpeed: 820,
  jumpCut: 0.65,         // نسبة تقصير القفزة عند ترك الزر
  maxJumps: 1,           // 2 = قفز مزدوج
  coyote: 0.11,
  jumpBuffer: 0.12,
  slopeFactor: 0.9,
  snap: 8,

  groundBase: 560,
  camX: 4.5,
  camY: 3.0,
  lookAhead: 90,
  playerAnchorY: 0.68,   // موضع القدمين من أعلى الشاشة

  playerHStand: 158,     // ارتفاع الشخصية واقفة (للاختباء)
  playerHSit: 104,       // ارتفاعها جالسة
  startGrace: 3,         // ثوانٍ آمنة في بداية المرحلة
  respawnGrace: 2.5      // ثوانٍ آمنة بعد الانكشاف
};
