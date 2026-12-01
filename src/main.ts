import { Chess, type Color, type Move, type Square } from "chess.js";
import { GameAudio } from "./audio";
import { copy, type CopyKey } from "./copy";
import {
  automaticMove,
  automaticMoveFor,
  fenForColor,
  Match,
  pickMatchEffect,
  shiftZonePreview,
  turnTimeMs,
  type EffectChoice,
  type MatchState,
  type MoveInput,
  type Settlement,
} from "./rules";
import { Connection, serverUrl, type Room, type RoomPacket, type SimultaneousPacket } from "./network";
import type { Difficulty } from "./bot";
import type { Stage } from "./stage";
import { BotPlayer, type MoveChoice } from "./bot-player";
import { BoardGrid } from "./board-grid";
import { ClockView, TurnClock } from "./clock-view";
import { drawPlayers } from "./players";
import { drawShift } from "./shift-hud";
import { shiftChallenge } from "./shift-challenge";
import { bindGamepad } from "./gamepad";
import { loopLobbyCinematic, previewPosition } from "./cinematic";
import { template } from "./template";
import { bindPreferenceControls, loadPreferences, savePreferences } from "./preferences";
import {
  BOT_RATINGS,
  formatSignedDelta,
  loadProfile,
  recordMatchResult,
  saveProfile,
  type EloDelta,
} from "./profile";
import { DialogStack, bindRovingTablist } from "./ui-primitives";
import { renderShiftCodexPage, syncCodexTabLabels, type CodexPageId } from "./shift-pages";
import { STORY_CHAPTERS, TRAILER_SCENES, TRAILER_STARTS } from "./story-data";
import "./style.css";

const host = document.querySelector<HTMLElement>("#app")!;
host.innerHTML = template;
const get = <E extends HTMLElement>(id: string) =>
  document.getElementById(id) as E;
const button = (id: string) => get<HTMLButtonElement>(id);
const dialog = (id: string) => get<HTMLDialogElement>(id);
const picker = get<HTMLSelectElement>("piece"),
  targetPicker = get<HTMLSelectElement>("target");
const screens = {
  start: get("start-screen"),
  codex: get("codex-screen"),
  mode: get("mode-screen"),
  online: get("online-screen"),
  lobby: get("lobby-screen"),
  play: get("play-screen"),
};
type Screen = keyof typeof screens;
const panels = new DialogStack();
const audio = new GameAudio();
const bot = new BotPlayer();
const boardGrid = new BoardGrid(get("board-grid"), (square) => void choose(square));
const clockView = new ClockView({ w: get("white-clock"), b: get("black-clock") });
const turnClock = new TurnClock({ w: get("white-player"), b: get("black-player") });
const preferences = loadPreferences();
const profile = loadProfile();
const onlineAvailable = import.meta.env.MODE !== "itch" || Boolean(import.meta.env.VITE_SERVER_URL?.trim());
audio.muted = preferences.muted;
const t = (key: CopyKey) => copy[preferences.language][key];
let currentMatchId = "";
let currentMatchElo: EloDelta | undefined;
let stage: Stage | undefined,
  match: Match | undefined,
  setting: "park" | "library" = "park";
let stageLoader: Promise<Stage | undefined> | undefined;
let flatBoard = false;
let selected: Square | undefined,
  busy = false,
  loading = false;
type LocalMode = "local" | "bot" | "challenge";
let mode: LocalMode | "online" = "local",
  difficulty: Difficulty = "normal";
let message: CopyKey | undefined,
  generation = 0;
let lastMove: Move | undefined;
let botReply: MoveChoice | undefined;
let localPendingWhite: MoveInput | undefined;
let localHandoffWaiting = false;
let botSimultaneousReply: MoveChoice | undefined;
let onlineSimultaneousLocked = false;
const undoHistory: { state: MatchState; lastMove?: Move }[] = [];
let legalCache: { match: Match; plies: number; side: Color; moves: Move[] } | undefined;
let network: Connection | undefined,
  room: Room | undefined,
  ownColor: Color = "w",
  status: CopyKey = "connected";
let watching = false;
let localReady = false;
let forcedResult: { winner: Color | null; reason: string } | undefined;
let roomQueue = Promise.resolve(),
  toastTimer: number | undefined,
  splashTimer: number | undefined,
  fxCalloutTimer: number | undefined,
  prologueStep = 0,
  acceptSent = false,
  lastOutcomeGeneration = -1;
let lastDoubleBeatPlies = -1;
let showcaseMode: "swap" | "slide" | "clash" = "swap";
let lobbyCinematic: AbortController | undefined;
let previewPaused = false;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mobileTouch = matchMedia("(pointer: coarse) and (max-width: 60rem)");
let triedMatchFullscreen = false;
let matchFullscreenPending = false;
let boardFocusOverride: boolean | undefined;

const input = (id: string) => get<HTMLInputElement>(id);
const select = (id: string) => get<HTMLSelectElement>(id);
const visualTheme = () => preferences.theme === "random" ? setting : preferences.theme;
function applyStagePreferences() {
  stage?.quality(preferences.quality === "high");
  stage?.preferences({
    speed: preferences.speed,
    cameraShake: preferences.shake,
    showHints: preferences.hints,
  });
}
function frameMatch() {
  host.dataset.boardView = flatBoard ? "2d" : preferences.boardView;
  host.dataset.facing = cameraSide();
  const higher = preferences.boardView === "3d-high";
  const pitch = mobileTouch.matches ? (higher ? 72 : 66) : (higher ? 60 : 55);
  if (!flatBoard) stage?.frame(cameraSide(), preferences.boardView === "2d", pitch, mobileTouch.matches);
}
function hideBriefing() {
  dialog("briefing").close();
}

function closePanels() {
  panels.closeAll();
}
let codexPage: CodexPageId = "overview";
let codexReturnScreen: Exclude<Screen, "codex"> = "start";
let codexInvoker: HTMLElement | undefined;
function pauseCodexVideo() {
  const video = document.getElementById("codex-trailer-video") as HTMLVideoElement | null;
  if (video && !video.paused) video.pause();
}
function renderCodex() {
  const tabs = get("codex-tabs");
  const body = get("codex-body");
  const backLabel = get("codex-back-label");
  const inMatch = codexReturnScreen === "play";
  backLabel.dataset.copy = inMatch ? "resume" : "back";
  backLabel.textContent = t(inMatch ? "resume" : "back");
  get("codex-header-actions").hidden = inMatch;
  syncCodexTabLabels(tabs, preferences.language, codexPage);
  body.setAttribute("aria-labelledby", `codex-tab-${codexPage}`);
  body.innerHTML = renderShiftCodexPage(codexPage, preferences.language, !inMatch);
  const video = body.querySelector("video");
  if (!video) return;
  const scenes = [...body.querySelectorAll<HTMLButtonElement>("[data-trailer-seek]")];
  video.addEventListener("timeupdate", () => {
    const current = scenes.filter((scene) => Number(scene.dataset.trailerSeek) <= video.currentTime).at(-1);
    scenes.forEach((scene) => {
      if (scene === current) scene.setAttribute("aria-current", "true");
      else scene.removeAttribute("aria-current");
    });
  });
  if (typeof VTTCue === "function") {
    const subtitles = video.addTextTrack("subtitles", "English", "en");
    TRAILER_SCENES.forEach(({ headline, subtitle, durationSec }, i) => {
      const start = TRAILER_STARTS[i];
      const cue = new VTTCue(start + 0.25, start + durationSec, `${headline.en}\n${subtitle.en}`);
      cue.line = 1;
      subtitles.addCue(cue);
    });
    subtitles.mode = preferences.language === "en" ? "showing" : "disabled";
  }
}
function openCodex(page: CodexPageId = "overview") {
  if (host.dataset.screen !== "codex") {
    codexReturnScreen = host.dataset.screen as Exclude<Screen, "codex">;
    const invoker = panels.entrance ?? document.activeElement;
    codexInvoker = invoker instanceof HTMLElement ? invoker : undefined;
  }
  codexPage = page;
  closePanels();
  renderCodex();
  screens.codex.scrollTop = 0;
  showScreen("codex", get("codex-back"));
  if (codexReturnScreen === "play") draw();
}
function closeCodex() {
  if (codexReturnScreen === "play" && match) {
    const over = ended();
    button("reopen-result").hidden = !over;
    showScreen("play", over ? button("reopen-result") : codexInvoker ?? button("menu"));
    draw();
  } else {
    showScreen(codexReturnScreen === "play" ? "start" : codexReturnScreen, codexInvoker);
  }
  codexInvoker = undefined;
}
function selectRuleEffect(effect: EffectChoice) {
  selectedEffectChoice = effect;
  for (const item of ruleChips) {
    const active = item.dataset.effectChoice === effect;
    item.setAttribute("aria-selected", String(active));
    item.tabIndex = active ? 0 : -1;
  }
  const summary = get("rule-summary");
  const hints = { auto: "ruleAutoHint", swap: "ruleSwapHint", slide: "ruleSlideHint", double: "ruleDoubleHint" } as const;
  summary.textContent = t(hints[effect]);
  summary.setAttribute("aria-labelledby", `effect-${effect}`);
}
function launchGameWithEffect(effect: "swap" | "slide" | "double") {
  pauseCodexVideo();
  selectRuleEffect(effect);
  void startLocal("bot");
}
function showScreen(active: Screen, focus?: HTMLElement) {
  const entering = host.dataset.screen !== active;
  if (entering) closePanels();
  if (active !== "codex") pauseCodexVideo();
  if (active !== "start") stopLobbyCinematic();
  for (const [key, node] of Object.entries(screens))
    node.hidden = key !== active;
  host.dataset.screen = active;
  const viewport = get("viewport");
  if (active === "play" && viewport.parentElement !== get("match-board-mount")) {
    get("match-board-mount").prepend(viewport);
  } else if (active === "start" && viewport.parentElement !== get("start-board-mount")) {
    get("start-board-mount").append(viewport);
  }
  viewport.setAttribute("aria-hidden", String(active !== "play"));
  button("menu").hidden = active !== "play";
  get("board-grid").inert = active !== "play";
  get("board-grid").hidden = active !== "play";
  if (active !== "play") {
    hideBriefing();
    hideStartSplash();
    hideFxCallout();
    get("simultaneous-banner").hidden = true;
    button("reopen-result").hidden = true;
    clearTimeout(toastTimer);
    clearToast();
    audio.setMusicMood(preferences.lobbySound ? "lobby" : "off");
  }
  if (entering) screens[active].scrollTop = 0;
  const defaultFocus = { start: "start", mode: "local-mode", online: "quick", lobby: "cancel-online", play: "menu", codex: "codex-back" };
  if (focus || entering) {
    const target = focus?.getClientRects().length ? focus : get(defaultFocus[active]);
    target.focus({ preventScroll: true });
  }
  if (active === "start" && entering) void showPreview();
}
function openPanel(id: string, invoker?: HTMLElement) {
  panels.open(dialog(id), invoker);
  updateLobbyCinematic();
}
const noticeTitles: Partial<Record<CopyKey, CopyKey>> = {
  automaticMove: "automaticMoveTitle",
  pausedOnline: "connectionInterrupted",
  clashOccurred: "clashOccurredTitle",
  shiftMorphed: "shiftMorphedTitle",
  checkNeutralized: "checkNeutralizedTitle",
};
function clearToast() {
  get("board-toast-title").textContent = "";
  get("board-toast-text").textContent = "";
}
function toast(key: CopyKey) {
  const title = noticeTitles[key];
  get("board-toast").dataset.tone =
    key === "automaticMove" ||
    key === "webgl" ||
    key === "shiftMorphed" ||
    key === "checkNeutralized"
      ? "info"
      : "warning";
  get("board-toast-title").textContent = title ? t(title) : "";
  get("board-toast-text").textContent = t(key);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(clearToast, 4200);
}
function hideFxCallout() {
  clearTimeout(fxCalloutTimer);
  const el = get("fx-callout");
  el.classList.remove("active");
  el.hidden = true;
}
function showFxCallout(key: CopyKey, tone: "accent" | "sage" | "crimson" = "accent") {
  if (reducedMotion.matches || host.dataset.screen !== "play") return;
  const el = get("fx-callout");
  el.textContent = t(key);
  el.dataset.tone = tone;
  if (match && (key === "fxShiftGo" || key === "fxShiftLock")) el.dataset.shiftEffect = match.effect;
  else delete el.dataset.shiftEffect;
  el.hidden = false;
  el.classList.remove("active");
  void el.offsetWidth;
  el.classList.add("active");
  clearTimeout(fxCalloutTimer);
  fxCalloutTimer = window.setTimeout(() => {
    el.classList.remove("active");
    el.hidden = true;
  }, 1180);
}
function hideStartSplash() {
  clearTimeout(splashTimer);
  const splash = get("shift-splash");
  splash.classList.remove("visible");
  delete splash.dataset.variant;
  splash.hidden = true;
}
function triggerSplash(title: string, detail: string, variant?: "clash", duration = 1700) {
  if (reducedMotion.matches) return;
  const splash = get("shift-splash");
  get("shift-splash-title").textContent = title;
  get("shift-splash-text").textContent = detail;
  if (variant) splash.dataset.variant = variant;
  else delete splash.dataset.variant;
  splash.hidden = false;
  splash.classList.remove("visible");
  void splash.offsetWidth;
  splash.classList.add("visible");
  clearTimeout(splashTimer);
  splashTimer = window.setTimeout(() => {
    splash.classList.remove("visible");
    splashTimer = window.setTimeout(() => {
      splash.hidden = true;
      delete splash.dataset.variant;
    }, 320);
  }, duration);
}
function showStartSplash() {
  if (!match) return;
  triggerSplash("SHIFT · " + t(match.effect), t(`${match.effect}Text`));
}
function showDoubleBeatSplash() {
  triggerSplash(t("doubleBeatTitle"), t("doubleBeatDetail"), "clash", 2000);
}
function renderPrologueCard() {
  if (!dialog("prologue-overlay").open) return;
  const lang = preferences.language;
  const chapter = STORY_CHAPTERS[prologueStep] ?? STORY_CHAPTERS[0];
  const art = get<HTMLImageElement>("prologue-art");
  art.src = chapter.image;
  art.alt = chapter.title[lang];
  get("prologue-location").textContent = chapter.location[lang];
  get("prologue-numeral").textContent = chapter.numeral;
  get("prologue-title").textContent = chapter.title[lang];
  const text = get("prologue-text");
  text.textContent = chapter.lead[lang];
  const body = get("prologue-body");
  body.replaceChildren(
    ...chapter.paragraphs[lang].map((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      return p;
    }),
  );
  get("prologue-note").textContent = `“${chapter.note[lang]}” — Aurel Maren`;
  button("prologue-prev").hidden = prologueStep === 0;
  const launchBtn = button("prologue-launch");
  const inMatch = host.dataset.screen === "codex" && codexReturnScreen === "play";
  launchBtn.hidden = inMatch;
  launchBtn.textContent = chapter.launchCta[lang];
  launchBtn.dataset.launchEffect = chapter.launchEffect;
  const action = button("prologue-action");
  action.textContent = t(
    prologueStep === STORY_CHAPTERS.length - 1 ? inMatch ? "close" : "prologueBegin" : "prologueContinue",
  );
  const dots = get("prologue-dots").children;
  for (let i = 0; i < dots.length; i++) {
    dots[i].classList.toggle("active", i === prologueStep);
    dots[i].classList.toggle("done", i < prologueStep);
  }
}
function openPrologue(startStep = 0) {
  prologueStep = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, startStep));
  pauseCodexVideo();
  openPanel("prologue-overlay");
  renderPrologueCard();
  void audio.unlock().then(() => audio.prologueChime()).catch(() => {});
}
function advancePrologue() {
  if (prologueStep < STORY_CHAPTERS.length - 1) {
    prologueStep++;
    renderPrologueCard();
    dialog("prologue-overlay").scrollTop = 0;
  } else if (host.dataset.screen === "codex" && codexReturnScreen === "play") {
    dialog("prologue-overlay").close();
  } else {
    showScreen("mode", button("local-mode"));
  }
}
function retreatPrologue() {
  if (prologueStep <= 0) return;
  prologueStep--;
  renderPrologueCard();
  dialog("prologue-overlay").scrollTop = 0;
  if (prologueStep === 0) button("prologue-action").focus({ preventScroll: true });
}
function setShowcaseMode(next: "swap" | "slide" | "clash") {
  showcaseMode = next;
  const container = get("shift-showcase");
  container.dataset.showcase = next;
  get("showcase-panel").setAttribute("aria-labelledby", `preview-${next}`);
  const captionKey: Record<typeof next, CopyKey> = {
    swap: "showcaseCaptionSwap",
    slide: "showcaseCaptionSlide",
    clash: "showcaseCaptionClash",
  };
  get("showcase-caption").textContent = t(captionKey[next]);
}
function resetSimultaneousState() {
  localPendingWhite = undefined;
  localHandoffWaiting = false;
  botSimultaneousReply = undefined;
  onlineSimultaneousLocked = false;
}
const ended = () => Boolean(match?.isEnded() || forcedResult);
const activePlaySide = (): Color => {
  if (!match) return "w";
  if (match.isSimultaneousTurn()) {
    if (mode === "local") return localPendingWhite ? "b" : "w";
    return watching ? "w" : ownColor;
  }
  return match.chess.turn();
};
const cameraSide = (): Color => {
  if (mode === "local") {
    if (!preferences.localFlip || !match) return "w";
    if (match.isSimultaneousTurn()) return localPendingWhite && !localHandoffWaiting ? "b" : "w";
    return match.chess.turn();
  }
  return watching ? "w" : ownColor;
};
const mayPlay = (over = ended()) => {
  if (host.dataset.screen !== "play" || !match || watching || busy || over) return false;
  if (mode === "online") {
    if (
      status !== "connected" ||
      room?.phase !== "playing" ||
      !room.players.every((p) => p.connected)
    )
      return false;
    if (match.isSimultaneousTurn()) {
      return !onlineSimultaneousLocked && !room.simultaneous?.[ownColor];
    }
    return match.chess.turn() === ownColor;
  }
  if (!localReady) return false;
  if (match.isSimultaneousTurn()) {
    if (mode === "local") return !localHandoffWaiting;
    return true;
  }
  return mode === "local" || match.chess.turn() === ownColor;
};

function drawSimultaneousBanner(over: boolean) {
  const banner = get("simultaneous-banner");
  const challenge = mode === "challenge";
  const simultaneous = Boolean(match?.isSimultaneousTurn());
  const active = Boolean(
    match &&
      !over &&
      (simultaneous || challenge) &&
      (mode === "online" ? room?.phase === "playing" : localReady),
  );
  banner.toggleAttribute("data-challenge", challenge);
  banner.hidden = !active;
  if (!active || !match) return;
  get("simultaneous-locks").hidden = !simultaneous;
  const handoff = button("simultaneous-handoff");
  const lockW = get("lock-w");
  const lockB = get("lock-b");
  let wLocked = false;
  let bLocked = false;
  if (mode === "local") {
    wLocked = Boolean(localPendingWhite);
    bLocked = false;
  } else if (mode === "bot") {
    wLocked = ownColor === "b" && Boolean(botSimultaneousReply);
    bLocked = ownColor === "w" && Boolean(botSimultaneousReply);
  } else if (challenge) {
    bLocked = simultaneous;
  } else {
    wLocked = Boolean(room?.simultaneous?.w || (ownColor === "w" && onlineSimultaneousLocked));
    bLocked = Boolean(room?.simultaneous?.b || (ownColor === "b" && onlineSimultaneousLocked));
  }
  lockW.dataset.locked = String(wLocked);
  lockB.dataset.locked = String(bLocked);
  for (const [lock, side, locked] of [[lockW, "whiteSide", wLocked], [lockB, "blackSide", bLocked]] as const) {
    const label = `${t(side)} · ${t(locked ? "moveLocked" : "moveUnlocked")}`;
    lock.title = label;
    lock.setAttribute("aria-label", label);
  }
  if (challenge) {
    handoff.hidden = true;
    get("simultaneous-title").textContent = t(simultaneous ? "challengeClash" : "challengeCapture");
    get("simultaneous-detail").textContent = t(simultaneous ? "challengeClashHint" : "challengeCaptureHint");
  } else if (mode === "local" && localHandoffWaiting) {
    get("simultaneous-title").textContent = t("simultaneousHandoffTitle");
    get("simultaneous-detail").textContent = t("simultaneousHandoffBody");
    handoff.textContent = t("simultaneousHandoffAction");
    handoff.hidden = false;
  } else {
    handoff.hidden = true;
    get("simultaneous-title").textContent = t("simultaneousTurn");
    if (mode === "online" && (onlineSimultaneousLocked || room?.simultaneous?.[ownColor])) {
      get("simultaneous-detail").textContent = t("simultaneousLocked");
    } else if (mode === "local") {
      get("simultaneous-detail").textContent = t(
        localPendingWhite ? "simultaneousPickBlack" : "simultaneousPickWhite",
      );
    } else {
      get("simultaneous-detail").textContent = t(
        ownColor === "w" ? "simultaneousPickWhite" : "simultaneousPickBlack",
      );
    }
  }
}

function draw(keepTarget = false) {
  if (!match) return;
  const { chess, pending, plies, effect } = match;
  const challenge = mode === "challenge";
  const simultaneous = match.isSimultaneousTurn();
  const side = activePlaySide();
  const over = ended();
  const playable = mayPlay(over);
  const king = chess.isCheck()
    ? chess
        .board()
        .flat()
        .find((p) => p?.type === "k" && p.color === chess.turn())
    : undefined;
  if (
    playable &&
    (legalCache?.match !== match || legalCache.plies !== plies || legalCache.side !== side)
  ) {
    legalCache = { match, plies, side, moves: match.legalMovesFor(side) };
  }
  const legal = playable ? legalCache!.moves : [];
  const squares = [...new Set(legal.filter((move) => move.from === selected).map((move) => move.to))];
  const turn = get("turn");
  turn.dataset.side = side;
  const turnHud = get("turn-hud");
  turnHud.dataset.side = side;
  turnHud.dataset.check = String(Boolean(king && !over));
  turnHud.dataset.simultaneous = String(Boolean(simultaneous));
  turnHud.dataset.over = String(over);
  turn.textContent = forcedResult
    ? resultTitle(forcedResult.winner)
    : over && chess.isCheckmate()
      ? t(chess.turn() === "w" ? "blackWins" : "whiteWins")
      : over
        ? t("draw")
        : simultaneous
          ? t("simultaneousLabel")
          : bot.thinking && chess.turn() !== ownColor
            ? t("thinking")
            : t(chess.turn() === "w" ? "whiteTurn" : "blackTurn") +
            (king ? " · " + t("check") : "");
  get("rule").textContent =
    t("sharedShift") + " · " + t(effect) + " · " + t(match.mode);
  const map = visualTheme();
  host.dataset.setting = map;
  get("location").textContent = t(map);
  get("match-identity").textContent =
    challenge ? t("shiftChallenge") : mode === "local"
      ? t("localMode")
      : (mode === "bot"
          ? t("botMode") + " · " + t(difficulty)
          : t("roomCode") + " " + room?.code) +
        " · " +
        t(watching ? "watching" : ownColor === "w" ? "yourWhite" : "yourBlack");
  drawShift(match, t, message, pending, over, undefined, challenge);
  drawSimultaneousBanner(over);
  if (host.dataset.screen === "play") {
    audio.setMusicMood(
      over
        ? "off"
        : simultaneous || Boolean(pending) || Boolean(king)
          ? "tension"
          : "calm",
    );
  }
  if (
    host.dataset.screen === "play" &&
    simultaneous &&
    !challenge &&
    !over &&
    !busy &&
    (mode === "online" ? room?.phase === "playing" : localReady) &&
    lastDoubleBeatPlies !== plies
  ) {
    lastDoubleBeatPlies = plies;
    showDoubleBeatSplash();
  } else if (!simultaneous) {
    lastDoubleBeatPlies = -1;
  }
  drawPlayers(match, side, over, t, mode === "local" || watching ? undefined : ownColor, !challenge);
  const previous = keepTarget ? targetPicker.value : "";
  const possible = new Set(legal.map((m) => m.from));
  picker.replaceChildren(new Option(t("pickPiece"), ""));
  for (const p of chess.board().flat())
    if (p?.color === side && possible.has(p.square))
      picker.add(new Option(t(p.type) + " " + p.square, p.square));
  picker.value = selected ?? "";
  picker.disabled = !playable;
  targetPicker.replaceChildren(
    new Option(t("pickTarget"), ""),
    ...squares.map((s) => new Option(s, s)),
  );
  targetPicker.value = previous;
  targetPicker.disabled = !playable || !squares.length;
  button("confirm-move").disabled =
    targetPicker.disabled || !targetPicker.value;
  const moves = match.log.map((entry, index) => {
    const row = document.createElement("li");
    row.textContent = `${index + 1}. ${entry === "shift-skipped" ? t("shiftSkippedLog") : entry}`;
    return row;
  });
  get("log").replaceChildren(...moves);
  get("inline-log").replaceChildren(...moves.slice(-5).map((row) => row.cloneNode(true)));
  get("history-empty").hidden = get("inline-log-empty").hidden = moves.length > 0;
  button("new-game").hidden = watching;
  button("resign").hidden = watching || challenge;
  button("resign").disabled = over || busy || (mode === "online" && room?.phase !== "playing");
  button("new-game").disabled = busy || (mode === "online" && room?.phase !== "playing");
  button("undo").hidden = mode === "online" || challenge;
  button("undo").disabled = !canUndo();
  boardGrid.draw(chess, {
    side: cameraSide(), activeSide: side, playable, selected, lastMove,
    targets: squares, hints: preferences.hints, check: king?.square, shifts: over ? undefined : pending?.pairs,
  }, t);
  const zone = over || pending ? null : shiftZonePreview(match);
  stage?.indicate(
    over ? null : pending,
    selected,
    squares,
    king?.square,
    lastMove,
    message === "shiftApplied",
    zone?.squares ?? [],
  );
  stage?.setInteraction(!flatBoard && playable, side);
}
function drawProfile() {
  get("profile-name").textContent = profile.name;
  get("profile-elo-value").textContent = String(profile.rating);
  get("profile-record").textContent = t("profileRecord")
    .replace("{w}", String(profile.wins))
    .replace("{d}", String(profile.draws))
    .replace("{l}", String(profile.losses));
  get("mode-profile-name").textContent = profile.name;
  get("mode-profile-elo").textContent = String(profile.rating);
  const selectedDiff = (get<HTMLSelectElement>("difficulty")?.value as Difficulty) || "normal";
  get("bot-rating-tag").textContent = `${t("ratedBadge")} · ${t("eloLabel")} ${BOT_RATINGS[selectedDiff]}`;
}
function resultTitle(winner: Color | null) {
  if (mode === "challenge") return t(winner === "w" ? "challengeCleared" : "challengeMissed");
  return t(
    winner === null ? "draw" : winner === "w" ? "whiteWins" : "blackWins",
  );
}
function winner() {
  return forcedResult ? forcedResult.winner : match?.chess.isCheckmate()
    ? (match.chess.turn() === "w" ? "b" : "w") : null;
}
function playOutcome() {
  if (lastOutcomeGeneration === generation) return;
  lastOutcomeGeneration = generation;
  const result = winner();
  if (result === null) audio.draw();
  else if (mode === "local" || watching || result === ownColor) {
    audio.victory();
    stage?.celebrate();
  } else audio.defeat();
}
function ensureResultRecorded() {
  if (!match || mode === "challenge" || !ended() || !currentMatchId) return undefined;
  const winColor = winner();
  const outcome =
    winColor === null ? "draw" : winColor === ownColor ? "win" : "loss";
  const opponentName =
    mode === "bot"
      ? `${t("botMode")} (${t(difficulty)})`
      : mode === "online"
        ? room?.players.find((p) => p.color !== ownColor)?.name ?? t("onlineMode")
        : t("localMode");
  currentMatchElo = recordMatchResult(profile, {
    matchId: currentMatchId,
    mode,
    watching,
    difficulty,
    opponentName,
    outcome,
  });
  drawProfile();
  return currentMatchElo;
}
function drawResult() {
  const challenge = mode === "challenge";
  const cleared = challenge && winner() === "w";
  const elo = ensureResultRecorded();
  get("result-title").textContent = resultTitle(winner());
  get("result-detail").textContent =
    challenge
      ? t(cleared ? "challengeClearedDetail" : forcedResult?.reason === "missed-clash"
        ? "challengeMissedClash" : "challengeMissedCapture")
      : forcedResult?.reason === "left"
      ? t("opponentLeft")
      : forcedResult?.reason === "resigned"
        ? t("resigned")
        : forcedResult?.reason === "timeout"
          ? t("timeout")
          : match?.chess.isCheckmate()
            ? t("checkmateReason")
            : match?.chess.isStalemate()
              ? t("stalemateReason")
              : match?.isEnded()
                ? t("drawReason")
                : t("finished");
  const epilogues: readonly CopyKey[] = ["epilogue1", "epilogue2", "epilogue3"];
  get("result-lore").hidden = challenge;
  get("result-lore").textContent = t(epilogues[(generation + (match?.plies ?? 0)) % epilogues.length]);
  const ratingBox = get("result-rating");
  const unratedBox = get("result-unrated");
  if (elo?.rated) {
    ratingBox.hidden = false;
    unratedBox.hidden = true;
    get("result-elo-before").textContent = String(elo.before);
    get("result-elo-after").textContent = String(elo.after);
    const deltaEl = get("result-elo-delta");
    deltaEl.textContent = formatSignedDelta(elo.delta);
    deltaEl.dataset.sign = elo.delta > 0 ? "pos" : elo.delta < 0 ? "neg" : "zero";
    get("result-rating-opponent").textContent = t("opponentElo")
      .replace("{name}", elo.opponentName)
      .replace("{n}", String(elo.opponentRating ?? 1200));
  } else {
    ratingBox.hidden = true;
    unratedBox.hidden = challenge;
    unratedBox.textContent = t(watching ? "unratedSpectateNote" : "unratedLocalNote");
  }
  button("result-undo").hidden = !canUndo();
  button("challenge-full-match").hidden = !cleared;
  button("rematch").hidden = watching;
  button("rematch").classList.toggle("primary", !cleared);
  button("rematch").disabled =
    mode === "online" &&
    (!room?.players.every((p) => p.connected) ||
      room.players.length < 2 ||
      Boolean(room.players.find((p) => p.color === ownColor)?.rematch));
  button("rematch").textContent = t(
    challenge ? "challengeRetry" : button("rematch").disabled ? "waitingRematch" : "rematch",
  );
}
function showResult() {
  if (!match || !ended()) return;
  hideBriefing();
  button("reopen-result").hidden = true;
  drawResult();
  if (host.dataset.screen === "codex" && codexReturnScreen === "play") return;
  if (dialog("result-dialog").open) return;
  closePanels();
  openPanel("result-dialog");
}
function drawBriefing() {
  if (!match) return;
  const theme = visualTheme();
  const map = t(theme);
  const timing = t(match.mode);
  for (const panel of ["briefing", "shift-rules"]) {
    get(`${panel}-title`).textContent = "SHIFT · " + t(match.effect);
    get(`${panel}-badge-map`).textContent = map;
    get(`${panel}-badge-timing`).textContent = timing;
    get(`${panel}-effect`).textContent = t(`${match.effect}Text`);
  }
}
function showBriefing() {
  drawBriefing();
  updateBriefingStatus();
  openPanel("briefing");
}
function updateBriefingStatus() {
  const disconnected = mode === "online" && status !== "connected";
  const accepted = mode === "online" &&
    (acceptSent || Boolean(room?.players.find((p) => p.id === playerId)?.accepted));
  button("accept-shift").disabled = matchFullscreenPending || accepted || disconnected;
  const waiting = get("briefing-status");
  waiting.hidden = !matchFullscreenPending && !accepted && !disconnected;
  waiting.dataset.status = disconnected ? status : "";
  waiting.textContent = disconnected ? t(status)
    : matchFullscreenPending ? t("enteringFullscreen") : accepted ? t("waitingAccept") : "";
}
function labelIcon(control: HTMLElement, label: string) {
  control.setAttribute("aria-label", label);
  control.title = label;
}
function drawSound() {
  const control = button("sound");
  control.dataset.active = String(!audio.muted);
  get("sound-action").textContent = t(audio.muted ? "soundOff" : "mute");
}
function drawFullscreen() {
  const active = Boolean(document.fullscreenElement);
  const label = t(active ? "exitFullscreen" : "enterFullscreen");
  button("fullscreen").dataset.active = String(active);
  get("fullscreen-action").textContent = label;
  const boardControl = button("play-fullscreen");
  boardControl.dataset.active = String(active);
  labelIcon(boardControl, label);
  boardControl.title = `${label} (F)`;
  drawBoardFocus();
}
function drawBoardFocus() {
  const focused = boardFocusOverride ?? (mode === "challenge" || mobileTouch.matches || Boolean(document.fullscreenElement));
  screens.play.dataset.boardFocus = String(focused);
  const control = button("board-focus");
  control.setAttribute("aria-pressed", String(focused));
  control.title = t(focused ? "showSidebar" : "hideSidebar");
  stage?.setBoardFocus(focused);
}
function translate() {
  document.documentElement.lang = preferences.language;
  host
    .querySelectorAll<HTMLElement>("[data-copy]")
    .forEach((n) => (n.textContent = t(n.dataset.copy as CopyKey)));
  host
    .querySelectorAll<HTMLElement>("[data-label]")
    .forEach((n) =>
      n.setAttribute("aria-label", t(n.dataset.label as CopyKey)),
    );
  for (const node of host.querySelectorAll<HTMLElement>("[data-tooltip]"))
    labelIcon(node, t(node.dataset.tooltip as CopyKey));
  drawSound();
  drawFullscreen();
  drawProfile();
  const initialStatus = document.getElementById("initial-loader-status");
  if (initialStatus) initialStatus.textContent = t("loading");
  setShowcaseMode(showcaseMode);
  selectRuleEffect(selectedEffectChoice);
  drawPreviewControl();
  if (get("settings-notice").textContent) {
    get("settings-notice").textContent = t("fullscreenUnavailable");
  }
  drawBriefing();
  updateBriefingStatus();
  renderPrologueCard();
  if (host.dataset.screen === "codex") renderCodex();
  drawLobby();
  draw(true);
  if (ended() && dialog("result-dialog").open) drawResult();
}
function ensureStage() {
  if (flatBoard) return Promise.resolve(undefined);
  return stageLoader ??= import("./stage").then(({ Stage }) => {
    get<HTMLProgressElement>("loading-progress").value = 1;
    const scene = new Stage(get("viewport"));
    stage = scene;
    scene.setBoardFocus(screens.play.dataset.boardFocus === "true");
    scene.onSquare = (s, keepSelected) => void choose(s, keepSelected);
    applyStagePreferences();
    scene.canvas.setAttribute("aria-hidden", "true");
    scene.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      useFlatBoard();
    });
    return scene;
  }).catch(() => {
    useFlatBoard();
    return undefined;
  });
}
function useFlatBoard() {
  stopLobbyCinematic();
  flatBoard = true;
  get("viewport").dataset.flatBoard = "true";
  stage?.suspend();
  stage = undefined;
  drawPreviewControl();
  frameMatch();
  draw();
  if (host.dataset.screen === "play") toast("webgl");
}
function dismissInitialLoader() {
  const loader = document.getElementById("initial-loader");
  loader?.classList.add("loaded");
  setTimeout(() => loader?.remove(), 170);
}

function renderLobbyBoard(scene: Stage) {
  scene.setSetting(visualTheme());
  scene.sync(new Chess(previewPosition).board());
  scene.frame("w");
  scene.setPresentation(true);
}

async function showPreview() {
  const scene = await ensureStage();
  if (!scene || host.dataset.screen !== "start" || match || lobbyCinematic) return;
  try {
    renderLobbyBoard(scene);
  } catch {
    useFlatBoard();
    return;
  }
  drawPreviewControl();
  updateLobbyCinematic();
}

function drawPreviewControl() {
  get("start-board-mount").toggleAttribute("data-live", Boolean(stage));
  get("preview-label").textContent = t(stage ? "boardPreview" : "boardStill");
  const control = button("preview-motion");
  control.hidden = !stage || reducedMotion.matches;
  control.textContent = previewPaused ? "▶" : "Ⅱ";
  labelIcon(control, t(previewPaused ? "playPreview" : "pausePreview"));
}

function stopLobbyCinematic() {
  if (!lobbyCinematic) return;
  lobbyCinematic.abort();
  lobbyCinematic = undefined;
  stage?.cancelAnimations();
  stage?.indicate(null);
  stage?.setShot();
  get("viewport").removeAttribute("data-cinematic-fade");
  if (preferences.lobbySound) audio.stopEffects();
}

function updateLobbyCinematic() {
  if (!stage || host.dataset.screen !== "start" || reducedMotion.matches || previewPaused ||
      document.hidden || panels.top) {
    stopLobbyCinematic();
    return;
  }
  if (!lobbyCinematic) void startLobbyCinematic(stage);
}

async function startLobbyCinematic(scene: Stage) {
  const run = new AbortController();
  lobbyCinematic = run;
  const viewport = get("viewport");
  try {
    run.signal.throwIfAborted();
    await loopLobbyCinematic(scene, run.signal,
      (faded) => viewport.toggleAttribute("data-cinematic-fade", faded),
      preferences.lobbySound ? audio : undefined);
  } catch (error) {
    if (run.signal.aborted) return;
    console.error(error);
    stopLobbyCinematic();
    renderLobbyBoard(scene);
  }
}

async function prepare() {
  const current = match;
  if (!current) return false;
  loading = true;
  const progress = get<HTMLProgressElement>("loading-progress");
  progress.value = 0;
  get("loading").hidden = false;
  showScreen("play");
  try {
    const scene = await ensureStage();
    if (match !== current) return false;
    progress.value = 2;
    lastMove = undefined;
    scene?.cancelAnimations();
    scene?.setPresentation(false);
    scene?.setSetting(visualTheme());
    scene?.sync(current.chess.board());
    drawBoardFocus();
    frameMatch();
    audio.stopEffects();
    void audio.enable(visualTheme()).catch(() => {});
    draw();
    progress.value = 3;
    if (flatBoard) toast("webgl");
    return true;
  } catch {
    closePanels();
    showScreen("mode", button("local-mode"));
    get("mode-error").textContent = t("invalid");
    return false;
  } finally {
    loading = false;
    get("loading").hidden = true;
  }
}
async function startLocal(next: LocalMode) {
  if (loading) return;
  const challenge = next === "challenge";
  generation++;
  resetBot();
  resetSimultaneousState();
  hideStartSplash();
  button("reopen-result").hidden = true;
  currentMatchId = challenge ? "" : `${next}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  currentMatchElo = undefined;
  mode = next;
  watching = false;
  localReady = false;
  turnClock.clear();
  undoHistory.length = 0;
  forcedResult = undefined;
  room = undefined;
  difficulty = get<HTMLSelectElement>("difficulty").value as Difficulty;
  const color = select("bot-color").value;
  ownColor = next !== "bot" ? "w" : color === "random"
    ? (Math.random() < 0.5 ? "w" : "b")
    : color === "b" ? "b" : "w";
  if (next === "bot") bot.warm();
  const previousEffect = match?.effect;
  setting = challenge ? "library" : Math.random() < 0.5 ? "park" : "library";
  match = challenge ? Match.restore(shiftChallenge.start) : new Match(
    "periodic",
    pickMatchEffect({
      choice: selectedEffectChoice,
      difficulty: next === "bot" ? difficulty : undefined,
      previousEffect,
    }),
  );
  selected = undefined;
  message = undefined;
  busy = false;
  closePanels();
  if (!(await prepare())) return;
  if (challenge) {
    localReady = true;
    draw();
    audio.shiftWarning();
  } else showBriefing();
}

function startLocalClock() {
  const current = match;
  if (!current || mode === "online" || mode === "challenge" || !localReady || ended()) return;
  const plies = current.plies;
  const clockSide = current.isSimultaneousTurn() ? activePlaySide() : current.chess.turn();
  turnClock.show(clockSide, turnTimeMs, turnTimeMs, true, () => {
    if (match !== current || current.plies !== plies || ended()) return;
    dialog("promotion").close();
    busy = false;
    resetBot();
    toast("automaticMove");
    if (current.isSimultaneousTurn()) {
      const white = localPendingWhite ?? automaticMoveFor(current, "w");
      const black =
        (mode === "bot" && ownColor === "w" ? botSimultaneousReply : undefined) ??
        automaticMoveFor(current, "b");
      if (!white || !black) return;
      void executeSimultaneous(
        { from: white.from, to: white.to, promotion: white.promotion },
        { from: black.from, to: black.to, promotion: black.promotion },
      );
      return;
    }
    const move = automaticMove(current);
    if (!move) return;
    void makeMove(move.from, move.to, move.promotion);
  });
}
async function animateShiftAndMorph(
  settlement: Settlement,
  beforeShift: ReturnType<Match["chess"]["board"]>,
  finalBoard?: ReturnType<Match["chess"]["board"]>,
) {
  const scene = stage;
  const activeGeneration = generation;
  const shift = settlement.applied ? settlement.due : null;
  if (shift) {
    if (match) drawShift(match, t, message, shift, false, beforeShift);
    showFxCallout("fxShiftGo", "sage");
    const speed = preferences.speed === "fast" ? 0.58 : 1;
    audio.shiftExecute(speed, shift.effect);
    if (scene) await scene.shift(shift, pair => audio.shiftLand(pair));
    else shift.pairs.forEach((_, pair) => audio.shiftLand(pair, speed * (0.34 + pair * 0.17)));
    if (generation !== activeGeneration) return;
    if (finalBoard && stage === scene) scene?.sync(finalBoard);
    if (settlement.morphedSquares?.length) {
      audio.morph();
      toast("shiftMorphed");
      showFxCallout("fxMorph", "accent");
      if (stage === scene) await scene?.morphAt(settlement.morphedSquares);
      if (generation !== activeGeneration) return;
    }
    message = "shiftApplied";
  } else if (settlement.due) {
    message = "shiftSkipped";
  }
  if (settlement.announced) {
    audio.shiftWarning();
    showFxCallout("fxShiftLock", "accent");
  }
}
async function animateMove(
  move: Move,
  settlement: Settlement,
  beforeShift: ReturnType<Match["chess"]["board"]>,
  finalBoard?: ReturnType<Match["chess"]["board"]>,
) {
  const scene = stage;
  const activeGeneration = generation;
  const impact = () => {
    audio.move(Boolean(move.captured), move.piece);
    if (move.captured) showFxCallout("fxCapture", "accent");
  };
  if (scene) await scene.move(move, impact);
  else impact();
  if (generation !== activeGeneration) return;
  if (stage === scene) scene?.sync(beforeShift);
  lastMove = move;
  if (move.promotion) {
    audio.promote();
    if (scene && stage === scene) await scene.promote(move.to);
    if (generation !== activeGeneration) return;
  }
  await animateShiftAndMorph(settlement, beforeShift, finalBoard);
}
async function animateSimultaneous(
  whiteMove: Move,
  blackMove: Move,
  clash: boolean,
  clashSquare: Square | undefined,
  clashMidpoint: [Square, Square] | undefined,
  neutralizedCheck: boolean,
  settlement: Settlement,
  beforeShift: ReturnType<Match["chess"]["board"]>,
  finalBoard: ReturnType<Match["chess"]["board"]>,
) {
  const scene = stage;
  const activeGeneration = generation;
  const onImpact = () => {
    if (clash) {
      audio.clash();
      showFxCallout("fxClash", "crimson");
    } else {
      const captured = Boolean(whiteMove.captured || blackMove.captured);
      audio.move(captured, whiteMove.piece);
      if (captured) showFxCallout("fxCapture", "accent");
    }
  };
  if (scene) {
    await scene.moveSimultaneous(
      whiteMove,
      blackMove,
      clash,
      clashSquare,
      clashMidpoint,
      onImpact,
    );
  } else onImpact();
  if (generation !== activeGeneration) return;
  if (stage === scene) scene?.sync(beforeShift);
  lastMove = blackMove;
  if (clash) toast("clashOccurred");
  if (neutralizedCheck) toast("checkNeutralized");
  await animateShiftAndMorph(settlement, beforeShift, finalBoard);
}
function requestBotSimultaneous(current: Match) {
  if (mode !== "bot" || !current.isSimultaneousTurn()) return;
  const botColor: Color = ownColor === "w" ? "b" : "w";
  botSimultaneousReply = undefined;
  bot.request(
    current,
    difficulty,
    (move) => {
      if (match !== current || !current.isSimultaneousTurn()) return;
      botSimultaneousReply = move;
      draw();
    },
    botColor,
  );
}
async function executeSimultaneous(white: MoveInput, black: MoveInput) {
  if (!match || busy || ended()) return;
  turnClock.clear();
  const current = match;
  busy = true;
  selected = undefined;
  message = undefined;
  resetSimultaneousState();
  draw();
  try {
    const previous = { state: current.snapshot(), lastMove };
    const outcome = current.playSimultaneous(white, black);
    undoHistory.push(previous);
    const finalBoard = current.chess.board();
    if (mode === "bot" && current.chess.turn() !== ownColor && !current.isEnded()) {
      requestBotMove(current);
    }
    await animateSimultaneous(
      outcome.whiteMove,
      outcome.blackMove,
      outcome.clash,
      outcome.clashSquare,
      outcome.clashMidpoint,
      outcome.neutralizedCheck,
      outcome,
      outcome.beforeShift,
      finalBoard,
    );
    if (match !== current) return;
    stage?.sync(finalBoard);
    if (mode === "challenge" && (!outcome.clash || !outcome.applied ||
      !outcome.morphedSquares.includes(shiftChallenge.capture.from))) {
      forcedResult = { winner: "b", reason: "missed-clash" };
    }
    if (mode === "local" && preferences.localFlip && !ended()) {
      host.dataset.facing = cameraSide();
      if (!flatBoard && stage) {
        await stage.rotateTo(cameraSide());
      } else {
        frameMatch();
      }
    }
  } finally {
    if (match === current) {
      busy = false;
      draw();
    }
  }
  if (match !== current) return;
  if (ended()) {
    playOutcome();
    showResult();
  } else {
    if (current.chess.isCheck()) {
      audio.check();
      showFxCallout("fxCheck", "crimson");
    }
    startLocalClock();
    playBotReply();
  }
}
async function makeMove(from: Square, to: Square, promotion?: string) {
  if (!match || busy || ended()) return;
  turnClock.clear();
  const current = match;
  busy = true;
  selected = undefined;
  message = undefined;
  draw();
  try {
    const previous = { state: current.snapshot(), lastMove };
    const move = current.play(from, to, promotion),
      beforeShift = current.chess.board();
    undoHistory.push(previous);
    const settlement = current.settle();
    const finalBoard = current.chess.board();
    if (mode === "bot" && !current.isEnded()) {
      if (current.isSimultaneousTurn()) requestBotSimultaneous(current);
      else if (current.chess.turn() !== ownColor) requestBotMove(current);
    }
    await animateMove(move, settlement, beforeShift, finalBoard);
    if (match !== current) return;
    stage?.sync(finalBoard);
    if (mode === "challenge") {
      const goal = shiftChallenge.capture;
      const cleared = move.from === goal.from && move.to === goal.to && move.captured === "q";
      forcedResult = { winner: cleared ? "w" : "b", reason: cleared ? "cleared" : "missed-capture" };
    }
    if (mode === "local" && preferences.localFlip && !ended()) {
      host.dataset.facing = cameraSide();
      if (!flatBoard && stage) {
        await stage.rotateTo(cameraSide());
      } else {
        frameMatch();
      }
    }
  } finally {
    if (match === current) {
      busy = false;
      draw();
    }
  }
  if (match !== current) return;
  if (ended()) {
    playOutcome();
    showResult();
  } else {
    if (current.chess.isCheck()) {
      audio.check();
      showFxCallout("fxCheck", "crimson");
    }
    startLocalClock();
    if (!current.isSimultaneousTurn()) playBotReply();
  }
}
function undoIndex() {
  if (mode === "local") return undoHistory.length - 1;
  for (let i = undoHistory.length - 1; i >= 0; i--) {
    if (undoHistory[i].state.fen.split(" ")[1] === ownColor) return i;
  }
  return -1;
}
function canUndo() {
  return Boolean(match && !busy && (mode === "local" || mode === "bot") && undoIndex() >= 0);
}
function undoMove() {
  if (!canUndo()) return;
  const index = undoIndex();
  const previous = undoHistory[index];
  generation++;
  resetBot();
  resetSimultaneousState();
  undoHistory.length = index;
  closePanels();
  forcedResult = undefined;
  message = undefined;
  selected = undefined;
  lastMove = previous.lastMove;
  match = Match.restore(previous.state);
  audio.stopEffects();
  stage?.cancelAnimations();
  stage?.sync(match.chess.board());
  frameMatch();
  draw();
  if (mode === "bot" && match.isSimultaneousTurn()) requestBotSimultaneous(match);
  startLocalClock();
}
async function choose(square: Square, keepSelected = false) {
  if (!mayPlay() || !match) return;
  const chess = match.chess;
  const side = activePlaySide();
  if (chess.get(square)?.color === side) {
    if (keepSelected && selected === square) return;
    selected = selected === square ? undefined : square;
    audio.select();
    draw();
    return;
  }
  if (!selected) return;
  const from = selected,
    candidates =
      legalCache?.match === match &&
      legalCache.plies === match.plies &&
      legalCache.side === side
        ? legalCache.moves.filter((m) => m.from === from && m.to === square)
        : match.legalMovesFor(side).filter((m) => m.from === from && m.to === square);
  if (!candidates.length) return;
  dialog("moves-dialog").close();
  let promotion: string | undefined;
  if (candidates[0].promotion && preferences.autoQueen) promotion = "q";
  else if (candidates[0].promotion) {
    const current = match;
    const plies = current.plies;
    const revision = room?.revision;
    busy = true;
    const p = dialog("promotion");
    p.returnValue = "";
    openPanel("promotion");
    promotion = await new Promise<string>((resolve) =>
      p.addEventListener("close", () => resolve(p.returnValue), { once: true }),
    );
    if (match !== current || current.plies !== plies || room?.revision !== revision) return;
    busy = false;
    if (!promotion) {
      draw();
      return;
    }
  }
  if (match.isSimultaneousTurn()) {
    const moveChoice: MoveInput = { from, to: square, promotion };
    if (mode === "challenge") {
      audio.lockMove();
      await executeSimultaneous(moveChoice, shiftChallenge.reply);
      return;
    }
    if (mode === "online") {
      if (
        network?.send({
          type: "move",
          from,
          to: square,
          promotion,
          revision: room!.revision,
        })
      ) {
        onlineSimultaneousLocked = true;
        selected = undefined;
        audio.lockMove();
        draw();
      } else toast("pausedOnline");
      return;
    }
    if (mode === "local") {
      if (!localPendingWhite) {
        localPendingWhite = moveChoice;
        localHandoffWaiting = true;
        selected = undefined;
        audio.lockMove();
        draw();
        return;
      }
      await executeSimultaneous(localPendingWhite, moveChoice);
      return;
    }
    // Bot simultaneous turn
    const botColor: Color = ownColor === "w" ? "b" : "w";
    const botMove = botSimultaneousReply ?? automaticMoveFor(match, botColor);
    if (!botMove) return;
    const botChoice: MoveInput = {
      from: botMove.from,
      to: botMove.to,
      promotion: botMove.promotion,
    };
    await executeSimultaneous(
      ownColor === "w" ? moveChoice : botChoice,
      ownColor === "w" ? botChoice : moveChoice,
    );
    return;
  }
  if (mode === "online") {
    if (
      network?.send({
        type: "move",
        from,
        to: square,
        promotion,
        revision: room!.revision,
      })
    ) {
      busy = true;
      selected = undefined;
      draw();
    } else toast("pausedOnline");
  } else await makeMove(from, square, promotion);
}
function resetBot() {
  bot.reset();
  botReply = undefined;
  botSimultaneousReply = undefined;
}
function requestBotMove(current: Match) {
  bot.request(current, difficulty, (move) => {
    if (match !== current) return;
    botReply = move;
    playBotReply();
  });
}
function playBotReply() {
  if (busy || !localReady || mode !== "bot" || match?.isSimultaneousTurn() || match?.chess.turn() === ownColor || !botReply) return;
  const move = botReply;
  botReply = undefined;
  void makeMove(move.from, move.to, move.promotion);
}
function leaveGame() {
  generation++;
  resetBot();
  resetSimultaneousState();
  hideStartSplash();
  network?.close();
  network = undefined;
  room = undefined;
  watching = false;
  clockView.show();
  turnClock.clear();
  localReady = false;
  undoHistory.length = 0;
  match = undefined;
  forcedResult = undefined;
  selected = undefined;
  busy = false;
  acceptSent = false;
  closePanels();
  stage?.cancelAnimations();
  stage?.indicate(null);
  stage?.setInteraction(false);
  audio.stopAmbience();
  audio.stopEffects();
  triedMatchFullscreen = false;
  showScreen("start", button("start"));
}
function drawLobby() {
  const connectionState = get("connection-state");
  connectionState.textContent = t(status);
  connectionState.dataset.status = status;
  get("server-config").dataset.status = status === "offline" || network ? status : "";
  get("server-status").textContent = status === "offline" || network ? t(status) : "";
  if (!room) return;
  get("invite-code").textContent = room.code;
  get("players").replaceChildren(
    ...room.players.map((p) => {
      const li = document.createElement("li");
      li.textContent =
        (p.color === "w" ? "♙ " : "♟ ") +
        p.name +
        " · " +
        t(!p.connected ? "reconnecting" : p.ready ? "ready" : "connected");
      return li;
    }),
  );
  get("lobby-hint").textContent = t(
    watching ? "waitingWatch" : room.quick
      ? "searching"
      : room.players.length < 2
        ? "waitingPlayer"
        : "readyHint",
  );
  button("ready").hidden = room.quick || watching;
  button("ready").textContent = t(
    room.players.find((p) => p.color === ownColor)?.ready
      ? "notReady"
      : "ready",
  );
}
async function receiveRoom(packet: RoomPacket, receivedAt: number) {
  if (!network) return;
  const next = packet.room;
  const connection = network;
  const old = room;
  room = next;
  const turn = next.state?.fen.split(" ")[1] as Color | undefined;
  clockView.show(next.clock, turn, receivedAt);
  const clock = next.clock;
  if (next.phase === "playing" && clock?.turnMs && turn) {
    const running = clock.turnDeadline != null;
    const remaining = running
      ? clock.turnDeadline! - clock.serverNow - (performance.now() - receivedAt)
      : clock.turnRemaining;
    turnClock.show(turn, clock.turnMs, Math.max(0, remaining), running);
  } else turnClock.clear();
  ownColor = next.players.find((p) => p.id === playerId)?.color ?? ownColor;
  drawLobby();
  if (next.phase === "waiting") {
    showScreen("lobby");
    return;
  }
  if (!next.state) return;
  currentMatchId = next.matchId
    ? `online:${next.matchId}`
    : `online:${next.code}:${next.state.mode}:${next.state.effect}:${next.players.map((p) => `${p.id}:${p.color}`).join("|")}`;
  if (next.phase === "briefing") {
    if (old?.phase !== "briefing" || !match) {
      generation++;
      acceptSent = false;
      forcedResult = undefined;
      busy = false;
      selected = undefined;
      message = undefined;
      currentMatchElo = undefined;
      button("reopen-result").hidden = true;
      closePanels();
      match = Match.restore(next.state);
      setting = next.setting;
      if (!(await prepare()) || network !== connection) return;
      if (!watching) showBriefing();
    }
    updateBriefingStatus();
    return;
  }
  hideBriefing();
  const enteringPlay = old?.phase === "briefing" && next.phase === "playing";
  if (packet.automatic) {
    dialog("promotion").close();
    toast("automaticMove");
  }
  if (!match) {
    generation++;
    match = Match.restore(next.state);
    setting = next.setting;
    if (!(await prepare()) || network !== connection) return;
  }
  if (match.plies !== next.state.plies) {
    lastMove = undefined;
    message = undefined;
    onlineSimultaneousLocked = false;
  }
  const finalMatch = Match.restore(next.state);
  if (
    packet.simultaneous &&
    packet.settlement &&
    match.plies + 2 === next.state.plies &&
    !document.hidden
  ) {
    const current = match;
    busy = true;
    selected = undefined;
    draw();
    const sim: SimultaneousPacket = packet.simultaneous;
    const baseFen = match.chess.fen();
    const whiteMove = new Chess(fenForColor(baseFen, "w")).move(sim.white);
    const blackMove = new Chess(fenForColor(baseFen, "b")).move(sim.black);
    const simPreview = Match.restore(match.snapshot());
    const outcome = simPreview.playSimultaneous(sim.white, sim.black);
    await animateSimultaneous(
      whiteMove,
      blackMove,
      sim.clash,
      sim.clashSquare,
      sim.clashMidpoint,
      Boolean(sim.neutralizedCheck),
      packet.settlement,
      outcome.beforeShift,
      finalMatch.chess.board(),
    );
    if (match !== current || network !== connection) return;
  } else if (
    packet.move &&
    packet.settlement &&
    match.plies + 1 === next.state.plies &&
    !document.hidden
  ) {
    const current = match;
    busy = true;
    selected = undefined;
    draw();
    const move = match.chess.move(packet.move);
    await animateMove(move, packet.settlement, match.chess.board(), finalMatch.chess.board());
    if (match !== current || network !== connection) return;
  }
  match = finalMatch;
  forcedResult = next.result;
  busy = false;
  stage?.sync(match.chess.board());
  frameMatch();
  draw();
  if (enteringPlay) {
    audio.matchStart();
    showStartSplash();
  }
  if (!watching && !next.players.every((p) => p.connected) && next.phase === "playing") toast("opponentDisconnected");
  if (next.phase === "ended") {
    playOutcome();
    showResult();
  } else if ((packet.move || packet.simultaneous) && match.chess.isCheck()) {
    audio.check();
    showFxCallout("fxCheck", "crimson");
  }
}
let playerId: string | undefined;
function bindNetwork(connection: Connection) {
  network = connection;
  connection.onstatus = (next) => {
    if (network !== connection) return;
    status = next;
    if (next === "reconnecting" || next === "offline") {
      clockView.pause();
      turnClock.clear();
    }
    if (next === "reconnecting") acceptSent = false;
    updateBriefingStatus();
    drawLobby();
    draw();
    if (next === "offline") {
      get("online-error").textContent = t("offline");
      if (!match) showScreen("online");
    }
    if (next === "reconnecting" && match) toast("pausedOnline");
  };
  connection.onmessage = (packet) => {
    if (network !== connection) return;
    if (packet.type === "session") {
      ownColor = packet.color;
      playerId = packet.playerId;
    }
    if (packet.type === "error") {
      busy = false;
      onlineSimultaneousLocked = false;
      draw();
      const key = (packet.key in copy.vi ? packet.key : "invalid") as CopyKey;
      get("online-error").textContent = t(key);
      get("connection-state").textContent = t(key);
      if (match) toast(key);
      if (packet.key === "expired" || !room) {
        leaveGame();
        showScreen("online");
      }
    }
    if (packet.type === "room") {
      const receivedAt = performance.now();
      roomQueue = roomQueue
        .then(() =>
          network === connection ? receiveRoom(packet, receivedAt) : undefined,
        )
        .catch(() => {
          if (network !== connection) return;
          busy = false;
          draw();
          toast("invalid");
        });
    }
  };
}
function connectOnline(type: "quick" | "create" | "join" | "watch") {
  const name = get<HTMLInputElement>("player-name").value.trim();
  get("online-error").textContent = "";
  if (type !== "watch" && !name) {
    get("online-error").textContent = t("nameRequired");
    return;
  }
  try {
    network?.close();
    room = undefined;
    playerId = undefined;
    watching = type === "watch";
    mode = "online";
    match = undefined;
    const connection = new Connection(serverUrl(input("server-url").value));
    bindNetwork(connection);
    showScreen("lobby", button("cancel-online"));
    get("invite-code").textContent = "…";
    get("players").replaceChildren();
    button("ready").hidden = true;
    get("lobby-hint").textContent = "";
    const code = input("room-code").value.trim().toUpperCase();
    if (type === "watch") connection.watch(code);
    else connection.connect({ type, name, code });
  } catch {
    get("online-error").textContent = t("offline");
    showScreen("online");
  }
}

button("start").onclick = () => showScreen("mode", button("local-mode"));
button("try-shift").onclick = () => void startLocal("challenge");
button("start-lore").onclick = () => openPrologue();
button("open-codex").onclick = () => openCodex("overview");
button("help-open-codex").onclick = () => openCodex("overview");
button("codex-back").onclick = closeCodex;
button("codex-open-story").onclick = () => openPrologue();
button("codex-play-now").onclick = () => showScreen("mode", button("local-mode"));
const codexTabs = [...host.querySelectorAll<HTMLButtonElement>("[data-codex-tab]")];
bindRovingTablist(codexTabs, (tab) => {
  const next = tab.dataset.codexTab as CodexPageId;
  pauseCodexVideo();
  codexPage = next;
  renderCodex();
});
get("codex-body").addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const seekBtn = target.closest<HTMLElement>("[data-trailer-seek]");
  if (seekBtn) {
    const video = document.getElementById("codex-trailer-video") as HTMLVideoElement | null;
    if (video) {
      video.currentTime = Number(seekBtn.dataset.trailerSeek) || 0;
      void video.play().catch(() => {});
    }
    return;
  }
  const launchBtn = target.closest<HTMLElement>("[data-codex-launch]");
  if (launchBtn) {
    const effect = launchBtn.dataset.codexLaunch as "swap" | "slide" | "double";
    launchGameWithEffect(effect);
    return;
  }
  const readBtn = target.closest<HTMLElement>("[data-codex-chapter-read]");
  if (readBtn) {
    openPrologue(Number(readBtn.dataset.codexChapterRead) || 0);
    return;
  }
  if (target.closest("[data-codex-goto-mode]")) {
    showScreen("mode", button("local-mode"));
  }
});
button("showcase-details").onclick = () => openCodex(showcaseMode);
button("preview-motion").onclick = () => {
  previewPaused = !previewPaused;
  drawPreviewControl();
  updateLobbyCinematic();
  if (previewPaused && stage) renderLobbyBoard(stage);
};
button("prologue-skip").onclick = () => dialog("prologue-overlay").close();
button("prologue-prev").onclick = retreatPrologue;
button("prologue-watch-video").onclick = () => openCodex("overview");
button("prologue-launch").onclick = () => {
  const effect = (button("prologue-launch").dataset.launchEffect || "swap") as "swap" | "slide" | "double";
  launchGameWithEffect(effect);
};
button("prologue-action").onclick = advancePrologue;
button("mode-back").onclick = () => showScreen("start", button("start"));
button("local-mode").onclick = () => void startLocal("local");
button("online-mode").onclick = () => showScreen("online");
button("online-mode").hidden = !onlineAvailable;
button("start-bot").onclick = () => void startLocal("bot");
dialog("briefing").addEventListener("cancel", (event) => event.preventDefault());
button("briefing-leave").onclick = leaveGame;
button("accept-shift").onclick = async () => {
  const current = match;
  const fullscreenRequest = preferMatchFullscreen();
  if (fullscreenRequest) {
    updateBriefingStatus();
    await fullscreenRequest;
    if (match !== current || !dialog("briefing").open) return;
  }
  if (mode === "online") {
    acceptSent = network?.send({ type: "accept" }) ?? false;
    updateBriefingStatus();
    if (!acceptSent) toast("pausedOnline");
    return;
  }
  localReady = true;
  hideBriefing();
  audio.matchStart();
  showStartSplash();
  if (mode === "bot" && ownColor === "b" && match) requestBotMove(match);
  if (!busy) startLocalClock();
  draw();
};
button("simultaneous-handoff").onclick = async () => {
  if (!match || mode !== "local" || !localHandoffWaiting || busy) return;
  localHandoffWaiting = false;
  if (preferences.localFlip && !flatBoard && stage) {
    busy = true;
    draw();
    host.dataset.facing = cameraSide();
    await stage.rotateTo(cameraSide());
    busy = false;
  } else {
    frameMatch();
  }
  draw();
  startLocalClock();
};
button("result-inspect").onclick = () => {
  dialog("result-dialog").close();
  if (ended()) {
    const reopen = button("reopen-result");
    reopen.hidden = false;
    requestAnimationFrame(() => { if (!panels.top && !reopen.hidden) reopen.focus(); });
  }
};
button("reopen-result").onclick = () => {
  if (ended()) showResult();
};
select("difficulty").addEventListener("change", drawProfile);
input("player-name").value = profile.name;
input("player-name").addEventListener("change", () => {
  const next = input("player-name").value.trim().slice(0, 24);
  if (!next) return;
  profile.name = next;
  saveProfile(profile);
  drawProfile();
});
let selectedEffectChoice: EffectChoice = "auto";
const ruleChips = [...host.querySelectorAll<HTMLButtonElement>("[data-effect-choice]")];
bindRovingTablist(ruleChips, (chip) => selectRuleEffect(chip.dataset.effectChoice as EffectChoice));
const showcaseTabs = [...host.querySelectorAll<HTMLButtonElement>("[data-showcase-tab]")];
bindRovingTablist(showcaseTabs, (tab) => setShowcaseMode(tab.dataset.showcaseTab as typeof showcaseMode));
for (const panel of host.querySelectorAll<HTMLDialogElement>("dialog")) {
  const blocking = ["briefing", "result-dialog", "promotion"].includes(panel.id);
  panels.add(panel, !blocking);
}
button("shift-info").onclick = () => {
  hideBriefing();
  drawBriefing();
  openPanel("shift-rules-dialog");
};
button("quick").onclick = () => connectOnline("quick");
button("create-room").onclick = () => connectOnline("create");
get("join-form").onsubmit = (event) => {
  event.preventDefault();
  connectOnline((event as SubmitEvent).submitter?.getAttribute("value") === "watch" ? "watch" : "join");
};
button("ready").onclick = () => network?.send({ type: "ready" });
button("cancel-online").onclick = () => {
  leaveGame();
  showScreen("online", button("quick"));
};
button("copy-code").onclick = async () => {
  try {
    await navigator.clipboard.writeText(room?.code ?? "");
    button("copy-code").textContent = t("copied");
  } catch {
    const range = document.createRange();
    range.selectNodeContents(get("invite-code"));
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
  }
};
button("result-leave").onclick = leaveGame;
button("challenge-full-match").onclick = () => {
  leaveGame();
  showScreen("mode", button("local-mode"));
};
button("undo").onclick = undoMove;
button("result-undo").onclick = undoMove;
button("leave").onclick = leaveGame;
button("rematch").onclick = () => {
  if (watching) return;
  if (mode === "online") {
    network?.send({ type: "rematch" });
    button("rematch").disabled = true;
    button("rematch").textContent = t("waitingRematch");
  } else void startLocal(mode);
};
function resign() {
  if (!match || watching || busy || ended()) return;
  closePanels();
  if (mode === "online") {
    if (!network?.send({ type: "resign" })) toast("pausedOnline");
  }
  else {
    generation++;
    resetBot();
    turnClock.clear();
    forcedResult = {
      winner: (mode === "local" ? match.chess.turn() : ownColor) === "w" ? "b" : "w",
      reason: "resigned",
    };
    draw();
    playOutcome();
    showResult();
  }
}
button("resign").onclick = resign;
button("new-game").onclick = () => {
  get("restart-hint").textContent = t(mode === "online" ? "restartOnlineHint" : "restartHint");
  openPanel("restart-dialog");
};
button("confirm-restart").onclick = () => {
  if (mode === "online") resign();
  else void startLocal(mode);
};
function toggleSound() {
  audio.toggle();
  preferences.muted = audio.muted;
  savePreferences(preferences);
  drawSound();
}
button("sound").onclick = toggleSound;
picker.onchange = () => {
  if (!mayPlay()) return;
  selected = (picker.value || undefined) as Square | undefined;
  draw();
};
targetPicker.onchange = () =>
  (button("confirm-move").disabled = !mayPlay() || !targetPicker.value);
get("compact-move").onsubmit = (event) => {
  event.preventDefault();
  if (!button("confirm-move").disabled)
    void choose(targetPicker.value as Square);
};
for (const b of host.querySelectorAll<HTMLElement>("[data-open]"))
  b.onclick = () => openPanel(b.dataset.open!, b);
for (const b of host.querySelectorAll<HTMLElement>("[data-close]"))
  b.onclick = () => b.closest("dialog")!.close();
for (const b of host.querySelectorAll<HTMLElement>("[data-back]"))
  b.onclick = () => showScreen(b.dataset.back as Screen, button("online-mode"));
for (const panel of host.querySelectorAll("dialog"))
  panel.addEventListener("close", () => {
    playBotReply();
    updateLobbyCinematic();
  });
document.addEventListener("visibilitychange", updateLobbyCinematic);
reducedMotion.addEventListener("change", () => {
  updateLobbyCinematic();
  drawPreviewControl();
  if (reducedMotion.matches && host.dataset.screen === "start") void showPreview();
});
dialog("result-dialog").addEventListener("cancel", (event) =>
  { if (!watching) event.preventDefault(); },
);
const fullscreen = button("fullscreen");
const playFullscreen = button("play-fullscreen");
fullscreen.hidden = playFullscreen.hidden = !document.fullscreenEnabled;
const settingsNotice = get("settings-notice");
dialog("preferences-dialog").addEventListener("close", () => {
  settingsNotice.textContent = "";
});
function preferMatchFullscreen() {
  if (triedMatchFullscreen || !document.fullscreenEnabled || navigator.userActivation?.isActive === false) return;
  triedMatchFullscreen = true;
  if (document.fullscreenElement) return;
  // Keep the briefing open while the native transition can still change the board size.
  matchFullscreenPending = true;
  return document.documentElement.requestFullscreen().catch(() => {}).finally(() => {
    matchFullscreenPending = false;
    drawFullscreen();
    updateBriefingStatus();
  });
}
async function toggleFullscreen() {
  settingsNotice.textContent = "";
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    if (dialog("preferences-dialog").open) {
      settingsNotice.textContent = t("fullscreenUnavailable");
    } else {
      toast("fullscreenUnavailable");
    }
  }
}
fullscreen.onclick = playFullscreen.onclick = toggleFullscreen;
button("board-focus").onclick = () => {
  boardFocusOverride = screens.play.dataset.boardFocus !== "true";
  drawBoardFocus();
};
document.addEventListener("fullscreenchange", drawFullscreen);
mobileTouch.addEventListener("change", () => {
  drawBoardFocus();
  if (match && host.dataset.screen === "play") frameMatch();
});
function backFromScreen() {
  switch (host.dataset.screen) {
    case "codex": closeCodex(); break;
    case "mode": showScreen("start", button("start")); break;
    case "online": showScreen("mode", button("online-mode")); break;
    case "lobby": button("cancel-online").click(); break;
    case "play": openPanel("menu-dialog"); break;
    default: return false;
  }
  return true;
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  const panel = panels.top;
  if (key === "escape") {
    if (!panel && backFromScreen()) event.preventDefault();
    return;
  }
  if (event.target instanceof HTMLElement && event.target.matches("input,select,textarea")) return;
  if (panel?.id === "preferences-dialog" && key === "m") {
    event.preventDefault();
    toggleSound();
    return;
  }
  if (panel && (panel.id !== "preferences-dialog" || key !== "f")) return;
  if (key === "f") {
    event.preventDefault();
    fullscreen.click();
  }
  if (key === "?") {
    event.preventDefault();
    openPanel("help-dialog");
  }
  if (host.dataset.screen !== "play") return;
  const actions: Record<string, () => void> = {
    m: () => button("sound").click(),
    g: () => openPanel("moves-dialog"),
    h: () => openPanel("history-dialog"),
  };
  if (actions[key]) {
    event.preventDefault();
    actions[key]();
  }
});
bindGamepad(
  () => panels.top ?? screens[host.dataset.screen as Screen],
  () => {
    const panel = panels.top;
    if (panel) {
      if (panel.dispatchEvent(new Event("cancel", { cancelable: true }))) panel.close();
    } else backFromScreen();
  },
);
host.addEventListener("click", (event) => {
  const control = event.target instanceof Element
    ? event.target.closest<HTMLElement>('button:not(:disabled):not([aria-disabled="true"]), input[type="checkbox"]:not(:disabled)')
    : null;
  if (!control) return;
  const boardControl = control.closest(".board-grid");
  // Keyboard and gamepad clicks can activate without a visible pressed state.
  if (control instanceof HTMLButtonElement && event.detail === 0 && !reducedMotion.matches && !boardControl) {
    control.animate(
      [{ scale: 0.96 }, { scale: 1.015, offset: 0.63 }, { scale: 1 }],
      { duration: 180, easing: "ease-out" },
    );
  }
  void audio.unlock().then(() => {
    if (boardControl) return;
    const kind = control.matches('input, [role="tab"]') ? "switch"
      : control.classList.contains("primary") ? "confirm" : "button";
    audio.uiClick(kind);
  }).catch(() => {});
}, { capture: true });
host.addEventListener("pointerover", (event) => {
  if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
  const control = event.target.closest('button:not(:disabled):not([aria-disabled="true"])');
  if (!control || control.closest(".board-grid") ||
      (event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) return;
  audio.uiHover();
});
bindPreferenceControls(preferences, audio, {
  viewChanged: () => { if (match) frameMatch(); },
  stageChanged: () => { applyStagePreferences(); draw(true); },
  themeChanged: () => {
    stage?.setSetting(visualTheme());
    if (match && host.dataset.screen === "play" && !busy) frameMatch();
    if (match) void audio.enable(visualTheme()).catch(() => {});
    drawBriefing();
    draw(true);
  },
  translate,
});
const uiRoot = document.documentElement;
uiRoot.classList.add("pointer-input");
document.addEventListener("pointerdown", () => uiRoot.classList.add("pointer-input"), true);
document.addEventListener("keydown", () => uiRoot.classList.remove("pointer-input"), true);
showScreen("start", button("start"));
translate();
dismissInitialLoader();
try {
  const saved = JSON.parse(
    sessionStorage.getItem("shiftchess-session") || "null",
  );
  if (onlineAvailable && saved?.token && saved?.url) {
    mode = "online";
    showScreen("lobby");
    const connection = new Connection(saved.url);
    bindNetwork(connection);
    connection.resume(saved.token);
  }
} catch {}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const workerUrl = new URL("./sw.js", document.baseURI);
  void navigator.serviceWorker.register(workerUrl).catch((error) =>
    console.warn("Offline setup failed", error),
  );
}
