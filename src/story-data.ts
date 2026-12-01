export type Localized = { vi: string; en: string };

export type StoryChapter = {
  id: "workshop" | "clockwork" | "clash" | "legacy";
  numeral: "I" | "II" | "III" | "IV";
  image: string;
  location: Localized;
  title: Localized;
  lead: Localized;
  paragraphs: { vi: [string, string]; en: [string, string] };
  note: Localized;
  launchEffect: "swap" | "slide" | "double";
  launchCta: Localized;
};

export type ShiftPage = {
  id: "overview" | "swap" | "slide" | "clash";
  image: string;
  secondaryImage?: string;
  video?: string;
  poster?: string;
  launchEffect: "swap" | "slide" | "double";
  tabLabel: Localized;
  badge: Localized;
  title: Localized;
  subtitle: Localized;
  summary: Localized;
  rules: { vi: [string, string, string]; en: [string, string, string] };
  exampleTitle: Localized;
  exampleBody: Localized;
  cta: Localized;
};

export type TrailerScene = {
  image: string;
  durationSec: number;
  tag: Localized;
  headline: Localized;
  subtitle: Localized;
};

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: "workshop",
    numeral: "I",
    image: "./media/story-01-valcourt-workshop.jpg",
    location: { vi: "Xưởng Valcourt", en: "Valcourt Workshop" },
    title: { vi: "Bàn cờ biết quậy", en: "The Board with a Mind of Its Own" },
    lead: {
      vi: "Ở xưởng Valcourt, Aurel Maren kéo kính bảo hộ xuống. Bàn cờ của ông vừa tự nháy mắt.",
      en: "In the Valcourt workshop, Aurel Maren pulled down his oversized goggles. His chessboard had just winked at him.",
    },
    paragraphs: {
      vi: [
        "Aurel giấu bánh răng đồng dưới những ô men mật ong và xanh ngọc. Đám Tốt đội mũ Sunspark đắc ý nhìn sang dàn Mã bờm hồng Shadowpop.",
        "Cứ sau 20 nửa lượt, bàn cờ kích hoạt SHIFT. Đủ cho hai phe bày thế trận và cho Aurel hất tung nó bằng một tiếng tách.",
      ],
      en: [
        "Aurel hid brass gears beneath honey and teal enamel tiles. Sunspark’s helmeted pawns grinned across at Shadowpop’s pink-maned knights.",
        "The board triggers a SHIFT every 20 half-moves. That gives both sides time to set a trap and Aurel one good click to spring it.",
      ],
    },
    note: {
      vi: "20 nửa lượt là 10 lượt đầy đủ, mỗi lượt gồm một nước Trắng và một nước Đen.",
      en: "Twenty half-moves make ten full turns, with one move by White and one by Black per turn.",
    },
    launchEffect: "swap",
    launchCta: { vi: "Chơi ván Swap", en: "Play Swap" },
  },
  {
    id: "clockwork",
    numeral: "II",
    image: "./media/story-02-clockwork-table.jpg",
    location: { vi: "Bàn cờ cơ khí", en: "The Clockwork Table" },
    title: { vi: "Hai ô được đánh dấu", en: "The Marked Pair" },
    lead: {
      vi: "Aurel Maren vừa cúi sát thì hai vòng sáng bật lên. Con Mã nhìn xuống chân mình như thể sàn nhà vừa hắt hơi.",
      en: "Aurel Maren leaned in and two rings snapped to life. The knight looked down as if the floor had just sneezed.",
    },
    paragraphs: {
      vi: [
        "Swap báo cặp A ở nửa lượt 18 và đổi quân ở nửa lượt 20. Mã sang ô khác màu thì hóa Tượng. Tượng đổi màu ô thì hóa Mã.",
        "Slide đưa quân sang ô trống được đánh dấu. Double đổi hai cặp A và B cùng lúc. Hai cặp dùng bốn ô riêng.",
      ],
      en: [
        "Swap marks pair A at ply 18 and trades the pieces at ply 20. A knight changing square color becomes a bishop. A bishop becomes a knight.",
        "Slide sends a piece into the empty marked square. Double swaps pairs A and B at once. The pairs use four separate squares.",
      ],
    },
    note: {
      vi: "Vua và Tốt không bao giờ bị SHIFT di chuyển. Thế chiếu xuất hiện ngay sau SHIFT được vô hiệu hóa.",
      en: "Kings and pawns never move through SHIFT. Any check that appears immediately after SHIFT is neutralized.",
    },
    launchEffect: "slide",
    launchCta: { vi: "Thử chế độ Slide", en: "Try Slide" },
  },
  {
    id: "clash",
    numeral: "III",
    image: "./media/shift-simultaneous-clash.jpg",
    location: { vi: "Sân Valcourt", en: "Valcourt Courtyard" },
    title: { vi: "Hai nước đi, một va chạm", en: "Two Moves, One Collision" },
    lead: {
      vi: "Dưới tháp đồng hồ Valcourt, hai Mã cùng nhắm d5. Cả hai đều tưởng mình là người duy nhất có ý tưởng đó.",
      en: "Under Valcourt’s clock tower, two knights set their sights on d5. Each was sure the idea was theirs alone.",
    },
    paragraphs: {
      vi: [
        "Trong Swap, ở nửa lượt 18, mỗi bên bí mật chọn một nước cho nửa lượt 20. Đến lúc thực hiện, hai quân di chuyển đồng thời.",
        "Nếu cả hai cùng đến một ô, lao thẳng vào nhau hoặc có đường đi cắt nhau, cả hai đều bị loại. Bàn cờ ghi nhận Clash x2.",
      ],
      en: [
        "In Swap, each player secretly chooses a move for ply 20 when play reaches ply 18. At ply 20, the two moves resolve simultaneously.",
        "If the pieces aim for the same square, collide head-on, or cross paths, both are removed. The board records Clash x2.",
      ],
    },
    note: {
      vi: "Một ô trống vẫn có thể là điểm va chạm nếu cả hai bên cùng chọn nó.",
      en: "An empty square can still be the site of a clash if both players choose it.",
    },
    launchEffect: "swap",
    launchCta: { vi: "Chơi Swap với Clash", en: "Play Swap with Clash" },
  },
  {
    id: "legacy",
    numeral: "IV",
    image: "./media/story-03-library-park-legacy.jpg",
    location: { vi: "Thư viện và sân Valcourt", en: "The Library and Valcourt Courtyard" },
    title: { vi: "Hai nơi giữ nhịp", en: "Two Places to Keep Time" },
    lead: {
      vi: "Công viên có tháp đồng hồ nghiêng và tiếng chim. Thư viện có kệ sách xộc xệch và chiếc đèn đồng Aurel nhất quyết làm ngoại cỡ.",
      en: "The park has birds and a leaning clock tower. The library has crooked shelves and the enormous brass lamp Aurel insisted on building.",
    },
    paragraphs: {
      vi: [
        "Ngoài sân, tiếng chim chen giữa hai nước đi. Trong phòng đọc, quả lắc đều nhịp, đôi khi có bánh răng chen lời.",
        "Ở cả hai nơi, Double có thể đảo hai cặp ô trong một nhịp. Sunspark và Shadowpop đã sẵn sàng cho ván mới.",
      ],
      en: [
        "Birds chirp between moves in the courtyard. Inside, the pendulum keeps time until a gear clicks in to interrupt.",
        "Double can flip two pairs in one beat at either table. Sunspark and Shadowpop are ready for another round.",
      ],
    },
    note: {
      vi: "Double đổi chỗ hai cặp A và B cùng lúc. Bốn ô của hai cặp đều khác nhau.",
      en: "Double swaps pairs A and B together. The four squares are all distinct.",
    },
    launchEffect: "double",
    launchCta: { vi: "Thử chế độ Double", en: "Try Double" },
  },
];

export const SHIFT_PAGES: ShiftPage[] = [
  {
    id: "overview",
    image: "./media/story-02-clockwork-table.jpg",
    video: "./media/shiftchess-intro.webm",
    poster: "./media/story-01-valcourt-workshop.jpg",
    launchEffect: "swap",
    tabLabel: { vi: "Tổng quan", en: "Overview" },
    badge: { vi: "Mỗi 20 nửa lượt", en: "Every 20 half-moves" },
    title: { vi: "Bàn cờ đổi thế", en: "The Board Shifts" },
    subtitle: {
      vi: "Bánh răng của Aurel Maren kêu tách một tiếng. Hai phe lập tức phải tính lại thế cờ.",
      en: "Aurel Maren’s gears click once. Both teams have to rethink the board.",
    },
    summary: {
      vi: "Cứ 20 nửa lượt, các ô đánh dấu kích hoạt SHIFT. Chọn luật để đổi một cặp, trượt vào ô trống hoặc đổi cả hai cặp.",
      en: "Every 20 half-moves, marked squares trigger SHIFT. Pick a rule to swap one pair, slide into an empty square, or swap two pairs.",
    },
    rules: {
      vi: [
        "Một nửa lượt là một nước của Trắng hoặc Đen. SHIFT diễn ra sau 10 lượt đầy đủ.",
        "Vua và Tốt không bao giờ bị SHIFT di chuyển.",
        "Thế chiếu xuất hiện ngay sau SHIFT được vô hiệu hóa.",
      ],
      en: [
        "A half-move is one move by either White or Black. SHIFT occurs after ten full turns.",
        "Kings and pawns never move through SHIFT.",
        "Any check that appears immediately after SHIFT is neutralized.",
      ],
    },
    exampleTitle: { vi: "Từ báo trước đến đổi chỗ", en: "From Warning to Swap" },
    exampleBody: {
      vi: "Trong Swap, cặp A được báo ở nửa lượt 18. Đến nửa lượt 20, quân trên hai ô được đánh dấu đổi chỗ.",
      en: "In Swap, pair A is announced at ply 18. At ply 20, the pieces on the two marked squares trade places.",
    },
    cta: { vi: "Chơi ván Swap", en: "Play Swap" },
  },
  {
    id: "swap",
    image: "./media/shift-swap-morph.jpg",
    secondaryImage: "./media/shift-live-3d.png",
    launchEffect: "swap",
    tabLabel: { vi: "Swap", en: "Swap" },
    badge: { vi: "Đổi chỗ và biến quân", en: "Swap and Square Morph" },
    title: { vi: "Đổi ô, đổi quân", en: "A New Square, a New Piece" },
    subtitle: {
      vi: "Một lần đổi chỗ có thể biến Mã thành Tượng hoặc Tượng thành Mã.",
      en: "One swap can turn a knight into a bishop or a bishop into a knight.",
    },
    summary: {
      vi: "Swap đổi chỗ hai quân trên cặp A. Square Morph xảy ra khi Mã hoặc Tượng được SHIFT sang ô khác màu với ô ban đầu.",
      en: "Swap exchanges the pieces on pair A. Square Morph occurs when SHIFT moves a knight or bishop to a square of the opposite color.",
    },
    rules: {
      vi: [
        "Cặp A được báo ở nửa lượt 18. Hai quân đổi chỗ ở nửa lượt 20.",
        "Mã sang ô khác màu hóa Tượng. Tượng sang ô khác màu hóa Mã.",
        "Vua và Tốt không bị SHIFT di chuyển. Thế chiếu xuất hiện ngay sau SHIFT được vô hiệu hóa.",
      ],
      en: [
        "Pair A is announced at ply 18. The pieces swap at ply 20.",
        "A knight landing on the opposite square color becomes a bishop. A bishop becomes a knight.",
        "Kings and pawns never move through SHIFT. Any check that appears immediately after SHIFT is neutralized.",
      ],
    },
    exampleTitle: { vi: "Mã từ c3 sang c4", en: "A Knight from c3 to c4" },
    exampleBody: {
      vi: "Một Mã ở ô tối c3 đổi chỗ với một Xe ở ô sáng c4. Sau Swap, Tượng đứng ở c4 và Xe đứng ở c3.",
      en: "A knight on dark square c3 swaps with a rook on light square c4. After Swap, a bishop stands on c4 and the rook stands on c3.",
    },
    cta: { vi: "Thử Swap và Square Morph", en: "Try Swap and Square Morph" },
  },
  {
    id: "slide",
    image: "./media/shift-slide-double.jpg",
    launchEffect: "slide",
    tabLabel: { vi: "Slide và Double", en: "Slide and Double" },
    badge: { vi: "Trượt quân và đổi hai cặp", en: "Slide and Two-Pair Swap" },
    title: { vi: "Một ô trống, hai cặp ô", en: "An Empty Square, Two Pairs" },
    subtitle: {
      vi: "Slide đưa quân vào ô trống. Double đổi chỗ hai cặp ô cùng lúc.",
      en: "Slide moves a piece into an empty square. Double swaps two pairs at once.",
    },
    summary: {
      vi: "Trong Slide, chỉ cần một ô trống trong cặp được đánh dấu để quân ở ô kia trượt sang. Double tác động lên bốn ô thuộc hai cặp riêng biệt.",
      en: "In Slide, one empty square in the marked pair gives the other piece somewhere to go. Double acts on four squares across two disjoint pairs.",
    },
    rules: {
      vi: [
        "Trong Slide, khi một ô được đánh dấu có quân và ô kia trống, quân trượt sang ô trống.",
        "Trong Double, hai cặp A và B không có ô nào chung.",
        "Double thực hiện cả hai lần đổi chỗ cùng lúc trong một lần SHIFT.",
      ],
      en: [
        "In Slide, if one marked square holds a piece and the other is empty, the piece slides into the empty square.",
        "In Double, pairs A and B share no squares.",
        "Double resolves both swaps together in the same SHIFT.",
      ],
    },
    exampleTitle: { vi: "Xe trượt vào ô trống", en: "A Rook Slides into an Empty Square" },
    exampleBody: {
      vi: "Nếu cặp được đánh dấu là b2 và b4, Xe ở b2 sẽ trượt sang b4 khi b4 đang trống.",
      en: "If b2 and b4 are the marked pair, a rook on b2 slides to b4 when b4 is empty.",
    },
    cta: { vi: "Thử chế độ Slide", en: "Try Slide" },
  },
  {
    id: "clash",
    image: "./media/shift-simultaneous-clash.jpg",
    launchEffect: "swap",
    tabLabel: { vi: "Clash", en: "Clash" },
    badge: { vi: "Di chuyển đồng thời", en: "Simultaneous Turn" },
    title: { vi: "Khi hai quân va chạm", en: "When Two Pieces Collide" },
    subtitle: {
      vi: "Hai bên chọn nước đi bí mật và thực hiện cùng lúc.",
      en: "Both players choose in secret and move at the same time.",
    },
    summary: {
      vi: "Trong Swap, hai nước đi đồng thời có thể dẫn đến Clash. Khi xảy ra va chạm, cả hai quân đều bị loại.",
      en: "In Swap, simultaneous moves can trigger a Clash. A collision removes both pieces.",
    },
    rules: {
      vi: [
        "Ở nửa lượt 18 của Swap, mỗi bên bí mật chọn một nước cho nửa lượt 20.",
        "Hai nước diễn ra cùng lúc ở nửa lượt 20. Clash xảy ra khi hai quân chung đích, đối đầu trực diện hoặc cắt đường nhau.",
        "Cả hai quân trong vụ va chạm đều bị loại. Kết quả hiển thị là Clash x2.",
      ],
      en: [
        "At ply 18 in Swap, each player secretly chooses a move for ply 20.",
        "At ply 20, the moves resolve together. A Clash occurs if the pieces target the same square, collide head-on, or cross paths.",
        "Both pieces in the collision are removed. The result is shown as Clash x2.",
      ],
    },
    exampleTitle: { vi: "Cùng nhắm ô d5", en: "Both Aim for d5" },
    exampleBody: {
      vi: "Mã Trắng từ c3 và Mã Đen từ f4 cùng nhắm ô d5. Hai nước được thực hiện đồng thời, cả hai Mã bị loại và d5 vẫn trống.",
      en: "White’s knight from c3 and Black’s knight from f4 both aim for d5. The moves resolve together, both knights are removed, and d5 stays empty.",
    },
    cta: { vi: "Chơi Swap với Clash", en: "Play Swap with Clash" },
  },
];

export const TRAILER_SCENES: TrailerScene[] = [
  {
    image: "./media/story-01-valcourt-workshop.jpg",
    durationSec: 3.6,
    tag: { vi: "Xưởng Valcourt", en: "Valcourt Workshop" },
    headline: { vi: "Bàn cờ biết chuyển mình", en: "The Board That Shifts" },
    subtitle: {
      vi: "Nghệ nhân Aurel Maren giấu cả một bộ máy đồng bên dưới mặt bàn gỗ.",
      en: "Craftsman Aurel Maren hid a clockwork engine beneath the wooden board.",
    },
  },
  {
    image: "./media/story-02-clockwork-table.jpg",
    durationSec: 3.4,
    tag: { vi: "Nhịp đồng hồ · 20 nước", en: "Clockwork · 20 Plies" },
    headline: { vi: "Báo trước hai nước", en: "Two Moves’ Warning" },
    subtitle: {
      vi: "Ô sắp đổi sáng đèn ở nước 18 — đủ 20 nước, bàn cờ tự đảo nhịp.",
      en: "Marked squares glow at ply 18 — at ply 20, the board shifts.",
    },
  },
  {
    image: "./media/shift-swap-morph.jpg",
    durationSec: 3.8,
    tag: { vi: "Đổi chỗ · Biến hình", en: "Swap · Morph" },
    headline: { vi: "Mã hóa Tượng trong chớp mắt", en: "Knights Turn to Bishops" },
    subtitle: {
      vi: "Đổi quân giữa hai ô đánh dấu; sang khác màu ô, Mã và Tượng tự đổi vai.",
      en: "Two marked squares trade pieces; knights and bishops morph on opposite colors.",
    },
  },
  {
    image: "./media/shift-slide-double.jpg",
    durationSec: 3.4,
    tag: { vi: "Trượt ô · Đổi kép", en: "Slide · Double" },
    headline: { vi: "Mở đường thế trận mới", en: "Open New Tactical Lines" },
    subtitle: {
      vi: "Quân trượt thẳng sang ô trống, hoặc hai cặp A · B cùng đổi chỗ một lượt.",
      en: "Slide into an empty marked square, or swap two pairs at once.",
    },
  },
  {
    image: "./media/shift-simultaneous-clash.jpg",
    durationSec: 3.6,
    tag: { vi: "Nước 20 · Đánh cùng lúc", en: "Ply 20 · Simultaneous" },
    headline: { vi: "Va chạm triệt tiêu ×2", en: "Double Clash!" },
    subtitle: {
      vi: "Hai bên chốt nước bí mật — chung đích hay cắt đường là cùng rời bàn.",
      en: "Lock secret moves together — collide or cross paths and both pieces fall.",
    },
  },
  {
    image: "./media/story-03-library-park-legacy.jpg",
    durationSec: 3.6,
    tag: { vi: "Công viên · Thư viện", en: "Park · Library" },
    headline: { vi: "Nhìn trước hai nước", en: "Think Two Moves Ahead" },
    subtitle: {
      vi: "Đấu máy, hai người cùng máy hoặc trực tuyến — ván cờ đang chờ bạn.",
      en: "Play vs Bot, local 2P, or online — your first match awaits.",
    },
  },
];

let trailerTime = 0;
export const TRAILER_STARTS = TRAILER_SCENES.map(({ durationSec }) => {
  const start = Math.round(trailerTime * 10) / 10;
  trailerTime += durationSec;
  return start;
});
