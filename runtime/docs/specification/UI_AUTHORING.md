# Interface authoring and audio libraries

VAY 0.9 adds five instructions. Their IDs are 85–89. Source, binary and model forms retain IDs from earlier releases. Model vocabulary 9 supports these declarations.

## Visual tokens

`Ux{gap,radius,texture,opacity}` sets spacing and corner radius in CSS pixels from 0 to 48. A local image address supplies an interface texture; use the empty string for a plain surface. Opacity is an integer from 0 to 100. Place one declaration at the top level, before an audio library. In ordinary standalone screens it applies to the background, groups, adaptive grid, navigation gaps and the corners of panels, images, players and buttons. In audio libraries it applies to the background, control groups, surface spacing and corners. `Th` selects the accent palette and visual appearance. `Tf` addresses a font file.

## Audio library

```xny
@A.
A{"record-room"}
Th{27,1,1,2}
Ux{24,14,"assets/grain.webp",12}
Mu{"Record Room","Evening Session","A small listening library.","assets/cover.webp"}
Px{"library","right"}
Px{"player","top"}
Pc{"previous,play,next,shuffle,repeat"}
Tr{"assets/take-one.mp3","Take One","Studio","Ambient","assets/cover.webp"}
```

`Mu{brand,release,description,hero}` opens an audio-library program. The brand and release title are required; the hero image is optional. Before `Mu`, use identity, locale, theme, typography and visual-token declarations. Follow it with placement, playback order and one or more tracks.

`Tr{audio,title,artist,genre,cover}` adds an audio file. The file path is unique within the program. Title, artist and genre are required. The cover is optional. Audio, covers and textures resolve beside the source under `assets/`. The compiler validates signatures and embeds the inputs. The existing per-file and total size limits apply.

`Px{region,position}` sets the position of a named region. Each region may appear once.

| Region | Positions |
| --- | --- |
| `library`, `now-playing` | `left`, `right` |
| `player` | `top`, `bottom` |
| `search`, `controls` | `start`, `center`, `end` |
| `queue` | `header`, `player`, `both` |
| `feature` | `before-tracks`, `after-tracks` |

`Pc{order}` sets the DOM and keyboard order of the playback controls. Supply a comma-separated permutation of `shuffle,previous,play,next,repeat`. On narrow screens the library moves to a bottom navigation bar. The now-playing panel opens from the track information in the compact player. The queue stays reachable in the mobile header.

The web runtime provides a responsive release view, search by title, artist and genre, a queue, playback shortcuts, sound controls and favorites. A web origin or gallery storage adapter stores favorites for included tracks and the volume. Local audio imports stay in the active page session. Local import depends on the browser being able to decode the media. Native packaging for audio libraries is outside this version.
