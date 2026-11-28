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
    title: { vi: "Bên dưới mặt gỗ", en: "Beneath the Grain" },
    lead: {
      vi: "Tại xưởng Valcourt, Aurel Maren giấu một bộ bánh răng đồng thau dưới bàn cờ do chính tay ông làm.",
      en: "At the Valcourt workshop, Aurel Maren hid a set of brass gears beneath a chessboard he made by hand.",
    },
    paragraphs: {
      vi: [
        "Xưởng Valcourt làm cả đồ gỗ lẫn bộ máy đồng hồ. Aurel dùng gỗ phong sáng và gỗ óc chó sẫm để ghép mặt bàn cờ, rồi lắp bộ bánh răng bên dưới.",
        "Cứ sau 20 nửa lượt, cơ cấu lại kích hoạt một lần SHIFT. Chỉ một cặp ô được đánh dấu cũng đủ làm thay đổi thế cờ mà hai bên vừa gây dựng.",
      ],
      en: [
        "The Valcourt workshop made furniture and clockwork. Aurel fitted pale maple and dark walnut into a chessboard, then mounted the gears underneath.",
        "Every 20 half-moves, the mechanism triggers a SHIFT. A single marked pair can change the position both players have spent the last ten turns building.",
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
      vi: "Aurel Maren cho người chơi biết trước hai ô sắp đổi chỗ. Từ lúc chúng được đánh dấu, cả hai bên đã phải tính lại nước đi.",
      en: "Aurel Maren gave players advance warning. Once two squares were marked, both sides had to rethink their plans.",
    },
    paragraphs: {
      vi: [
        "Trong Swap, cặp A được báo ở nửa lượt 18. Đến nửa lượt 20, hai quân trên cặp ô ấy đổi chỗ. Mã sang ô khác màu sẽ hóa Tượng, còn Tượng sang ô khác màu sẽ hóa Mã.",
        "Bộ máy còn có hai chế độ khác. Trong Slide, nếu một ô được đánh dấu đang trống, quân ở ô kia trượt sang đó. Trong Double, hai cặp A và B không chung ô đổi chỗ cùng lúc.",
      ],
      en: [
        "In Swap, pair A is announced at ply 18. At ply 20, the pieces on those squares trade places. A knight that lands on a different-colored square becomes a bishop, and a bishop becomes a knight.",
        "The mechanism has two other modes. In Slide, a piece moves into the other marked square if it is empty. In Double, two disjoint pairs, A and B, swap at the same time.",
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
      vi: "Dưới tháp đồng hồ Valcourt, cả hai người chơi chọn nước đi trong im lặng. Đến lúc lộ nước, cả hai quân có thể rời bàn cờ.",
      en: "Under the Valcourt clock tower, both players choose their moves in secret. When the moves are revealed, both pieces can come off the board.",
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
      vi: "Ở Park, tháp đồng hồ nhìn xuống sân Valcourt. Ở Library, chiếc đồng hồ quả lắc đứng cạnh bàn cờ trong phòng đọc yên tĩnh của Aurel Maren.",
      en: "In Park, the clock tower overlooks the Valcourt courtyard. In Library, a grandfather clock stands beside the board in Aurel Maren’s quiet reading room.",
    },
    paragraphs: {
      vi: [
        "Ngoài sân, tiếng chuông vọng qua những bức tường. Trong phòng đọc, từng tiếng tích tắc nghe rõ giữa hai nước đi.",
        "Dù chọn khung cảnh nào, bạn vẫn có thể thử Double. Khi hai cặp ô cùng đổi chỗ, một thế cờ tưởng đã ổn định có thể đổi khác ở cả hai phía bàn cờ.",
      ],
      en: [
        "In the courtyard, the bell carries over the walls. In the reading room, each tick is audible between moves.",
        "You can try Double in either setting. When two pairs swap together, a settled position can change on both sides of the board.",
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
      vi: "Bộ bánh răng của Aurel Maren nằm ngay dưới mặt bàn cờ gỗ phong và óc chó.",
      en: "Aurel Maren’s brass gears sit just beneath the maple and walnut board.",
    },
    summary: {
      vi: "Cứ sau 20 nửa lượt, SHIFT tác động lên các ô được đánh dấu. Tùy chế độ, quân cờ có thể đổi chỗ theo một cặp, trượt vào ô trống hoặc đổi chỗ theo hai cặp cùng lúc.",
      en: "Every 20 half-moves, SHIFT acts on the marked squares. Depending on the mode, pieces swap in one pair, slide into an empty square, or swap in two pairs at once.",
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
        "Ở nửa lượt 20, hai nước được thực hiện đồng thời. Clash xảy ra nếu hai quân cùng đến một ô, lao thẳng vào nhau hoặc có đường đi cắt nhau.",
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
    durationSec: 5,
    tag: { vi: "Xưởng Valcourt", en: "Valcourt Workshop" },
    headline: { vi: "Một bàn cờ làm bằng tay", en: "A Chessboard Made by Hand" },
    subtitle: {
      vi: "Aurel Maren ghép từng ô gỗ phong và óc chó.",
      en: "Aurel Maren fits each maple and walnut square into place.",
    },
  },
  {
    image: "./media/story-02-clockwork-table.jpg",
    durationSec: 5,
    tag: { vi: "Bộ máy đồng thau", en: "Brass Clockwork" },
    headline: { vi: "Cứ 20 nửa lượt, bàn cờ lại SHIFT", en: "Every 20 Half-Moves, the Board Shifts" },
    subtitle: {
      vi: "Bên dưới mặt gỗ, bánh răng chờ đến nhịp tiếp theo.",
      en: "Beneath the wood, the gears wait for the next SHIFT.",
    },
  },
  {
    image: "./media/shift-swap-morph.jpg",
    durationSec: 5,
    tag: { vi: "Swap và Square Morph", en: "Swap and Square Morph" },
    headline: { vi: "Mã sang ô khác màu, hóa Tượng", en: "A Knight Changes Square Color and Becomes a Bishop" },
    subtitle: {
      vi: "Tượng qua ô khác màu cũng có thể hóa Mã.",
      en: "A bishop can become a knight the same way.",
    },
  },
  {
    image: "./media/shift-slide-double.jpg",
    durationSec: 5,
    tag: { vi: "Slide và Double", en: "Slide and Double" },
    headline: { vi: "Một ô trống hay hai cặp ô?", en: "One Open Square or Two Pairs?" },
    subtitle: {
      vi: "Trượt một quân vào ô trống trong Slide hoặc đổi chỗ hai cặp cùng lúc trong Double.",
      en: "Slide into an empty square or swap two pairs at once in Double.",
    },
  },
  {
    image: "./media/shift-simultaneous-clash.jpg",
    durationSec: 5,
    tag: { vi: "Clash x2", en: "Clash x2" },
    headline: { vi: "Hai nước đi cùng lúc", en: "Two Moves at Once" },
    subtitle: {
      vi: "Chọn nước trong bí mật. Nếu hai quân va chạm, cả hai bị loại.",
      en: "Choose in secret. If the pieces collide, both are removed.",
    },
  },
  {
    image: "./media/story-03-library-park-legacy.jpg",
    durationSec: 5,
    tag: { vi: "Park và Library", en: "Park and Library" },
    headline: { vi: "Từ sân Valcourt đến phòng đọc", en: "From the Courtyard to the Reading Room" },
    subtitle: {
      vi: "Chơi dưới tháp đồng hồ hay bên chiếc đồng hồ quả lắc của Aurel Maren.",
      en: "Play beneath the clock tower or beside Aurel Maren’s grandfather clock.",
    },
  },
];