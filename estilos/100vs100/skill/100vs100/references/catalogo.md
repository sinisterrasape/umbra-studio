# Catálogo de IDs del motor (v2.8)

Generado desde `template/src` (types.ts, Icons.tsx, Kid.tsx). Consúltalo en vez de leer los archivos grandes del motor;
para ver cómo se dibuja algo concreto, `grep -n '"<id>"' template/src/three/props.tsx` y lee solo ese bloque.

## Decorados (`SetId`, `scene.set`) · 34

`fire` · `beach` · `meeting` · `hut` · `board` · `checklist` · `ship` · `cliff` · `build` · `field` · `jungle` · `river` · `cave` · `lookout` · `village` · `garden` · `rocks` · `wreck` · `classroom` · `kitchen` · `clinic` · `dock` · `workshop` · `street` · `quarry` · `powerhouse` · `palace` · `assembly` · `market` · `paddy` · `camp` · `pasture` · `bank` · `gorge`

## Poses (`Pose`) · 24

`stand` · `talk` · `point` · `carry` · `lie` · `sit` · `work` · `shake` · `climb` · `cheer` · `hold` · `walk` · `deny` · `fish` · `chop` · `hammer` · `eat` · `fight` · `protest` · `sick` · `dead` · `sleep` · `crouch` · `throw`

## Objetos en la mano (`PropId`, `cast[].prop`) · 52

`coconut` · `spear` · `axe` · `hammer` · `fish` · `torch` · `sign` · `book` · `rod` · `basket` · `log` · `stone` · `bowl` · `shovel` · `flag` · `saw` · `plank` · `baby` · `bottle` · `seed` · `phone` · `charger` · `mug` · `rope` · `flask` · `wrench` · `cable` · `stetho` · `thermo` · `clipboard` · `pot` · `ballot` · `scroll` · `shell` · `fan` · `whip` · `hoe` · `crook` · `coil` · `chalk` · `beans` · `hook` · `coa` · `bread` · `briefcase` · `cash` · `card` · `watch` · `voucher` · `coin` · `blueprint` · `dumbbell`

## Objetos de escena (`SceneObjId`, `scene.props[].id`) · 91

`grave` · `tent` · `crate` · `fishpile` · `cocopile` · `woodpile` · `rockpile` · `campfire` · `well` · `crop` · `banner` · `cradle` · `bed` · `table` · `tower` · `house` · `wall` · `flagpole` · `barrel` · `boat` · `phone` · `palm` · `lamp` · `lampOff` · `pole` · `poleDown` · `stove` · `latrine` · `antenna` · `filter` · `fusebox` · `rubble` · `stonehouse` · `woodhut` · `herbs` · `jars` · `coffeepot` · `blocks` · `stakes` · `pipe` · `generator` · `sickbed` · `alarm` · `crossflag` · `ballotbox` · `throne` · `granary` · `podium` · `canoe` · `shellpile` · `quarantine` · `goat` · `wheelbarrow` · `pulley` · `brickmold` · `bricks` · `stall` · `dynamo` · `noria` · `rice` · `chalkpc` · `rulesboard` · `supplies` · `window` · `coa` · `relic` · `yucapile` · `breadpile` · `hammock` · `fort` · `deadtree` · `sacks` · `ashpile` · `cashpile` · `cashfire` · `cashcase` · `safe` · `bankdesk` · `voucherpile` · `coinbowl` · `pricesign` · `salesign` · `boulder` · `lever` · `drafttable` · `weightrack` · `seawall` · `fishtrap` · `blueprint` · `solar` · `solarDown`

## Paneles (`FxKind`, `beat.fx`) · 26

`dinner` · `fish3` · `raft` · `tide` · `fishLost` · `deadPhone` · `babyNames` · `school` · `workers` · `buttons` · `score` · `arrivals` · `counter` · `bars` · `filter` · `fuse` · `quiz` · `ration` · `vote` · `compare` · `palaceShip` · `checks` · `sequence` · `power` · `work` · `cheque`

## Vistas del mapa (`View`) · 9

`both` · `A` · `B` · `A-camp` · `B-beach` · `B-hill` · `A-meet` · `B-camp` · `sky`

## Clima (`Weather`) · 5

`sun` · `dusk` · `storm` · `night` · `ash`

## Iconos (`IconName`, chips y paneles) · 81

`fire` · `people` · `vote` · `crown` · `fish` · `plate` · `swap` · `trophy` · `down` · `palm` · `boat` · `wave` · `stone` · `radio` · `ruler` · `log` · `warning` · `storm` · `mountain` · `list` · `check` · `pencil` · `hand` · `x` · `clock` · `dizzy` · `hide` · `lock` · `phone` · `nosignal` · `baby` · `school` · `hammer` · `grave` · `house` · `heart` · `coffee` · `drop` · `fever` · `bulb` · `bolt` · `cross` · `bug` · `sleep` · `filter` · `pill` · `exit` · `anchor` · `gear` · `stetho` · `button` · `plant` · `torch` · `brick` · `wood` · `palace` · `shield` · `shell` · `scroll` · `meeting` · `skull` · `well` · `granary` · `coa` · `volcano` · `hammock` · `sword` · `ship` · `chain` · `money` · `bank` · `card` · `voucher` · `up` · `briefcase` · `book` · `brain` · `muscle` · `bridge` · `lever` · `blueprint`

## Aspecto del personaje (`KidLook`, cast.ts) · 40

`shirt` · `pants` · `hair` · `skin` · `long` · `glasses` · `height` · `build` · `hairStyle` · `beard` · `pattern` · `pattern2` · `hood` · `shoes` · `flare` · `bag` · `sidePart` · `collar` · `mustache` · `helmet` · `cap` · `coat` · `stetho` · `vest` · `mask` · `crown` · `cape` · `sash` · `guard` · `hat` · `apron` · `toolbelt` · `suit` · `tie` · `patches` · `shades` · `goldChain` · `muscles` · `headband` · `pens`

## Novedades v2.8 (Exp 010)

- `gorge`: barranco con río al fondo y puente hacia el fondo del plano; `hull` (0..1) = tablones puestos, `broken` = partido por la mitad. Isla A: puente de celosía (triángulos); isla B: troncos y cuerda. Cámara alta para ver el hueco; quita figurantes (`crowd`) en los planos del puente roto.
- Mapa (`TownState`): `bridge` (puente sobre el río), `bridgeDown` (mitades caídas al agua), `seawall` (muro en la costa sur).
