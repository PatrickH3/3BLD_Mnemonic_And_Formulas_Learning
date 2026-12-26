# Промпти для генерації колажів 2×2 — Літера `А` (`UBL`)

18 колажів для всіх пар літери **`А`** (`UBL`), у єдиному стилі, підготовлених для нарізання скриптом `scripts/slice_collage.py`.

## Глобальні правила стилю та сітки

- **Співвідношення сторін:** `1:1` (квадрат, рекомендовано `1024×1024` або вище).
- **Сітка:** рівний поділ **2×2 (50%×50%)** із чіткими тонкими світло-сірими роздільними лініями (`#D1D5DB`), без заокруглених рамок по краях, щоб `slice_collage.py` точно різав по центру.
- **Порядок слотів:**
  - `верх-ліво` = **slot 1** (`_1.webp`)
  - `верх-право` = **slot 2** (`_2.webp`)
  - `низ-ліво` = **slot 3** (`_3.webp`)
  - `низ-право` = **slot 4** (`_4.webp`, персонаж/постать)
- **Єдиний фон:** однорідний теплий світлий (`#F8F9FA`), без градієнтів, шуму й складних сцен.
- **Стиль ілюстрації:** чисті сучасні стилізовані іконки/векторні ілюстрації з чітким контуром, насиченими але гармонійними кольорами, легким м'яким об'ємом (flat-to-soft 2D icon art), добре читабельні навіть у маленькому розмірі на екрані телефона.
- **ЗАБОРОНЕНО:** жодного тексту, жодних літер, цифр, підписів, водяних знаків чи логотипів усередині зображення!

## Як називати збережені файли

Зберігайте завантажені колажі під ASCII-назвами `UBL_<S2>.png` (наприклад, `UBL_UBR.png`), після чого на Етапі 3 проженемо їх командою:

```bash
python3 scripts/slice_collage.py raw/UBL_UBR.png UBL_UBR --save-collage --trim-px 4
```

Результати потраплять у:
- `public/images/collages/UBL/{slug}.webp`
- `public/images/UBL/{slug}_1.webp` … `_4.webp`

## Базовий суфікс (уже вбудований у кожен промпт нижче)

> `square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single object per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive visual style, high readability at small mobile size, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO signatures, NO watermarks, NO rounded outer borders`

---

## 1. `АГ` — `UBL_UBR`
- **Слоти:** 1) `агат`, 2) `агент`, 3) `ангар`, 4) `Агата Крісті` — *письменниця (детективи)*
- **Авторське право (слот 4):** ⚠️ Реальна особа / іміджеві права (історична письменниця, 1890–1976). Для безпеки використано стилізовану алюзію детективної письменниці 1930-х.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a polished banded agate gemstone cross-section showing swirling teal, amber, and cream concentric rings.
Top-right: a classic stylized secret agent wearing sunglasses, a sharp dark suit, and a tilted fedora hat holding a compact magnifying gadget.
Bottom-left: an arched corrugated metal airplane hangar with wide sliding doors open, showing the silhouette of a small propeller plane inside.
Bottom-right: a stylized 1930s mystery novelist woman portrait with neatly waved gray hair, pearl necklace, dark vintage dress, holding a fountain pen and magnifying glass.
```

## 2. `АД` — `UBL_BUR`
- **Слоти:** 1) `Адам`, 2) `адмірал`, 3) `авокадо`, 4) `Аладін` — *казка / Disney*
- **Авторське право (слот 4):** ⚠️ Образ Disney захищений. Використано традиційний фольклорний образ із «Тисячі й однієї ночі» (безпечна заміна).
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a stylized biblical first man bust with simple brown hair, warm calm expression, holding a crisp red apple with a green leaf.
Top-right: a naval admiral bust wearing a crisp white peaked cap with golden anchor emblem shape (no text), navy uniform jacket with thick gold shoulder epaulets and brass buttons.
Bottom-left: a fresh halved avocado showing smooth bright green flesh, dark bumpy skin, and a round glossy brown pit in the center.
Bottom-right: a folklore young Arabian street hero wearing a colorful turban with a small feather and an embroidered vest, rubbing an ornate antique golden oil lamp with a wisp of glowing smoke.
```

## 3. `АЕ` — `UBL_RUB`
- **Слоти:** 1) `аптека`, 2) `альпеншток`, 3) `акварель`, 4) `Антуан де Сент-Екзюпері` — *автор «Маленького принца»*
- **Авторське право (слот 4):** ✅ Історичний образ пілота-письменника (1900–1944), стилізований портрет безпечний.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a friendly pharmacy icon featuring a bold emerald green medical cross behind a white ceramic mortar and pestle with colorful capsules beside it (no text or words).
Top-right: a classic wooden mountaineering alpenstock hiking staff with a curved steel tip spike, leather wrist strap, and small metal decorative badges (blank, no text).
Bottom-left: an open metal watercolor paint palette with vibrant pigment pans and a wooden paintbrush dipping into blue paint with colorful splashes.
Bottom-right: a stylized 1930s French aviator writer portrait wearing a leather flying helmet, brass aviator goggles pushed up, a fluttering yellow scarf, with a tiny golden star and rose nearby.
```

## 4. `АІ` — `UBL_DFL`
- **Слоти:** 1) `авіатор`, 2) `алігатор`, 3) `архів`, 4) `Аліса` — *Аліса в Дивокраї*
- **Авторське право (слот 4):** ✅ Оригінальна книга Льюїса Керрола (1865) — суспільне надбання. ⚠️ Уникати впізнаваної зовнішності з мультфільму Disney.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a cheerful stylized vintage aviator pilot portrait wearing a brown leather flight cap, goggles, shearling collar jacket, and white flying scarf.
Top-right: a cute stylized green alligator shown from a slight side angle with a wide snout, ridged back, and visible teeth, friendly crisp icon look.
Bottom-left: a stack of tidy beige archival file boxes and bound folders inside a metallic filing drawer cabinet (completely blank labels, no text).
Bottom-right: a classic Victorian book-illustration inspired young girl in a sage-blue pinafore dress with a black headband, holding a golden antique pocket watch beside a small brass key.
```

## 5. `АК` — `UBL_UFL`
- **Слоти:** 1) `акула`, 2) `акваріум`, 3) `акордеон`, 4) `Акіра Куросава` — *режисер («Ран»)*
- **Авторське право (слот 4):** ⚠️ Реальна особа (режисер, 1910–1998). Використано стилізовану алюзію класичного японського кінорежисера.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a dynamic sleek blue-gray shark swimming diagonally with prominent dorsal fin, crisp white belly, and tiny bubbles.
Top-right: a glowing rectangular glass aquarium tank filled with clear blue water, two bright orange fish, green aquatic plants, and small pebbles.
Bottom-left: a red and cream button accordion slightly opened to show its pleated black-and-white bellows and silver grille.
Bottom-right: a stylized portrait of a distinguished elderly Japanese film director wearing round dark sunglasses, a wide-brimmed bucket sun hat, holding a wooden movie clapperboard (blank, no text).
```

## 6. `АЛ` — `UBL_FUL`
- **Слоти:** 1) `алмаз`, 2) `апельсин`, 3) `альпака`, 4) `Албус Дамблдор` — *Гаррі Поттер*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Warner Bros. / J.K. Rowling). Дано безпечну стилізовану алюзію мудрого верховного чарівника.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a brilliant faceted diamond gemstone with sparkling icy-blue and white reflections and clean sharp edges.
Top-right: a bright ripe orange citrus fruit paired with a sliced orange half beside it and two glossy green leaves.
Bottom-left: a fluffy cream-colored alpaca standing in profile with a long neck, tiny ears, cute gentle face, and thick woolly coat.
Bottom-right: a stylized wise elderly grand wizard portrait (original fantasy allusion) with a very long flowing silver beard, half-moon spectacles, deep purple starry robes, and a glowing wooden wand.
```

## 7. `АМ` — `UBL_LUF`
- **Слоти:** 1) `аметист`, 2) `амфора`, 3) `автомобіль`, 4) `Амелі` — *фільм «Амелі»*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (фільм *Le Fabuleux Destin d'Amélie Poulain*). Дано стилізовану алюзію парижанки з ретро-фотокабіни.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a dramatic cluster of hexagonal deep violet and lavender amethyst crystals growing from a dark gray rock base.
Top-right: a classic ancient Greek terracotta amphora vase with a slender neck, two symmetrical curved handles, and simple geometric black band pattern.
Bottom-left: a cheerful rounded red compact car seen in three-quarter view with glossy windows, bright headlights, and dark tires.
Bottom-right: a stylized portrait of a whimsical young Parisian woman (original allusion) with a glossy dark short bob haircut and straight bangs, wearing a red cardigan and holding a silver spoon over a golden creme brulee dish.
```

## 8. `АН` — `UBL_DBL`
- **Слоти:** 1) `ананас`, 2) `антена`, 3) `антилопа`, 4) `Анакін Скайвокер` — *Зоряні війни*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Star Wars / Lucasfilm / Disney). Дано безпечну стилізовану алюзію космічного лицаря.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a whole ripe golden pineapple with crisp diamond-patterned rind and a lush spiked crown of green leaves.
Top-right: a sleek white satellite dish antenna mounted on a compact pole with subtle curved blue signal arcs radiating outward.
Bottom-left: a graceful tan savanna antelope leaping cleanly in side profile with long slender legs and curved ringed horns.
Bottom-right: a stylized sci-fi hooded warrior portrait (original allusion) with tousled brown hair, determined eyes, dark layered tunic robes, holding a glowing bright blue plasma energy sword hilt.
```

## 9. `АО` — `UBL_LDB`
- **Слоти:** 1) `абрикос`, 2) `автобус`, 3) `астроном`, 4) `Арагорн` — *Володар перснів*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Tolkien Estate / New Line Cinema). Дано безпечну стилізовану алюзію північного слідопита-короля.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a velvety golden-orange apricot fruit with a soft rosy blush beside a halved apricot showing its brown almond-shaped pit and a green leaf.
Top-right: a friendly yellow-and-teal modern city transit bus in three-quarter view with large windows and clean geometric shape (no text or route numbers).
Bottom-left: a stylized astronomer looking upward through a gleaming brass tripod telescope beside tiny twinkling yellow stars and a crescent moon.
Bottom-right: a stylized rugged fantasy ranger king portrait (original allusion) with shoulder-length dark hair, short beard, weathered forest-green hooded cloak, leather armor, and a gleaming steel broadsword.
```

## 10. `АП` — `UBL_BDL`
- **Слоти:** 1) `апарат`, 2) `апетит`, 3) `апорт`, 4) `Аполлон` — *грецький бог сонця і мистецтв*
- **Авторське право (слот 4):** ✅ Антична міфологія (суспільне надбання).
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a classic retro silver-and-black photo camera apparatus with a prominent round glass lens, shutter button, and viewfinder.
Top-right: a charming steaming white plate topped with delicious food under a lifted silver cloche dome with a fork, knife, and happy aroma curls symbolizing appetite.
Bottom-left: a happy energetic golden dog running and proudly fetching a bright orange stick or tennis ball in its mouth (fetch game).
Bottom-right: a stylized ancient Greek sun god portrait with curly golden hair crowned by a laurel wreath, glowing sun rays halo behind his head, draped white toga, holding a small golden lyre.
```

## 11. `АР` — `UBL_DBR`
- **Слоти:** 1) `арфа`, 2) `арка`, 3) `артист`, 4) `Арнольд Шварценеггер` — *актор*
- **Авторське право (слот 4):** ⚠️ Реальна особа (іміджеві права). Дано безпечну стилізовану алюзію культуриста/героя екшену 1980-х.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: an ornate golden concert harp with curved carved pillar, wooden soundboard, and neatly spaced shimmering strings.
Top-right: a grand warm sandstone Roman stone arch monument with clean symmetrical masonry blocks and soft inner shadow.
Bottom-left: a cheerful stage performer artist silhouette holding a vintage silver microphone in one hand under a bright warm spotlight cone with tiny musical notes.
Bottom-right: a stylized muscular 1980s action hero portrait (original allusion) with broad shoulders, square jaw, dark short hair, black leather biker jacket, and reflective dark sunglasses.
```

## 12. `АС` — `UBL_BDR`
- **Слоти:** 1) `асфальт`, 2) `астероїд`, 3) `асистент`, 4) `Астерікс` — *комікси / фільм*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Les Éditions Albert René). Дано безпечну стилізовану алюзію маленького галльського воїна.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a neat isometric chunk of dark textured asphalt road surface with crisp white dashed lane marking and a small orange traffic cone on top.
Top-right: a dramatic cratered gray-brown rocky asteroid hurtling diagonally with a subtle glowing amber friction trail and tiny pebbles.
Bottom-left: a helpful smart office assistant character bust wearing glasses and a headset, holding a blank tablet and pen ready to assist.
Bottom-right: a stylized cheerful ancient Gaul warrior portrait (original allusion) with a big bright blond mustache, iron helmet adorned with two small white wings on the sides, red scarf, and a small corked potion flask.
```

## 13. `АТ` — `UBL_RDB`
- **Слоти:** 1) `атлет`, 2) `атлас`, 3) `атом`, 4) `Атос` — *Три мушкетери*
- **Авторське право (слот 4):** ✅ Оригінальний роман Олександра Дюма (1844) — суспільне надбання.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a dynamic stylized track-and-field athlete sprinter wearing a red-and-blue jersey running mid-stride toward the right.
Top-right: a thick open hardcover world atlas book showing colorful blue oceans and green/tan continents across two flat pages (no text or country names).
Bottom-left: a classic science atom symbol featuring a glowing coral-red nucleus sphere surrounded by three intersecting turquoise elliptical electron orbits with tiny dots.
Bottom-right: a noble 17th-century French musketeer portrait with a neatly trimmed beard and mustache, wide-brimmed feathered cavalier hat, deep blue tabard cloak, and a silver rapier sword hilt.
```

## 14. `АУ` — `UBL_DFR`
- **Слоти:** 1) `ампула`, 2) `аркуш`, 3) `акумулятор`, 4) `Алукард` — *Хеллсінг / Castlevania*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Kouta Hirano / Konami). Дано безпечну стилізовану алюзію готичного вампіра-мисливця.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a crystal-clear sealed glass medical ampoule tilted slightly, half-filled with sparkling pale turquoise liquid and subtle glossy reflections.
Top-right: a crisp single sheet of white paper with a neatly curled top-right corner and delicate light horizontal ruled lines (blank, no text).
Bottom-left: a sleek dark-gray rechargeable battery pack accumulator icon with a bright emerald charge bar and a bold golden lightning bolt symbol (no text).
Bottom-right: a stylized gothic vampire nobleman portrait (original allusion) with pale features, sharp eyes behind round amber-red tinted glasses, long flowing dark coat with a dramatic wide-brimmed crimson hat and high collar.
```

## 15. `АФ` — `UBL_RDF`
- **Слоти:** 1) `алфавіт`, 2) `амфібія`, 3) `африканець`, 4) `Афродіта` — *грецька богиня кохання*
- **Авторське право (слот 4):** ✅ Антична міфологія (суспільне надбання).
- **Примітка для слота 1 (`алфавіт`):** оскільки всередині зображення **не можна** розміщувати жодних літер, для слота 1 зображено різнокольорові дерев'яні кубики / мовні плитки з абстрактними символами-піктограмами або кольорову відкриту абетку з кольоровими смужками без читабельних літер.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a colorful stack of three wooden toy alphabet learning blocks painted red, blue, and yellow showing only simple geometric shapes (circle, triangle, star) instead of any letters or text.
Top-right: a vibrant emerald-green tree frog amphibian perched happily on a rounded green lily pad with bright amber eyes and cute webbed toes.
Bottom-left: a warm, dignified, respectful stylized bust portrait of a smiling African man wearing a vibrant patterned geometric scarf and cap in rich gold, emerald, and terracotta colors.
Bottom-right: a stylized ancient Greek goddess of love portrait with wavy golden-auburn hair adorned with a pink rose, flowing pastel peach drapery, emerging gently beside a pearlescent open scallop shell and tiny heart sparkle.
```

## 16. `АХ` — `UBL_FDR`
- **Слоти:** 1) `арахіс`, 2) `археолог`, 3) `архітектор`, 4) `Ахілл` — *Іліада / Троя*
- **Авторське право (слот 4):** ✅ Антична міфологія / «Іліада» (суспільне надбання).
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a pair of crisp tan textured peanut pods in shell—one whole and one cracked open revealing two warm roasted peanut kernels.
Top-right: a friendly stylized archaeologist wearing a khaki pith sun helmet and utility vest, carefully brushing sand off a partially buried ancient golden pottery artifact with a fine brush.
Bottom-left: a stylized architect wearing a white safety hard hat leaning over a rolled-up blue drafting blueprint sheet, holding a yellow triangular ruler and pencil (no text on blueprint).
Bottom-right: a heroic ancient Greek warrior portrait wearing a gleaming bronze Corinthian helmet topped with a bold flowing crimson horsehair crest, bronze chest armor, holding a round hoplite shield and wooden spear.
```

## 17. `АЧ` — `UBL_FDL`
- **Слоти:** 1) `аптечка`, 2) `анчоус`, 3) `арбалетчик`, 4) `Аль Пачіно` — *актор («Хрещений батько»)*
- **Авторське право (слот 4):** ⚠️ Реальна особа / захищена кінофраншиза (*The Godfather*). Дано безпечну стилізовану алюзію класичного італійського мафіозі-хрещеного.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a neat glossy white hard-shell first aid medical kit box with a sturdy carry handle and a bold red cross emblem in the center.
Top-right: three sleek shiny silver-blue little anchovy fish arranged neatly side-by-side over an opened metallic tin oval silhouette (blank tin, no text).
Bottom-left: a stylized medieval crossbowman archer bust wearing a steel kettle helmet and leather brigandine armor, aiming a compact wooden crossbow to the side.
Bottom-right: a stylized classic 1970s cinema mob boss portrait (original allusion) wearing a tailored dark pinstripe tuxedo suit, crisp white shirt, dark silk tie, and a single red rose pinned to the lapel.
```

## 18. `АШ` — `UBL_LDF`
- **Слоти:** 1) `афіша`, 2) `атташе`, 3) `автошкола`, 4) `Ашитака` — *Принцеса Мононоке (Міядзакі)*
- **Авторське право (слот 4):** ⚠️ Захищено авторським правом (Studio Ghibli). Дано безпечну стилізовану алюзію стародавнього лісового принца-лучника.
- **Промпт:**
```text
Create a square 1:1 2x2 grid collage divided strictly at exact 50% horizontal and 50% vertical center by thin clean light-gray straight divider lines, 4 equal square quadrants, clean stylized modern vector icon illustrations with crisp dark outlines and soft shading, centered single subject per quadrant with generous padding, uniform solid very light off-white background #F8F9FA, vibrant balanced colors, cohesive icon style, NO TEXT, NO letters, NO numbers, NO words, NO labels, NO watermarks.
Top-left: a framed theater poster board displaying a bold stylized golden spotlight, red stage curtains, and a star emblem silhouette (completely blank with NO text or letters).
Top-right: a crisp diplomatic attache portrait wearing a tailored navy suit, burgundy tie, holding a sleek dark leather briefcase with brass clasps and a tiny generic globe pin badge.
Bottom-left: a bright yellow-and-white driving school training car with a glowing blue roof training sign box (blank triangle shape, NO letters or text) driving neatly between two orange practice cones.
Bottom-right: a stylized ancient Japanese forest prince archer portrait (original allusion) wearing a deep indigo tunic, wide-brimmed straw traveling hat pushed back, red patterned scarf, carrying a tall wooden bow and arrow quiver.
```

---

## Чеклист перед передачею на Етап 3
- [ ] Усі 18 зображень мають співвідношення `1:1` і рівну сітку 2×2.
- [ ] Всередині жодного тайла немає тексту чи літер (особливо перевірити `АЕ`/`аптека`, `АП`/`апарат`, `АФ`/`алфавіт`, `АШ`/`афіша` і `автошкола`).
- [ ] Імена файлів збережено у форматі ASCII (`UBL_UBR.png` … `UBL_LDF.png`).
- [ ] Для персонажів під копірайтом (слоти `АД`, `АЛ`, `АМ`, `АН`, `АО`, `АР`, `АС`, `АУ`, `АЧ`, `АШ`, а також `АГ`, `АК`) перевірено, чи влаштовує стилізована алюзія.
