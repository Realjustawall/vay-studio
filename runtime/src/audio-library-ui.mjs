// Static, trusted markup and styles shared by all XNY audio libraries.
export const audioMarkup = `  <a class="skip" href="#main">Skip to music</a>
  <div class="workspace" data-xny-el="workspace" part="workspace">
    <aside class="rail" data-xny-el="library" part="library" aria-label="Library">
      <button class="wordmark" type="button" data-view="discover" aria-label="Library home">
        <span class="logo" data-icon="wave"></span><span><strong data-brand></strong><span class="wordmark-caption">LISTENING ROOM</span></span>
      </button>
      <nav class="navigation" aria-label="Main navigation">
        <button type="button" class="nav-link" data-view="discover"><span data-icon="compass"></span>Discover</button>
        <button type="button" class="nav-link" data-view="saved"><span data-icon="heart"></span>Saved tracks<span class="nav-count" id="saved-count"></span></button>
        <button type="button" class="nav-link" data-view="local"><span data-icon="folder"></span>Local files</button>
      </nav>
      <div class="rail-collection">
        <h2>COLLECTION</h2>
        <button type="button" class="collection" data-view="discover" data-open-feature>
          <img id="collection-image" alt=""><span><strong id="collection-title"></strong><small>Original sessions</small></span><i data-icon="chevron"></i>
        </button>
      </div>
      <button type="button" class="import" data-import><span data-icon="plus"></span>Import audio</button>
    </aside>
    <main id="main" tabindex="-1">
      <header class="topbar" data-xny-el="header" part="header">
        <button class="wordmark mobile-logo" type="button" data-view="discover" aria-label="Library home"><span class="logo" data-icon="wave"></span><strong data-brand></strong></button>
        <label class="search" data-xny-el="search" part="search"><span data-icon="search"></span><input id="search" type="search" aria-label="Search tracks" placeholder="Search tracks, artists, genres…" autocomplete="off"><kbd>/</kbd></label>
        <button type="button" id="top-queue" class="icon top-queue" data-queue aria-label="Open queue" aria-expanded="false"><span data-icon="queue"></span></button>
      </header>
      <section id="hero" class="hero" data-xny-el="feature" part="feature" aria-labelledby="feature-title">
        <img id="hero-image" alt="" fetchpriority="high">
        <div class="hero-content">
          <div class="feature-label"><span></span> Featured mix</div>
          <h1 id="feature-title"></h1>
          <p id="feature-description"></p>
          <div class="hero-actions">
            <button type="button" id="play-mix" class="primary"><span data-icon="play"></span>Play mix</button>
            <button type="button" id="save-mix" class="ghost" aria-pressed="false"><span data-icon="heart"></span><span id="save-mix-label">Save mix</span></button>
          </div>
        </div>
      </section>
      <section class="tracks" data-xny-el="tracklist" part="tracklist" aria-labelledby="tracks-heading">
        <div class="section-header"><div><h2 id="tracks-heading">Tracklist</h2><p id="track-count"></p></div><div class="filters" id="filters" aria-label="Filter by genre"></div><button type="button" class="ghost" id="local-import" data-import hidden><span data-icon="plus"></span>Import audio</button></div>
        <div class="table-head" aria-hidden="true"><span>#</span><span>Track</span><span>Genre</span><span></span><span data-icon="clock"></span></div>
        <ul class="track-list" id="tracks"></ul>
        <div class="empty" id="empty" hidden><span data-icon="music"></span><p id="empty-copy"></p><button class="ghost" type="button" id="empty-action"></button></div>
      </section>
    </main>
    <aside class="now" data-xny-el="now-playing" part="now-playing" aria-labelledby="now-heading">
      <div class="panel-heading"><h2 id="now-heading"><span></span> Now playing</h2></div>
      <div class="now-art"><img id="now-cover" alt=""><div id="audio-fallback" data-icon="wave" hidden></div></div>
      <div class="now-title">
        <div><h3 id="now-title"></h3><p id="now-artist"></p></div>
        <button type="button" id="save-now" class="icon outlined" aria-label="Save current track" aria-pressed="false"><span data-icon="heart"></span></button>
      </div>
      <div class="now-meta"><span id="now-genre" class="genre"></span></div>
      <div class="next-preview"><span class="next-label">UP NEXT</span><button type="button" id="next-preview"><span class="next-icon" data-icon="forward"></span><span><strong id="next-title"></strong><small id="next-artist"></small></span><i data-icon="chevron"></i></button></div>
    </aside>
  </div>
  <footer class="player" data-xny-el="player" part="player" id="player" aria-label="Playback controls">
    <button class="current" type="button" id="open-player" aria-label="Open now playing"><img id="mini-cover" alt=""><span id="mini-fallback" data-icon="wave" hidden></span><span class="current-copy"><strong id="mini-title"></strong><small id="mini-artist"></small></span></button>
    <div class="transport" data-xny-el="controls" part="controls">
      <div class="transport-buttons">
        <button type="button" class="icon shuffle" id="shuffle" aria-label="Shuffle" aria-pressed="false"><span data-icon="shuffle"></span></button>
        <button type="button" class="icon" id="previous" aria-label="Previous track"><span data-icon="back"></span></button>
        <button type="button" class="round-play" id="play" aria-label="Play"><span data-icon="play"></span></button>
        <button type="button" class="icon" id="next" aria-label="Next track"><span data-icon="forward"></span></button>
        <button type="button" class="icon repeat" id="repeat" aria-label="Repeat track" aria-pressed="false"><span data-icon="repeat"></span></button>
      </div>
      <div class="progress"><span id="elapsed">0:00</span><input id="seek" type="range" min="0" max="1" step="0.05" value="0" aria-label="Playback position"><span id="length">0:00</span></div>
    </div>
    <div class="player-side">
      <button type="button" class="icon" data-queue aria-label="Open queue" aria-expanded="false"><span data-icon="queue"></span></button>
      <div class="volume"><button type="button" class="icon" id="mute" aria-label="Mute" aria-pressed="false"><span data-icon="volume"></span></button><input id="volume" type="range" min="0" max="1" step="0.01" value=".8" aria-label="Volume"></div>
    </div>
  </footer>
  <nav class="mobile-nav" aria-label="Mobile navigation">
    <button type="button" class="nav-link" data-view="discover"><span data-icon="compass"></span>Discover</button>
    <button type="button" class="nav-link" data-view="saved"><span data-icon="heart"></span>Saved</button>
    <button type="button" class="nav-link" data-view="local"><span data-icon="folder"></span>Local</button>
  </nav>
  <dialog id="panel" aria-labelledby="panel-title">
    <div class="dialog-head"><h2 id="panel-title"></h2><button class="icon outlined" type="button" id="close-panel" aria-label="Close dialog"><span data-icon="close"></span></button></div>
    <div id="panel-content"></div>
  </dialog>
  <input id="file-picker" type="file" accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.webm" multiple hidden>
  <audio id="audio" preload="metadata"></audio>
  <div id="feedback" class="feedback" role="status" hidden></div>
`;

export const audioStyles = `:host {
  color-scheme: dark;
  --bg: #11121b;
  --rail: #151620;
  --panel: #191b28;
  --border: #2a2c3d;
  --ink: #f4f2fb;
  --muted: #a6a6ba;
  --quiet: #85869e;
  --accent: #d2cafd;
  --xny-accent: var(--accent);
  --xny-paper: var(--bg);
  --xny-ink: var(--ink);
  --xny-muted: var(--muted);
  display: block;
  width: 100%;
  min-height: 100dvh;
  position: relative;
  isolation: isolate;
  direction: ltr;
  font-family: "XNY Authored", "XNY Text", system-ui, sans-serif;
  color: var(--ink);
  background: var(--bg);
  font-size: 15px;
}
* { box-sizing: border-box; }

button, input { font: inherit; }
button { color: inherit; cursor: pointer; }
button:disabled { cursor: default; opacity: .42; }
button, input, a { -webkit-tap-highlight-color: transparent; }
button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid #d6cbff; outline-offset: 3px; }
button { border: 0; background: none; }
[hidden] { display: none !important; }
svg { display: block; width: 20px; height: 20px; }
img { display: block; width: 100%; }
h1, h2, h3, p { margin: 0; }
.skip { position: fixed; z-index: 20; top: 10px; left: 10px; color: var(--bg); background: var(--accent); padding: 8px; translate: 0 -130%; }
.skip:focus { translate: 0; }
.workspace { display: grid; grid-template-areas: var(--desktop-areas); grid-template-columns: var(--desktop-columns); min-height: calc(100dvh - 100px); max-width: 1780px; margin: auto; }
.rail { background: var(--rail); border-right: 1px solid var(--border); display: flex; flex-direction: column; padding: 32px 18px 22px; }
.wordmark { padding: 0 0 0 8px; display: flex; align-items: center; gap: 12px; text-align: left; width: fit-content; font-size: 23px; font-weight: 850; letter-spacing: .145em; line-height: 1.05; }
.logo { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: var(--accent); color: #242038; }
.logo svg { width: 25px; height: 25px; }
.wordmark-caption { display: block; font-size: 7px; color: #a6a4be; letter-spacing: .22em; padding-top: 6px; font-weight: 700; }
.navigation { display: grid; margin-top: 39px; gap: 4px; }
.nav-link { padding: 10px 12px; color: var(--muted); width: 100%; display: flex; align-items: center; gap: 11px; text-align: left; border: 1px solid transparent; border-radius: 9px; font-size: 13px; font-weight: 620; }
.nav-link:hover { background: #222333; color: var(--ink); }
.nav-link[aria-current="page"] { color: var(--accent); background: #28243e; border-color: #36304e; }
.nav-link svg { width: 18px; height: 18px; }
.nav-count { margin-left: auto; font-size: 11px; }
.rail-collection { border-top: 1px solid var(--border); margin-top: 28px; padding: 21px 2px; }
.rail-collection h2, .next-label { color: var(--quiet); font-size: 10px; font-weight: 750; letter-spacing: .15em; margin: 0 0 11px 8px; }
.collection { width: 100%; display: flex; align-items: center; gap: 9px; text-align: left; padding: 7px; border-radius: 9px; }
.collection:hover, .import:hover { background: #242637; color: var(--ink); }
.collection img { width: 39px; height: 39px; object-fit: cover; border-radius: 6px; }
.collection strong, .collection small, .next-preview strong, .next-preview small { display: block; }
.collection strong { font-size: 12px; }
.collection small, .next-preview small { color: var(--muted); font-size: 10px; }
.collection i, .next-preview i { margin-left: auto; color: var(--quiet); }
.collection svg, .next-preview i svg { width: 14px; height: 14px; }
.import { display: flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid #37394c; border-radius: 9px; color: var(--muted); min-height: 40px; margin-top: auto; font-size: 12px; font-weight: 680; }
.import svg { width: 17px; height: 17px; }
main { min-width: 0; padding: 0 30px 35px; }
.topbar { min-height: 86px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.search { display: flex; align-items: center; gap: 11px; padding: 0 11px 0 13px; background: #1b1d2b; border: 1px solid #303245; height: 40px; border-radius: 9px; width: min(390px, 100%); color: var(--muted); }
.search:focus-within { border-color: var(--accent); }
.search input { border: 0; background: transparent; outline: 0; color: var(--ink); width: 100%; min-width: 0; font-size: 12px; }
.search input:focus-visible { outline: none; }
.search input::placeholder { color: #a7a6bb; }
.search svg { width: 17px; height: 17px; }
kbd { border: 1px solid #44465b; border-radius: 4px; padding: 0 5px; font-size: 11px; color: var(--muted); }
.mobile-logo, .mobile-nav { display: none; }
.hero { position: relative; display: flex; align-items: flex-end; min-height: clamp(312px, 27vw, 390px); border: 1px solid #575372; background: #232745; border-radius: 18px; overflow: hidden; isolation: isolate; }
.hero > img, .hero::after { position: absolute; inset: 0; height: 100%; width: 100%; z-index: -1; }
.hero > img { object-fit: cover; object-position: center 52%; }
.hero::after { content: ''; background: linear-gradient(90deg, #121528f2 0%, #171a36cf 27%, #15172d4b 73%, #15172d1a 100%), linear-gradient(0deg,#101220a3,transparent 58%); }
.hero-content { padding: 34px clamp(23px, 4vw, 47px) 36px; position: relative; }
.feature-label { display: inline-flex; gap: 7px; align-items: center; padding: 4px 9px; border: 1px solid #c7bfff54; border-radius: 6px; background: #15162c6e; color: #e0d9fc; font-weight: 750; font-size: 10px; letter-spacing: .145em; text-transform: uppercase; }
.feature-label span, .panel-heading h2 span { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
.hero h1 { font-size: clamp(50px, 5.85vw, 104px); line-height: 1.02; letter-spacing: -.052em; font-weight: 835; margin: 13px 0 12px; }
.hero p { max-width: 340px; color: #dad7ed; font-size: 13px; line-height: 1.7; }
.hero-actions { display: flex; gap: 10px; margin-top: 23px; flex-wrap: wrap; }
.primary, .ghost { display: inline-flex; gap: 8px; align-items: center; justify-content: center; min-height: 41px; border-radius: 8px; font-weight: 750; padding: 7px 15px; font-size: 12px; }
.primary { color: #211a37; background: var(--accent); border: 1px solid transparent; }
.primary:hover, .round-play:hover { background: #dfd6ff; }
.primary svg { width: 16px; height: 16px; }
.ghost { border: 1px solid #ffffff50; color: var(--ink); background: #15152866; }
.ghost:hover { background: #ffffff22; }
.ghost svg { width: 16px; height: 16px; }
.tracks { margin-top: 29px; }
.hero[hidden] + .tracks { margin-top: 7px; }
.section-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px 16px; margin-bottom: 15px; }
.section-header h2 { font-size: 25px; font-weight: 820; letter-spacing: -.04em; }
#track-count { font-size: 12px; color: var(--muted); margin-top: 1px; }
.filters { display: flex; flex-wrap: wrap; gap: 5px; }
.filter { border: 1px solid #343646; color: var(--muted); border-radius: 20px; padding: 4px 9px; min-height: 30px; white-space: nowrap; font-size: 10px; font-weight: 680; }
.filter:hover { background: #252637; }
.filter[aria-pressed="true"] { color: #e9e3ff; border-color: #7466a3; background: #31294a; }
.table-head, .track { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(75px, 19%) 34px 42px; align-items: center; column-gap: 9px; }
.table-head { padding: 6px 9px 9px; color: var(--quiet); border-bottom: 1px solid var(--border); font-size: 10px; font-weight: 700; }
.table-head span:first-child, .table-head span:last-child, .index, .duration { justify-self: center; }
.table-head svg { width: 14px; height: 14px; }
.track-list { padding: 0; margin: 0; list-style: none; }
.track { min-height: 61px; border-bottom: 1px solid #242636; padding: 5px 9px; border-radius: 8px; }
.track:hover { background: #1c1e2d; }
.track.is-current { background: #202034; }
.index { color: var(--quiet); font-size: 11px; font-variant-numeric: tabular-nums; }
.is-current .index { color: var(--accent); }
.track-main { text-align: left; display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0; min-height: 44px; }
.track-main img, .file-thumb { width: 39px; height: 39px; border-radius: 6px; object-fit: cover; flex-shrink: 0; }
.file-thumb, #mini-fallback { display: grid; place-items: center; background: #33304b; color: var(--accent); }
.track-copy, .current-copy { min-width: 0; }
.track-copy strong, .track-copy small, .current-copy strong, .current-copy small { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.track-copy strong { font-size: 13px; }
.track-copy small { color: var(--muted); font-size: 11px; }
.genre { background: #292a3c; color: #c0bfd7; border-radius: 5px; font-size: 9px; font-weight: 700; padding: 4px 7px; width: fit-content; }
.duration { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.empty { padding: 38px 8px; text-align: center; color: var(--muted); }
.empty > span { display: inline-grid; place-items: center; width: 45px; height: 45px; border: 1px solid var(--border); border-radius: 11px; }
.empty p { margin: 10px 0 12px; font-size: 13px; }
.now { min-width: 0; background: var(--panel); border-left: 1px solid var(--border); padding: 25px 20px; }
.panel-heading, .now-title, .dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.panel-heading h2 { font-size: 14px; font-weight: 750; display: flex; align-items: center; gap: 7px; }
.panel-heading h2 span { width: 6px; height: 6px; }
.now-art { margin-top: 19px; border: 1px solid #47465e; border-radius: 12px; overflow: hidden; aspect-ratio: 1; background: #343455; }
.now-art img { height: 100%; object-fit: cover; }
#audio-fallback, #panel-content .panel-fallback { display: grid; place-items: center; height: 100%; color: var(--accent); background: #2e2a46; }
#audio-fallback svg, .panel-fallback svg { width: 45%; height: auto; }
.now-title { margin-top: 17px; }
.now-title div { min-width: 0; }
.now-title h3 { font-weight: 830; letter-spacing: -.04em; font-size: 20px; overflow-wrap: anywhere; }
.now-title p { font-size: 11px; color: var(--muted); margin-top: 2px; }
.now-meta { margin-top: 12px; }
.outlined { border: 1px solid #414255 !important; border-radius: 9px !important; }
.next-preview { border-top: 1px solid #333548; margin-top: 25px; padding-top: 17px; }
.next-preview .next-label { margin-left: 0; }
.next-preview button { background: #222435; border: 1px solid #36384c; border-radius: 9px; text-align: left; display: flex; width: 100%; align-items: center; gap: 8px; padding: 7px; margin-top: 8px; }
.next-preview button:hover { background: #2b2d42; }
.next-preview strong { font-size: 11px; }
.next-icon { background: #32334c; border-radius: 6px; width: 29px; height: 29px; display: grid; place-items: center; flex-shrink: 0; color: var(--accent); }
.next-icon svg { width: 15px; height: 15px; }
.icon { border-radius: 8px; border: 1px solid transparent; width: 35px; height: 35px; padding: 0; display: inline-grid; flex-shrink: 0; place-items: center; color: #bfbfd4; }
.icon:hover { color: var(--ink); background: #ffffff12; }
.icon[aria-pressed="true"] { color: var(--accent); }
.icon[aria-pressed="true"] svg[data-shape="heart"], .ghost[aria-pressed="true"] svg[data-shape="heart"] { fill: var(--accent); stroke: var(--accent); }
.icon svg { width: 17px; height: 17px; }
.top-queue[data-desktop-hidden="true"] { display: none; }
.top-queue { border-color: var(--border); }
.player { z-index: 5; position: sticky; bottom: 0; margin: auto; min-height: 100px; display: grid; grid-template-columns: minmax(150px, 1fr) minmax(210px, 460px) minmax(150px, 1fr); align-items: center; padding: 10px 26px; gap: 20px; background: #181a27; border-top: 1px solid #34364c; }
.current { display: flex; padding: 0; align-items: center; text-align: left; gap: 10px; min-width: 0; border-radius: 7px; justify-self: start; max-width: 100%; }
.current img, #mini-fallback { width: 49px; height: 49px; object-fit: cover; border-radius: 7px; flex-shrink: 0; }
.current-copy strong { font-size: 12px; }
.current-copy small { color: var(--muted); font-size: 10px; }
.transport { display: grid; gap: 5px; min-width: 0; }
.transport-buttons, .player-side, .volume { display: flex; align-items: center; gap: 7px; }
.transport-buttons { justify-content: center; }
.round-play { border-radius: 50%; background: var(--accent); color: #201830; width: 39px; height: 39px; display: grid; flex-shrink: 0; place-items: center; }
.round-play svg { width: 18px; height: 18px; }
.progress { color: var(--muted); display: grid; grid-template-columns: 33px minmax(0,1fr) 33px; gap: 7px; text-align: center; align-items: center; font-size: 10px; font-variant-numeric: tabular-nums; }
input[type=range] { appearance: none; width: 100%; min-width: 0; accent-color: var(--accent); height: 14px; margin: 0; background: transparent; cursor: pointer; }
input[type=range]::-webkit-slider-runnable-track { height: 3px; border-radius: 6px; background: linear-gradient(to right, var(--accent) var(--fill, 0%), #4a4b60 var(--fill, 0%)); }
input[type=range]::-webkit-slider-thumb { appearance: none; width: 11px; height: 11px; border-radius: 50%; background: var(--accent); margin-top: -4px; }
input[type=range]::-moz-range-track { height: 3px; border-radius: 6px; background: #4a4b60; }
input[type=range]::-moz-range-progress { height: 3px; border-radius: 6px; background: var(--accent); }
input[type=range]::-moz-range-thumb { width: 11px; height: 11px; border-radius: 50%; border: 0; background: var(--accent); }
.player-side { justify-content: flex-end; }
.volume { max-width: 120px; }
.volume > input { width: 73px; }
dialog { width: min(460px, calc(100vw - 24px)); max-height: min(680px, calc(100dvh - 30px)); color: var(--ink); background: #222436; border: 1px solid #535571; border-radius: 15px; padding: 17px; }
dialog::backdrop { background: #0c0d17b8; backdrop-filter: blur(4px); }
.dialog-head { margin-bottom: 13px; }
.dialog-head h2 { font-size: 20px; }
.panel-image, .panel-fallback { max-width: 265px; width: 100%; margin: 0 auto 13px; aspect-ratio: 1; object-fit: cover; border-radius: 11px; }
.panel-caption { text-align: center; margin-bottom: 14px; }
.panel-caption small { color: var(--muted); display: block; margin-top: 3px; }
.panel-actions { display: flex; align-items: center; justify-content: center; gap: 7px; }
.queue-list { list-style: none; padding: 0; margin: 0; }
.queue-item { display: flex; align-items: center; text-align: left; gap: 9px; min-height: 55px; border-radius: 7px; width: 100%; padding: 6px; }
.queue-item:hover, .queue-item[aria-current="true"] { background: #2f3049; }
.queue-item img, .queue-item .file-thumb { width: 35px; height: 35px; border-radius: 5px; object-fit: cover; }
.queue-item small { color: var(--muted); display: block; }
.feedback { position: fixed; right: 15px; bottom: 108px; z-index: 12; color: var(--ink); background: #2b2944; border: 1px solid #675b8a; padding: 10px 13px; border-radius: 8px; max-width: calc(100% - 30px); font-size: 12px; }
@media (max-width: 1150px) {
  :host { --rail-width: 185px; --now-width: 243px; }
  .rail { padding-left: 12px; padding-right: 12px; }
  main { padding-inline: 21px; }
  .now { padding-inline: 15px; }
}
@media (max-width: 960px) {
  .workspace { grid-template-areas: var(--tablet-areas); grid-template-columns: var(--tablet-columns); }
  .now { display: none; }
  .hero h1 { font-size: clamp(48px, 8vw, 77px); }
}
@media (max-width: 640px) {
  :host { --mobile-nav-height: calc(52px + env(safe-area-inset-bottom)); }
  .workspace { display: block; min-height: calc(100dvh - 67px - var(--mobile-nav-height)); }
  .rail { display: none; }
  main { padding: 0 14px 19px; }
  .mobile-logo { display: flex; padding: 0; gap: 7px; font-size: 13px; }
  .mobile-logo .logo { width: 29px; height: 29px; border-radius: 8px; }
  .mobile-logo .logo svg { width: 19px; height: 19px; }
  .topbar { min-height: 62px; gap: 9px; }
  .search { height: 35px; gap: 7px; padding-inline: 8px; }
  .search input { font-size: 11px; }
  .search kbd { display: none; }
  .hero { border-radius: 13px; min-height: 282px; }
  .hero-content { padding: 21px 17px; }
  .hero h1 { font-size: clamp(39px, 11vw, 62px); }
  .hero p { font-size: 12px; max-width: 235px; }
  .hero-actions { margin-top: 16px; }
  .tracks { margin-top: 18px; }
  .section-header { align-items: flex-start; margin-bottom: 9px; gap: 7px; }
  .section-header h2 { font-size: 20px; }
  .filters { width: 100%; }
  .table-head, .track { grid-template-columns: 18px minmax(0,1fr) 32px 31px; column-gap: 5px; padding-inline: 4px; }
  .table-head > :nth-child(3), .track > .genre { display: none; }
  .track { min-height: 54px; }
  .player { bottom: var(--mobile-nav-height); grid-template-columns: minmax(0,1fr) auto; gap: 7px; padding: 6px 13px; min-height: 67px; }
  .transport { display: flex; flex-direction: column; gap: 2px; }
  .transport-buttons { gap: 1px; }
  .round-play { width: 34px; height: 34px; }
  .transport-buttons .icon { width: 32px; height: 32px; }
  .shuffle, .repeat, .player-side { display: none; }
  .progress { position: absolute; inset: auto 13px -2px; display: block; height: 13px; }
  .progress span { display: none; }
  .progress input { height: 10px; }
  .current img, #mini-fallback { width: 38px; height: 38px; }
  .mobile-nav { display: flex; position: sticky; bottom: 0; z-index: 5; background: #161824; height: var(--mobile-nav-height); border-top: 1px solid var(--border); padding: 2px 6px env(safe-area-inset-bottom); }
  .mobile-nav .nav-link { flex-direction: column; justify-content: center; align-items: center; gap: 1px; padding: 2px 3px; font-size: 10px; }
  .mobile-nav .nav-link svg { width: 16px; height: 16px; }
  .feedback { bottom: 126px; }
}
@media (prefers-reduced-motion: no-preference) {
  button { transition: background-color .16s ease, color .16s ease; }
}

/* Authored layout and visual tokens. */
:host { --rail-width: 220px; --now-width: 286px; --xny-ui-gap: 18px; --xny-ui-radius: 12px; }
:host::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: var(--xny-ui-texture, none) center top / 600px auto repeat;
  opacity: var(--xny-ui-texture-opacity, 0); }
.rail { grid-area: rail; }
main { grid-area: main; display: flex; flex-direction: column; }
.now { grid-area: now; }
main { padding-inline: var(--xny-ui-gap); }
.hero { border-radius: var(--xny-ui-radius); flex-shrink: 0; }
.hero-actions, .filters { gap: max(4px, calc(var(--xny-ui-gap) * .45)); }
.tracks { margin-block: calc(var(--xny-ui-gap) * 1.25) 0; }
.track, .nav-link, .primary, .ghost, .search, .now-art, dialog { border-radius: var(--xny-ui-radius); }
.workspace[data-feature="after-tracks"] .hero { order: 2; margin-top: var(--xny-ui-gap); }
.topbar[data-search="center"] .search { margin-inline: auto; }
.topbar[data-search="end"] .search { margin-inline-start: auto; }
.transport-buttons[data-alignment="start"] { justify-content: flex-start; }
.transport-buttons[data-alignment="end"] { justify-content: flex-end; }
.player[data-edge="top"] { top: 0; bottom: auto; border-top: 0; border-bottom: 1px solid var(--border); }
:host([data-player-edge="top"]) .workspace { min-height: calc(100dvh - 100px); }
:host([data-appearance="1"]) { color-scheme: light; --bg: #f0eff7; --rail: #e7e5f1; --panel: #e9e7f2;
  --border: #c3bdd3; --ink: #242135; --muted: #555168; --quiet: #5b556d; }
:host([data-appearance="1"]) :is(.hero, .hero-actions, .hero p, .hero h1) { color: #f4f2fb; }
:host([data-appearance="1"]) .logo { color: white; }
:host([data-appearance="1"]) .primary { color: white; }
:host([data-appearance="1"]) .round-play { color: white; }
:host([data-appearance="1"]) :is(.search, .track.is-current, .nav-link[aria-current="page"], .player, dialog,
  .next-preview button, .filter[aria-pressed="true"], .track:hover, .nav-link:hover, .genre, .queue-item:hover) {
  background: #e0dcef; color: var(--ink); }
:host([data-appearance="1"]) :is(.icon, .search input::placeholder, .genre) { color: var(--muted); }
@media (max-width: 1150px) {
  :host { --rail-width: 185px; --now-width: 243px; }
}
@media (max-width: 640px) {
  main { padding-inline: min(14px, var(--xny-ui-gap)); }
  :host([data-player-edge="top"]) .workspace { min-height: calc(100dvh - 67px - var(--mobile-nav-height)); }
  .top-queue[data-desktop-hidden="true"] { display: inline-grid !important; }
}
`;
