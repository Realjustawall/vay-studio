# Composable audio deck

VAY 0.17 adds a template-independent track declaration and a browser module for wiring authored controls.

```xny
@A.
Cn{}Yj{"./listen.vays"}
Ad{"assets/cue.mp3","Cue","Artist","Ambient","assets/cover.webp"}
Bu{"play","Play"}Fd{"range","seek","Playback position","0"}
Ot{"tracks","Track results"}
```

```text
!vay
use mountDeck from deck
aw mountDeck()
```

Ad has opcode 109. Its operands are a local audio file, title, artist, genre and optional local artwork. The compiler checks the file format and packages the catalog and assets. Ad uses the web audio-deck capability, and works without the Mu audio layout. Vocabulary 17 preserves earlier IDs and the binary format.

The mount function binds controls by semantic element name. To use different names, pass a mapping such as `mountDeck({play:"transport-toggle"})`. Controls and outlets are optional. Runtime screens are authored in .vay and .vayc.

| Purpose | Semantic names |
| --- | --- |
| Browsing | all, favorites, history, search, view-title, track-count, tracks |
| Queue | queue, queue-kind |
| Transport | play-session, play, previous, next, seek, elapsed, length, now-title, now-artist, shuffle, repeat, mute, volume, save-now |
| Playlists | playlists, playlist-choice, playlist-name, create-list, rename-list, delete-list |
| Import and feedback | import-files, status, dialog-status |

Use a range input for seek and volume and a text input for search and playlist-name. Add an outlet for playlists, playlist-choice, tracks and queue. Playlist-choice renders a target selector used by Add, Rename and Delete. Queue items inserted manually take precedence over the current library or playlist order. Repeat has off, one and all modes. Browser Media Session controls are set where available.

Preferences include favorites, recent plays, volume and saved playlist membership for bundled tracks. Imported files are session-scoped, with up to 64 imports, 64 MiB per file and 256 MiB in total. Decoding depends on installed browser codecs. Catalog assets remain subject to the compiler's regular asset limits. There is one mounted deck per app and all media comes from bundled or user-selected files.

In 0.18, Ak mounts the standard deck on web and Android directly, without a companion script. Bundled tracks restore their last saved playback position without starting automatically. [Named icons and Android audio decks](ICON_COMPONENTS.md)

Version 0.18.1 synchronizes multiple instances of the same transport control within one mounted deck. A dock and its expanded player can share play, previous, next, shuffle, repeat, seek, elapsed, length, volume, mute and save-now. Add named now-cover outlets for the current artwork and a now-genre element for its genre. The canvas exposes data-deck-playing and seek and volume inputs expose the --deck-level style variable as a percentage. Queue titles can be activated to play the selected track.
