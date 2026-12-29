# For the Unreal version

Scripts that the Unreal game loads beside the rules in `game/`. The browser game does not use them. Nothing here changes a rule file.

| File | What it does |
|---|---|
| `kitlink.js` | The Kit screen without a page: `kitState(who)` is all there is to show, `kitDo(who, what)` is everything the player can do |
| `kithud.js` | The Kit screen as the list of entries the Unreal game paints, and the mouse and keys on it. Loaded after `kitlink.js` |
| `fair.js` | Grenades, smoke and blasts to be drawn (`fairView`), and no hits on townspeople while they are not drawn (`FAIR.folk`) |
| `items.py` | Run with Blender: the pictures of `game/items-data.js` as .png files |

Tests, without Unreal: `node tools/unreal/kitlink.test.js`, `node tools/unreal/kithud.test.js`, `node tools/unreal/fair.test.js`.

## Putting them in

1. Load `kitlink.js`, `kithud.js` and `fair.js` after the rule files, evaluated together with them.
2. Paint one new kind of entry: `['i', name, x, y, w, h, turned]`, the picture `name` in that rectangle. With `turned` 1 it is given a quarter turn clockwise: it is drawn `h` wide and `w` high around the same middle, then turned.
3. While `kitIsOpen()`: paint `kitHud(W, H)` and nothing else, send the mouse to `kitMouse('down' | 'move' | 'up' | 'right' | 'wheel', x, y)` and the keys to `kitKey(c)`, show the mouse pointer, and keep both from the game. The game goes on, as in the browser.
4. `kitOpen(id)` opens it for one of the six, on foot and on the map. With a body or a cupboard being gone through (`F.loot`), it shows that on the right.
5. Add the fields of `fairView()` to what is sent out, and draw them.
6. Set `KH.bench = { may(who), open(who) }` to the screen where the parts of a rifle are changed. It then opens from the weapon slot.
