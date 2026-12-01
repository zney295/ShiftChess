import { icons, pieceIcon } from "./icons";
import { renderShiftCodexShell } from "./shift-pages";
import { renderShowcaseBoards } from "./showcase";
import boardPreview from "./assets/board-preview.jpg";

const brand = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
const turnRing = '<span class="turn-track" aria-hidden="true"></span>';
const shiftRules = `
  <li class="briefing-rule-item"><span class="rule-icon">${icons.shiftGrid}</span><span data-copy="shiftNotice"></span></li>
  <li class="briefing-rule-item"><span class="rule-icon">${icons.shield}</span><span data-copy="shiftSafety"></span></li>
`;
const playerCard = (name: "white" | "black", side: "w" | "b") => `
  <section id="${name}-player" class="player-card ${name}-player" data-side="${side}">
    <span class="player-avatar" aria-hidden="true">${pieceIcon("k", side, "hero-portrait")}</span>
    <strong class="player-name" data-copy="${name}Side"></strong>
    <span id="${name}-self" class="player-self" data-copy="you" hidden></span>
    <div class="captured-pieces" id="captured-${name}" data-label="captured${side === "w" ? "White" : "Black"}"></div>
    <span id="advantage-${name}" class="material-score"></span>
    <span id="${name}-clock" class="chess-clock" role="timer" data-label="${name}Clock" hidden></span>
    <div class="player-token">${turnRing}<span class="turn-seconds" role="timer" data-label="turnClock"></span></div>
  </section>`;

export const template = `
  <dialog id="prologue-overlay" class="prologue-overlay" aria-labelledby="prologue-title">
    <div class="prologue-stage">
      <figure class="prologue-media">
        <img id="prologue-art" class="prologue-art" alt="">
        <figcaption id="prologue-location"></figcaption>
      </figure>
      <div class="prologue-content">
        <div class="prologue-top">
          <span id="prologue-numeral" class="prologue-numeral">I</span>
          <button id="prologue-skip" class="icon-button" type="button" data-label="close">×</button>
        </div>
        <h2 id="prologue-title" class="prologue-title"></h2>
        <p id="prologue-text" class="prologue-text" aria-live="polite"></p>
        <div id="prologue-body" class="prologue-body"></div>
        <blockquote id="prologue-note" class="prologue-note"></blockquote>
        <div id="prologue-dots" class="prologue-dots" aria-hidden="true">
          <i></i><i></i><i></i><i></i>
        </div>
        <div class="menu-actions prologue-actions">
          <button id="prologue-prev" class="secondary-button" type="button" data-copy="prologuePrev"></button>
          <button id="prologue-watch-video" class="ghost-button" type="button" data-copy="codexWatchVideo"></button>
          <button id="prologue-launch" class="secondary-button" type="button"></button>
          <button id="prologue-action" class="primary" type="button" data-copy="prologueContinue" autofocus></button>
        </div>
      </div>
    </div>
  </dialog>
  <section id="start-screen" class="menu-screen" aria-labelledby="start-title">
    <div class="start-shell">
      <header class="start-header">
        <span class="wordmark">${brand}ShiftChess</span>
        <nav class="start-nav" data-label="startNav">
          <button id="open-codex" class="nav-link" type="button" data-copy="codexLink"></button>
          <button id="start-lore" class="nav-link" type="button" data-copy="loreLink"></button>
          <button id="start-settings" class="icon-button" type="button" data-open="preferences-dialog" data-tooltip="preferences">${icons.settings}</button>
        </nav>
      </header>
      <div class="start-hero">
        <div class="hero-content">
          <h1 id="start-title"><span data-copy="heroTitle"></span> <em data-copy="heroAccent"></em></h1>
          <p class="hero-lead" data-copy="subtitle"></p>
          <div class="start-actions">
            <button id="start" class="primary" type="button"><span data-copy="start"></span><span aria-hidden="true">${icons.playArrow}</span></button>
            <button id="try-shift" class="secondary-button" type="button"><span aria-hidden="true">${icons.swapArrows}</span><span data-copy="tryShift"></span></button>
            <button id="start-guide" type="button" data-open="help-dialog"><span data-copy="help"></span></button>
          </div>
        </div>
        <figure id="start-board-mount" class="hero-board" aria-labelledby="preview-label">
          <img class="hero-still" src="${boardPreview}" alt="" decoding="async">
          <section id="viewport" class="viewport" data-label="board">
            <div id="board-grid" class="board-grid" role="grid" data-label="board" hidden inert></div>
          </section>
          <button id="preview-motion" class="icon-button" type="button" hidden></button>
          <figcaption id="preview-label" data-copy="boardPreview" hidden></figcaption>
        </figure>
      </div>
      <section id="shift-showcase" class="shift-showcase" data-showcase="swap" aria-labelledby="showcase-title">
        <div class="showcase-controls">
          <h2 id="showcase-title" data-copy="showcaseTitle"></h2>
          <div class="showcase-tabs" role="tablist" aria-labelledby="showcase-title">
            <button id="preview-swap" type="button" role="tab" aria-controls="showcase-panel" data-showcase-tab="swap" aria-selected="true"><span data-copy="showcaseTabSwap"></span></button>
            <button id="preview-slide" type="button" role="tab" aria-controls="showcase-panel" data-showcase-tab="slide" aria-selected="false"><span data-copy="showcaseTabSlide"></span></button>
            <button id="preview-clash" type="button" role="tab" aria-controls="showcase-panel" data-showcase-tab="clash" aria-selected="false"><span data-copy="showcaseTabClash"></span></button>
          </div>
        </div>
        <div id="showcase-panel" class="showcase-panel" role="tabpanel" aria-labelledby="preview-swap">
          ${renderShowcaseBoards()}
          <p id="showcase-caption"></p>
          <button id="showcase-details" class="icon-button" type="button" data-tooltip="ruleDetails"><span aria-hidden="true">↗</span></button>
        </div>
      </section>
      <footer id="start-profile" class="profile-strip">
        <div class="profile-name"><strong id="profile-name"></strong></div>
        <div class="profile-rating"><span data-copy="eloLabel"></span> <strong id="profile-elo-value">1200</strong></div>
        <span id="profile-record" class="profile-record"></span>
      </footer>
    </div>
  </section>
  <section id="codex-screen" class="menu-screen codex-screen" aria-labelledby="codex-title" hidden>
    ${renderShiftCodexShell()}
  </section>
  <section id="mode-screen" class="menu-screen" aria-labelledby="mode-title" hidden>
    <div class="mode-shell">
      <button id="mode-back" class="back-button" type="button"><span aria-hidden="true">←</span><span data-copy="back"></span></button>
      <div class="mode-layout">
        <header class="mode-header">
          <h1 id="mode-title" data-copy="chooseMode"></h1>
          <p class="mode-profile"><strong id="mode-profile-name"></strong><span><span data-copy="eloLabel"></span> <b id="mode-profile-elo">1200</b></span></p>
          <section class="mode-rules" aria-labelledby="mode-rule-title">
            <h2 id="mode-rule-title" data-copy="shiftRuleLabel"></h2>
            <div class="mode-rule-bar" role="tablist" aria-labelledby="mode-rule-title">
              <button id="effect-auto" type="button" role="tab" aria-controls="rule-summary" data-effect-choice="auto" aria-selected="true" data-copy="ruleAuto"></button>
              <button id="effect-swap" type="button" role="tab" aria-controls="rule-summary" data-effect-choice="swap" aria-selected="false" data-copy="swap"></button>
              <button id="effect-slide" type="button" role="tab" aria-controls="rule-summary" data-effect-choice="slide" aria-selected="false" data-copy="slide"></button>
              <button id="effect-double" type="button" role="tab" aria-controls="rule-summary" data-effect-choice="double" aria-selected="false" data-copy="double"></button>
            </div>
            <p id="rule-summary" class="muted" role="tabpanel" aria-labelledby="effect-auto"></p>
          </section>
        </header>
        <div class="mode-list">
          <p id="mode-error" role="alert"></p>
          <button id="local-mode" class="mode-option mode-row" type="button">
            <span class="mode-symbol" aria-hidden="true">${pieceIcon("p", "w")}</span>
            <span class="mode-info"><strong data-copy="localMode"></strong><span class="muted" data-copy="localHint"></span></span>
            <span class="mode-arrow" aria-hidden="true">→</span>
          </button>
          <div class="mode-option bot-option">
            <div id="bot-mode" class="mode-row">
              <span class="mode-symbol" aria-hidden="true">${pieceIcon("n", "b")}</span>
              <div class="mode-info"><strong data-copy="botMode"></strong><span class="muted" data-copy="botHint"></span></div>
              <span id="bot-rating-tag" class="mode-rating-tag"></span>
            </div>
            <div class="bot-fields">
              <label class="bot-field">
                <span class="bot-field-label" data-copy="difficulty"></span>
                <select id="difficulty">
                  <option value="easy" data-copy="easy"></option>
                  <option value="normal" selected data-copy="normal"></option>
                  <option value="expert" data-copy="expert"></option>
                </select>
              </label>
              <label class="bot-field">
                <span class="bot-field-label" data-copy="sideChoice"></span>
                <select id="bot-color">
                  <option value="w" data-copy="whiteSide"></option>
                  <option value="b" data-copy="blackSide"></option>
                  <option value="random" data-copy="randomTheme"></option>
                </select>
              </label>
              <button id="start-bot" class="primary" type="button" data-copy="enter"></button>
            </div>
          </div>
          <button id="online-mode" class="mode-option mode-row" type="button">
            <span class="mode-symbol" aria-hidden="true">${pieceIcon("r", "w")}</span>
            <span class="mode-info"><strong data-copy="onlineMode"></strong><span class="muted" data-copy="onlineHint"></span></span>
            <span class="mode-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  </section>

  <section id="online-screen" class="menu-screen" aria-labelledby="online-title" hidden>
    <div class="setup-shell online-shell">
      <header class="setup-header">
        <button class="back-button" type="button" data-back="mode"><span aria-hidden="true">←</span><span data-copy="back"></span></button>
        <h1 id="online-title" data-copy="onlineMode"></h1>
        <label class="field online-name"><span data-copy="playerName"></span><input id="player-name" maxlength="24" autocomplete="nickname" value="Player"></label>
      </header>
      <p id="online-error" role="alert"></p>
      <div class="online-choices">
        <section class="online-group" aria-labelledby="quick-title">
          <h2 id="quick-title" data-copy="quickTitle"></h2>
          <p class="muted" data-copy="quickHint"></p>
          <button id="quick" class="primary" type="button" data-copy="quick"></button>
        </section>
        <section class="online-group" aria-labelledby="private-title">
          <h2 id="private-title" data-copy="privateTitle"></h2>
          <form id="join-form">
            <label class="field"><span data-copy="roomCode"></span><input id="room-code" maxlength="6" placeholder="ABC234" autocomplete="off" autocapitalize="characters" required pattern="[A-Za-z2-9]{6}"></label>
            <div class="menu-actions room-actions">
              <button value="join" type="submit" data-copy="joinRoom"></button>
              <button value="watch" type="submit" data-copy="spectate"></button>
            </div>
          </form>
          <div class="room-create">
            <button id="create-room" class="text-button" type="button" data-copy="createRoom"></button>
          </div>
        </section>
      </div>

      <details id="server-config" class="server-config">
        <summary><span data-copy="serverSettings"></span><span id="server-status" class="server-status"></span></summary>
        <div class="server-config-body">
          <label for="server-url" data-copy="serverUrl"></label>
          <input id="server-url" type="url" placeholder="wss://…/socket" class="online-input">
          <p class="muted server-hint" data-copy="serverHint"></p>
        </div>
      </details>

    </div>
  </section>
  <section id="lobby-screen" class="menu-screen" aria-labelledby="lobby-title" hidden>
    <div class="setup-shell lobby-shell">
      <header class="setup-header"><h1 id="lobby-title" data-copy="lobby"></h1><p id="connection-state" class="connection-state" role="status"></p></header>
      <div class="lobby-content">
        <div class="invite-code"><span data-copy="roomCode"></span><strong id="invite-code"></strong><button id="copy-code" type="button" data-copy="copyCode"></button></div>
        <ul id="players" class="players"></ul><p id="lobby-hint" class="muted"></p>
      </div>
      <div class="menu-actions"><button id="cancel-online" type="button" data-copy="cancelSearch"></button><button id="ready" class="primary" type="button" data-copy="ready"></button></div>
    </div>
  </section>
  <section id="play-screen" class="play-screen" data-label="play" hidden>
    <header class="match-bar">
      <div class="match-context">${brand}<span id="match-label" data-copy="matchLabel"></span><span class="match-separator" aria-hidden="true"></span><span id="match-identity"></span></div>
      <nav class="board-tools" data-label="tools">
        <button class="icon-button history-link" type="button" data-open="history-dialog" data-tooltip="recent" aria-keyshortcuts="h">${icons.history}</button>
        <button class="icon-button coordinates-link" type="button" data-open="moves-dialog" data-tooltip="coordinates" aria-keyshortcuts="g">${icons.shiftGrid}<span class="dock-label" aria-hidden="true" data-copy="move"></span></button>
        <button id="play-settings" class="icon-button" type="button" data-open="preferences-dialog" data-tooltip="preferences" aria-haspopup="dialog" aria-controls="preferences-dialog">${icons.settings}</button>
        <button id="board-focus" class="icon-button" type="button" data-label="boardFocus" aria-controls="match-sidebar" aria-pressed="false">${icons.sidebar}</button>
        <button id="play-fullscreen" class="icon-button" type="button" aria-keyshortcuts="f" hidden>${icons.fullscreen}</button>
        <button id="menu" class="icon-button" type="button" data-open="menu-dialog" data-tooltip="menu" aria-haspopup="dialog" aria-controls="menu-dialog">${icons.menu}<span class="dock-label" aria-hidden="true" data-copy="menu"></span></button>
      </nav>
    </header>
    <div class="match-layout">
      <div class="arena">
        ${playerCard("black", "b")}
        <div id="match-board-mount" class="match-board">
          <div id="board-toast" class="board-toast" role="status"><strong id="board-toast-title"></strong><p id="board-toast-text"></p></div>
          <div id="fx-callout" class="fx-callout" aria-hidden="true" hidden></div>
          <div id="shift-splash" class="shift-splash" aria-hidden="true" hidden><strong id="shift-splash-title"></strong><span id="shift-splash-text"></span></div>
        </div>
        ${playerCard("white", "w")}
      </div>
      <div id="match-sidebar" class="match-sidebar">
        <div id="turn-hud" class="turn-hud" data-side="w">
          <span class="hud-caption" data-copy="turnLabel"></span>
          <div class="turn-reading"><span class="turn-dot" aria-hidden="true"></span><div id="turn" role="status" aria-live="polite"></div></div>
        </div>
        <section class="shift-widget" data-label="event">
          <div class="shift-bar-main">
            <button id="shift-info" type="button" data-label="sharedShift" aria-haspopup="dialog" aria-controls="shift-rules-dialog"><span class="shift-symbol" aria-hidden="true">${icons.swapArrows}</span><span id="shift-heading"></span><span class="info-symbol" aria-hidden="true">↗</span></button>
            <div id="shift-pips" class="shift-pips" role="progressbar" aria-label="SHIFT" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            <span id="shift-countdown" class="shift-countdown"></span>
          </div>
          <p id="event" aria-live="polite"></p>
        </section>
        <div id="simultaneous-banner" class="simultaneous-banner" hidden>
          <div class="simultaneous-copy" role="status"><strong id="simultaneous-title"></strong><span id="simultaneous-detail"></span></div>
          <div id="simultaneous-locks" class="simultaneous-locks"><span id="lock-w" class="lock-pill" data-locked="false">♔</span><span id="lock-b" class="lock-pill" data-locked="false">♚</span></div>
          <button id="simultaneous-handoff" class="primary" type="button" hidden></button>
        </div>
        <button id="reopen-result" class="primary" type="button" data-copy="showResult" hidden></button>
        <section class="match-moves" aria-labelledby="inline-log-title">
          <h2 id="inline-log-title" class="hud-caption" data-copy="recent"></h2>
          <p id="inline-log-empty" class="muted" data-copy="noMoves"></p>
          <ol id="inline-log"></ol>
        </section>
        <p class="arena-location"><span class="location-mark" aria-hidden="true">◇</span><span id="location"></span></p>
      </div>
    </div>
  </section>
  <dialog id="briefing" class="game-dialog briefing-modal" aria-labelledby="briefing-title">
    <div class="briefing-header">
      <h2 id="briefing-title" class="briefing-title"></h2>
      <div class="briefing-badges">
        <span id="briefing-badge-map" class="briefing-badge badge-map"></span>
        <span id="briefing-badge-timing" class="briefing-badge badge-timing"></span>
      </div>
    </div>
    <div class="briefing-callout">
      <p id="briefing-effect" class="briefing-effect-text"></p>
    </div>
    <ul class="briefing-rules">
      ${shiftRules}
      <li class="briefing-rule-item">
        <span class="rule-icon">${icons.history}</span>
        <span data-copy="turnRule"></span>
      </li>
    </ul>
    <p id="briefing-status" role="status" hidden></p>
    <div class="menu-actions briefing-actions">
      <button id="briefing-leave" class="secondary-button" data-copy="leave"></button>
      <button id="accept-shift" class="primary mode-submit" data-copy="understood" autofocus></button>
    </div>
  </dialog>
  <dialog id="moves-dialog" class="game-dialog" data-label="coordinates">
    <div class="dialog-head"><h2 data-copy="coordinates"></h2><button data-close data-label="close" class="close-button">×</button></div>
        <section class="selection" data-label="coordinates">
          <div class="piece-control">
            <label for="piece" data-copy="piece"></label>
            <select id="piece"><option value="" data-copy="pickPiece"></option></select>
          </div>
          <div class="targets" id="targets"></div>
          <form class="target-control" id="compact-move">
            <label for="target" data-copy="target"></label>
            <div>
              <select id="target"><option value="" data-copy="pickTarget"></option></select>
              <button id="confirm-move" class="primary" type="submit" data-copy="move" disabled></button>
            </div>
          </form>
        </section>
  </dialog>
  <dialog id="history-dialog" class="game-dialog" data-label="recent">
    <div class="dialog-head"><h2 data-copy="recent"></h2><button data-close data-label="close" class="close-button">×</button></div>
    <p id="history-empty" class="muted" data-copy="noMoves"></p>
    <ol id="log" data-label="recent"></ol>
    <button id="undo" type="button" data-copy="undo"></button>
  </dialog>
  <dialog id="help-dialog" class="game-dialog help-modal" data-label="help">
    <div class="dialog-head"><h2 data-copy="help"></h2><button data-close data-label="close" class="close-button">×</button></div>
    <p class="muted help-lead" id="tip" data-copy="tip"></p>
    <div class="guide-cards">
      <div class="guide-card">
        <span class="guide-card-icon guide-icon-cycle">${icons.shiftGrid}</span>
        <div>
          <strong data-copy="guideCycleTitle"></strong>
          <p data-copy="guideCycleBody"></p>
        </div>
      </div>
      <div class="guide-card">
        <span class="guide-card-icon guide-icon-morph">${icons.swapArrows}</span>
        <div>
          <strong data-copy="guideMorphTitle"></strong>
          <p data-copy="guideMorphBody"></p>
        </div>
      </div>
      <div class="guide-card">
        <span class="guide-card-icon guide-icon-shield">${icons.shield}</span>
        <div>
          <strong data-copy="guideClashTitle"></strong>
          <p data-copy="guideClashBody"></p>
        </div>
      </div>
    </div>
    <div class="help-codex-bar">
      <button id="help-open-codex" class="primary" type="button">${icons.playArrow}<span data-copy="codexLink"></span></button>
    </div>
    <h3 class="shortcuts-heading" data-copy="shortcutsTitle"></h3>
    <dl class="shortcuts"><dt><kbd>Esc</kbd></dt><dd data-copy="menu"></dd><dt><kbd>F</kbd></dt><dd data-copy="fullscreen"></dd><dt><kbd>M</kbd></dt><dd data-copy="soundOn"></dd><dt><kbd>G</kbd></dt><dd data-copy="coordinates"></dd><dt><kbd>H</kbd></dt><dd data-copy="recent"></dd></dl>
    <p class="muted" data-copy="gamepadHelp"></p>
  </dialog>
  <dialog id="menu-dialog" class="game-dialog" data-label="menu">
    <div class="dialog-head"><h2 data-copy="menu"></h2><button data-close data-label="close" class="close-button">×</button></div>
    <p id="rule" class="muted"></p>
    <div class="match-menu">
      <button class="primary" data-close data-copy="resume" autofocus></button>
      <button id="settings" type="button" data-open="preferences-dialog" data-copy="preferences"></button>
      <button data-open="help-dialog" data-copy="help" aria-keyshortcuts="?"></button>
      <button id="new-game" data-copy="restart"></button>
      <button id="resign" type="button" class="danger-button" data-copy="resign"></button>
      <button id="home" type="button" data-open="leave-dialog" data-copy="leave"></button>
    </div>
  </dialog>
  <dialog id="preferences-dialog" class="game-dialog preferences-dialog" aria-labelledby="preferences-title">
    <div class="dialog-head">
      <h2 id="preferences-title" data-copy="preferences"></h2>
      <button data-close data-label="close" type="button" class="close-button" autofocus>×</button>
    </div>
    <div class="quick-actions">
      <button id="sound" type="button" aria-keyshortcuts="m">${icons.sound}<span id="sound-action"></span></button>
      <button id="fullscreen" type="button" aria-keyshortcuts="f">${icons.fullscreen}<span id="fullscreen-action"></span></button>
    </div>
    <p id="settings-notice" role="status"></p>
    <div class="settings-categories" role="tablist" data-label="preferences">
      <button id="tab-audio" type="button" role="tab" data-settings="audio" aria-controls="settings-audio" aria-selected="false" tabindex="-1" data-copy="audioSettings"></button>
      <button id="tab-visual" type="button" role="tab" data-settings="visual" aria-controls="settings-visual" aria-selected="true" data-copy="visualSettings"></button>
      <button id="tab-play" type="button" role="tab" data-settings="play" aria-controls="settings-play" aria-selected="false" tabindex="-1" data-copy="playSettings"></button>
    </div>
    <div id="settings-content" class="settings-content">
      <div class="settings-group" id="settings-audio" role="tabpanel" aria-labelledby="tab-audio" hidden>
        <div class="slider-row">
          <div class="slider-header">
            <label for="master-volume" data-copy="masterVolume">Âm lượng tổng</label>
            <span class="slider-value" id="master-volume-value">80%</span>
          </div>
          <input id="master-volume" type="range" min="0" max="100" value="80">
        </div>
        <div class="slider-row">
          <div class="slider-header">
            <label for="effects-volume" data-copy="effectsVolume"></label>
            <span class="slider-value" id="effects-volume-value">75%</span>
          </div>
          <input id="effects-volume" type="range" min="0" max="100" value="75">
        </div>
        <div class="slider-row">
          <div class="slider-header">
            <label for="ambient-volume" data-copy="ambientVolume"></label>
            <span class="slider-value" id="ambient-volume-value">42%</span>
          </div>
          <input id="ambient-volume" type="range" min="0" max="100" value="42">
        </div>
        <label class="toggle-row"><span data-copy="lobbySound"></span><input id="lobby-sound" type="checkbox"></label>
      </div>
      <div class="settings-group" id="settings-visual" role="tabpanel" aria-labelledby="tab-visual">
        <div class="setting-row"><label for="view" data-copy="boardView"></label><select id="view"><option value="3d" data-copy="rider"></option><option value="3d-high" data-copy="highView"></option><option value="2d" data-copy="overview"></option></select></div>
        <div class="setting-row"><label for="quality" data-copy="quality"></label><select id="quality"><option value="low" data-copy="low"></option><option value="high" data-copy="high" selected></option></select></div>
        <div class="setting-row"><label for="ui-size" data-copy="uiSize"></label><select id="ui-size"><option value="standard" data-copy="uiStandard"></option><option value="large" data-copy="uiLarge"></option></select></div>
        <div class="setting-row"><label for="animation-speed" data-copy="animationSpeed">Tốc độ hiệu ứng</label><select id="animation-speed"><option value="normal" data-copy="normalAnimation"></option><option value="fast" data-copy="fast">Nhanh</option></select></div>
        <label class="toggle-row"><span data-copy="cameraShake">Rung camera</span><input id="camera-shake" type="checkbox" checked></label>
      </div>
      <div class="settings-group" id="settings-play" role="tabpanel" aria-labelledby="tab-play" hidden>
        <label class="toggle-row"><span data-copy="moveHints">Gợi ý nước đi</span><input id="move-hints" type="checkbox" checked></label>
        <label class="toggle-row"><span data-copy="autoQueen">Tự động phong Hậu</span><input id="auto-queen" type="checkbox"></label>
        <label class="toggle-row"><span data-copy="localFlip">Xoay bàn cờ theo lượt (1 máy)</span><input id="local-flip" type="checkbox" checked></label>
        <div class="setting-row"><label for="board-theme" data-copy="map"></label><select id="board-theme"><option value="random" data-copy="randomTheme">Ngẫu nhiên</option><option value="park" data-copy="park"></option><option value="library" data-copy="library"></option></select></div>
        <div class="setting-row"><label for="language" data-copy="language">Ngôn ngữ</label><select id="language" data-label="language"><option value="vi">Tiếng Việt</option><option value="en">English</option></select></div>
      </div>
    </div>
  </dialog>
  <dialog id="shift-rules-dialog" class="game-dialog briefing-modal" aria-labelledby="shift-rules-title">
    <div class="dialog-head">
      <h2 id="shift-rules-title" class="briefing-title"></h2>
      <button data-close data-label="close" type="button" class="close-button">×</button>
    </div>
    <div class="briefing-badges">
      <span id="shift-rules-badge-map" class="briefing-badge badge-map"></span>
      <span id="shift-rules-badge-timing" class="briefing-badge badge-timing"></span>
    </div>
    <div class="briefing-callout">
      <p id="shift-rules-effect" class="briefing-effect-text"></p>
    </div>
    <ul class="briefing-rules">${shiftRules}</ul>
  </dialog>
  <dialog id="restart-dialog" class="game-dialog" data-label="restart">
    <h2 data-copy="restart"></h2><p id="restart-hint" data-copy="restartHint"></p>
    <div class="menu-actions"><button data-close data-copy="resume"></button><button id="confirm-restart" class="primary" data-copy="restart"></button></div>
  </dialog>
  <dialog id="result-dialog" class="game-dialog" aria-labelledby="result-title">
    <h2 id="result-title"></h2>
    <p id="result-detail" class="muted"></p>
    <p id="result-lore" class="result-lore"></p>
    <div id="result-rating" class="result-rating" hidden>
      <div class="result-rating-head">
        <span id="result-rating-label" data-copy="ratingChangeLabel"></span>
        <span id="result-rating-scope" class="result-rating-scope" data-copy="localProfileLabel"></span>
      </div>
      <div id="result-rating-numbers" class="result-rating-numbers">
        <span id="result-elo-before" class="elo-before"></span>
        <span class="elo-arrow" aria-hidden="true">→</span>
        <strong id="result-elo-after" class="elo-after"></strong>
        <span id="result-elo-delta" class="elo-delta"></span>
      </div>
      <p id="result-rating-opponent" class="result-rating-opponent muted"></p>
    </div>
    <p id="result-unrated" class="result-unrated muted" hidden></p>
    <div class="menu-actions result-actions">
      <button id="result-inspect" type="button" class="secondary-button">${icons.inspect}<span data-copy="inspectBoard"></span></button>
      <button id="result-undo" type="button" data-copy="undo"></button>
      <button id="result-leave" type="button" data-copy="leave"></button>
      <button id="rematch" class="primary" type="button" data-copy="rematch"></button>
      <button id="challenge-full-match" class="primary" type="button" data-copy="challengeFullMatch" hidden></button>
    </div>
  </dialog>
  <div id="loading" class="loading" role="status" hidden>${brand}<p id="loading-label" data-copy="loading"></p><progress id="loading-progress" aria-labelledby="loading-label" max="3" value="0"></progress></div>
  <dialog id="leave-dialog" class="game-dialog" data-label="leaveTitle">
    <h2 data-copy="leaveTitle"></h2><p data-copy="leaveHint"></p>
    <div class="menu-actions"><button data-close data-copy="resume"></button><button id="leave" data-copy="leave"></button></div>
  </dialog>
  <dialog id="promotion" aria-labelledby="promotion-title"><form method="dialog">
    <h2 id="promotion-title" data-copy="promotion"></h2>
    <div><button value="q" data-copy="q"></button><button value="r" data-copy="r"></button>
      <button value="b" data-copy="b"></button><button value="n" data-copy="n"></button></div>
  </form></dialog>
`;
