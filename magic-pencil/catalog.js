'use strict';
/* Everything a drawing can become: key|emoji|Hebrew name|behaviour|Quick, Draw! categories it is recognized from.
   Behaviour: walk, swim, fly (follow you), car, boat, air (you ride them), ball, float, top (stands still, you can stand on it), still.
   Things with no category can still be chosen by name. */
const CATALOG = `
dog|🐕|כלב|walk|dog
horse|🐎|סוס|car|horse
cow|🐄|פרה|walk|cow
pig|🐖|חזיר|walk|pig
sheep|🐑|כבשה|walk|sheep
rabbit|🐇|ארנב|walk|rabbit
mouse|🐁|עכבר|walk|mouse
elephant|🐘|פיל|car|elephant
giraffe|🦒|ג'ירפה|walk|giraffe
lion|🦁|אריה|walk|lion
tiger|🐅|נמר|walk|tiger
bear|🐻|דוב|walk|bear
panda|🐼|פנדה|walk|panda
monkey|🐒|קוף|walk|monkey
zebra|🦓|זברה|car|zebra
camel|🐫|גמל|car|camel
kangaroo|🦘|קנגורו|walk|kangaroo
rhino|🦏|קרנף|walk|rhinoceros
hedgehog|🦔|קיפוד|walk|hedgehog
squirrel|🐿️|סנאי|walk|squirrel
raccoon|🦝|דביבון|walk|raccoon
crocodile|🐊|תנין|walk|crocodile
snake|🐍|נחש|walk|snake
snail|🐌|חילזון|walk|snail
frog|🐸|צפרדע|walk|frog
turtle|🐢|צב|walk|sea turtle
spider|🕷️|עכביש|walk|spider
scorpion|🦂|עקרב|walk|scorpion
ant|🐜|נמלה|walk|ant
penguin|🐧|פינגווין|walk|penguin
dragon|🐉|דרקון|air|dragon
teddy|🧸|דובי|walk|teddy-bear
snowman|⛄|איש שלג|walk|snowman
bird|🐦|ציפור|fly|bird
duck|🦆|ברווז|swim|duck
swan|🦢|ברבור|swim|swan
owl|🦉|ינשוף|fly|owl
parrot|🦜|תוכי|fly|parrot
flamingo|🦩|פלמינגו|walk|flamingo
bat|🦇|עטלף|fly|bat
bee|🐝|דבורה|fly|bee
butterfly|🦋|פרפר|fly|butterfly
mosquito|🦟|יתוש|fly|mosquito
shark|🦈|כריש|swim|shark
whale|🐳|לווייתן|swim|whale
dolphin|🐬|דולפין|swim|dolphin
octopus|🐙|תמנון|swim|octopus
crab|🦀|סרטן|walk|crab
lobster|🦞|לובסטר|walk|lobster
mermaid|🧜‍♀️|בת ים|swim|mermaid
bus|🚌|אוטובוס|car|bus,school bus
truck|🚚|משאית|car|truck,pickup truck
van|🚐|מסחרית|car|van
firetruck|🚒|כבאית|car|firetruck
ambulance|🚑|אמבולנס|car|ambulance
police|🚓|ניידת משטרה|car|police car
tractor|🚜|טרקטור|car|tractor,bulldozer
bicycle|🚲|אופניים|car|bicycle
motorbike|🏍️|אופנוע|car|motorbike
train|🚂|רכבת|car|train
skateboard|🛹|סקייטבורד|car|skateboard
rollerskate|🛼|גלגיליות|car|rollerskates
helicopter|🚁|מסוק|air|helicopter
ufo|🛸|צלחת מעופפת|air|flying saucer
hotair|🎈|כדור פורח|air|hot air balloon
parachute|🪂|מצנח|air|parachute
sailboat|⛵|מפרשית|boat|sailboat
speedboat|🚤|סירת מנוע|boat|speedboat
ship|🚢|אונייה|boat|cruise ship,aircraft carrier
canoe|🛶|קאנו|boat|canoe
snorkel|🤿|ציוד צלילה|still|snorkel
castle|🏰|טירה|top|castle
church|⛪|כנסייה|top|church
hospital|🏥|בית חולים|top|hospital
skyscraper|🏢|גורד שחקים|top|skyscraper
lighthouse|🗼|מגדל|top|lighthouse,The Eiffel Tower
tent|⛺|אוהל|top|tent
bridge|🌉|גשר|top|bridge
mountain|⛰️|הר|top|mountain
rollercoaster|🎢|רכבת הרים|top|roller coaster
fire|🔥|מדורה|still|campfire
palm|🌴|דקל|top|palm tree
cactus|🌵|קקטוס|still|cactus
plant|🪴|עציץ|still|house plant
leaf|🍃|עלה|float|leaf
grass|🌿|עשב|still|grass,bush
mushroom|🍄|פטרייה|top|mushroom
moon|🌙|ירח|float|moon
star|⭐|כוכב|float|star
rainbow|🌈|קשת|float|rainbow
lightning|⚡|ברק|float|lightning
snowflake|❄️|פתית שלג|float|snowflake
rain|🌧️|גשם|float|rain
tornado|🌪️|טורנדו|walk|tornado
apple|🍎|תפוח|ball|apple
banana|🍌|בננה|still|banana
grapes|🍇|ענבים|still|grapes
pear|🍐|אגס|still|pear
pineapple|🍍|אננס|still|pineapple
strawberry|🍓|תות|still|strawberry
blueberry|🫐|אוכמניות|ball|blueberry,blackberry
watermelon|🍉|אבטיח|still|watermelon
carrot|🥕|גזר|still|carrot
broccoli|🥦|ברוקולי|still|broccoli
onion|🧅|בצל|ball|onion
potato|🥔|תפוח אדמה|ball|potato
peanut|🥜|בוטן|still|peanut
bread|🍞|לחם|still|bread
cookie|🍪|עוגייה|ball|cookie
donut|🍩|דונאט|ball|donut
cake|🎂|עוגה|top|birthday cake,cake
icecream|🍦|גלידה|still|ice cream
lollipop|🍭|סוכרייה על מקל|still|lollipop
hamburger|🍔|המבורגר|top|hamburger
hotdog|🌭|נקניקייה|still|hot dog
pizza|🍕|פיצה|still|pizza
sandwich|🥪|כריך|still|sandwich
steak|🥩|סטייק|still|steak
cup|☕|כוס|still|coffee cup,cup,mug
bottle|🍾|בקבוק|still|wine bottle
glass|🍷|גביע|still|wine glass
teapot|🫖|קומקום|still|teapot
fryingpan|🍳|מחבת|still|frying pan
fork|🍴|מזלג|still|fork
spoon|🥄|כף|still|spoon
knife|🔪|סכין|still|knife
basketball|🏀|כדורסל|ball|basketball
football|⚽|כדורגל|ball|soccer ball
baseball|⚾|כדור בייסבול|ball|baseball
tennis|🎾|טניס|ball|tennis racquet
dumbbell|🏋️|מרים משקולות|still|dumbbell
guitar|🎸|גיטרה|still|guitar
violin|🎻|כינור|still|violin,cello
piano|🎹|פסנתר|top|piano
drums|🥁|תופים|top|drums
trumpet|🎺|חצוצרה|still|trumpet,trombone
saxophone|🎷|סקסופון|still|saxophone
microphone|🎤|מיקרופון|still|microphone
headphones|🎧|אוזניות|still|headphones
radio|📻|רדיו|top|radio,stereo
tv|📺|טלוויזיה|top|television
computer|🖥️|מחשב|top|computer
laptop|💻|מחשב נייד|top|laptop
keyboard|⌨️|מקלדת|top|keyboard
phone|📱|טלפון|still|cell phone
telephone|☎️|טלפון ישן|still|telephone
camera|📷|מצלמה|still|camera
clock|🕒|שעון|ball|clock
alarm|⏰|שעון מעורר|still|alarm clock
watch|⌚|שעון יד|still|wristwatch
hourglass|⏳|שעון חול|still|hourglass
bulb|💡|נורה|float|light bulb
flashlight|🔦|פנס|still|flashlight
candle|🕯️|נר|still|candle
chair|🪑|כיסא|top|chair
couch|🛋️|ספה|top|couch
bed|🛏️|מיטה|top|bed
door|🚪|דלת|still|door
bathtub|🛁|אמבטיה|top|bathtub
toilet|🚽|אסלה|top|toilet
umbrella|☂️|מטרייה|air|umbrella
key|🔑|מפתח|still|key
hammer|🔨|פטיש|still|hammer
axe|🪓|גרזן|still|axe
saw|🪚|מסור|still|saw
screwdriver|🪛|מברג|still|screwdriver
scissors|✂️|מספריים|still|scissors
pencil|✏️|עיפרון|still|pencil
crayon|🖍️|צבע פנדה|still|crayon,marker
paintbrush|🖌️|מכחול|still|paintbrush
paperclip|📎|אטב|still|paper clip
book|📖|ספר|top|book
envelope|✉️|מעטפה|still|envelope
mailbox|📫|תיבת דואר|still|mailbox
calendar|📅|לוח שנה|still|calendar
calculator|🧮|חשבונייה|still|calculator
map|🗺️|מפה|still|map
compass|🧭|מצפן|ball|compass
backpack|🎒|תיק גב|still|backpack
suitcase|🧳|מזוודה|top|suitcase
purse|👜|תיק יד|still|purse
basket|🧺|סל|top|basket
bucket|🪣|דלי|still|bucket
broom|🧹|מטאטא|air|broom
shirt|👕|חולצה|still|t-shirt,sweater
pants|👖|מכנסיים|still|pants
shorts|🩳|מכנסיים קצרים|still|shorts
sock|🧦|גרביים|still|sock
shoe|👟|נעל|still|shoe
flipflop|🩴|כפכף|still|flip flops
hat|🎩|מגבעת|still|hat
crown|👑|כתר|still|crown
helmet|⛑️|קסדה|still|helmet
glasses|👓|משקפיים|still|eyeglasses
bowtie|🎀|פפיון|still|bowtie
necklace|📿|שרשרת|still|necklace
diamond|💎|יהלום|still|diamond
sword|🗡️|חרב|still|sword
skull|💀|גולגולת|ball|skull
face|😀|פרצוף|ball|smiley face,face
eye|👁️|עין|float|eye
ear|👂|אוזן|still|ear
nose|👃|אף|still|nose
mouth|👄|פה|still|mouth
tooth|🦷|שן|still|tooth
hand|✋|יד|still|hand
foot|🦶|כף רגל|still|foot,toe
brain|🧠|מוח|float|brain
feather|🪶|נוצה|float|feather
toothbrush|🪥|מברשת שיניים|still|toothbrush
bandage|🩹|פלסטר|still|bandage
syringe|💉|מזרק|still|syringe
stethoscope|🩺|סטטוסקופ|still|stethoscope
megaphone|📣|מגפון|still|megaphone
trafficlight|🚦|רמזור|still|traffic light
stopsign|🛑|תמרור עצור|still|stop sign
wheel|🛞|גלגל|ball|wheel
boomerang|🪃|בומרנג|fly|boomerang
fence|🚧|מחסום|top|fence
fan|🪭|מניפה|still|
rocket|🚀|חללית|air|
unicorn|🦄|חד קרן|car|
trex|🦖|דינוזאור|walk|
fox|🦊|שועל|walk|
wolf|🐺|זאב|walk|
chicken|🐔|תרנגולת|walk|
chick|🐥|אפרוח|walk|
hippo|🦛|היפופוטם|walk|
gorilla|🦍|גורילה|walk|
koala|🐨|קואלה|walk|
goat|🐐|עז|walk|
donkey|🫏|חמור|car|
deer|🦌|אייל|walk|
turkey|🦃|תרנגול הודו|walk|
peacock|🦚|טווס|walk|
eagle|🦅|נשר|fly|
ladybug|🐞|חיפושית|walk|
bug|🐛|זחל|walk|
jellyfish|🪼|מדוזה|swim|
squid|🦑|דיונון|swim|
seal|🦭|כלב ים|swim|
robot|🤖|רובוט|walk|
alien|👽|חייזר|walk|
ghost|👻|רוח רפאים|fly|
princess|👸|נסיכה|walk|
king|🤴|נסיך|walk|
superhero|🦸|גיבור על|fly|
wizard|🧙|קוסם|walk|
ninja|🥷|נינג'ה|walk|
pirate|🏴‍☠️|דגל פיראטים|still|
baby|👶|תינוק|walk|
woman|👩|אישה|walk|
boy|👦|ילד|walk|
girl|👧|ילדה|walk|
racecar|🏎️|מכונית מרוץ|car|
taxi|🚕|מונית|car|
scooter|🛴|קורקינט|car|
wheelchair|🦽|כיסא גלגלים|car|
trophy|🏆|גביע ניצחון|still|
medal|🥇|מדליה|still|
present|🎁|מתנה|top|
money|💰|כסף|still|
coin|🪙|מטבע|ball|
treasure|🧰|ארגז כלים|top|
bomb|💣|פצצה מצוירת|ball|
magnet|🧲|מגנט|still|
puzzle|🧩|פאזל|still|
dice|🎲|קובייה|ball|
console|🎮|שלט משחק|still|
balloons|🎉|קונפטי|float|
kite|🪁|עפיפון|air|
yoyo|🪀|יו-יו|ball|
target|🎯|מטרה|float|
bowling|🎳|באולינג|ball|
volleyball|🏐|כדורעף|ball|
bell|🔔|פעמון|still|
telescope|🔭|טלסקופ|still|
microscope|🔬|מיקרוסקופ|still|
flag|🚩|דגל|still|
mirror|🪞|מראה|still|
window|🪟|חלון|still|
factory|🏭|מפעל|top|
school|🏫|בית ספר|top|
shop|🏪|חנות|top|
stadium|🏟️|אצטדיון|top|
ferris|🎡|גלגל ענק|top|
carousel|🎠|קרוסלה|top|
fountain|⛲|מזרקה|top|
volcano|🌋|הר געש|top|
island|🏝️|אי|top|
earth|🌍|כדור הארץ|ball|
planet|🪐|כוכב לכת|float|
comet|☄️|כוכב שביט|fly|
wave|🌊|גל|still|
rose|🌹|ורד|still|
sunflower|🌻|חמנייה|still|
clover|🍀|תלתן|still|
christmas|🎄|אשוח|top|
lemon|🍋|לימון|ball|
orange|🍊|תפוז|ball|
peach|🍑|אפרסק|ball|
cherries|🍒|דובדבנים|still|
mango|🥭|מנגו|ball|
kiwi|🥝|קיווי|ball|
coconut|🥥|קוקוס|ball|
avocado|🥑|אבוקדו|still|
tomato|🍅|עגבנייה|ball|
eggplant|🍆|חציל|still|
cucumber|🥒|מלפפון|still|
corn|🌽|תירס|still|
pepper|🌶️|פלפל חריף|still|
garlic|🧄|שום|still|
egg|🥚|ביצה|ball|
cheese|🧀|גבינה|top|
fries|🍟|צ'יפס|still|
falafel|🥙|פלאפל בפיתה|still|
popcorn|🍿|פופקורן|still|
croissant|🥐|קרואסון|still|
pretzel|🥨|בייגלה|still|
waffle|🧇|וופל|still|
pancakes|🥞|פנקייקים|top|
pasta|🍝|פסטה|still|
soup|🍲|מרק|still|
sushi|🍣|סושי|still|
taco|🌮|טאקו|still|
chocolate|🍫|שוקולד|still|
candy|🍬|סוכרייה|still|
honey|🍯|דבש|still|
milk|🥛|חלב|still|
juice|🧃|מיץ|still|
soap|🧼|סבון|still|
sponge|🧽|ספוג|still|
shower|🚿|מקלחת|still|
toiletpaper|🧻|נייר טואלט|ball|
dress|👗|שמלה|still|
coat|🧥|מעיל|still|
boots|🥾|מגפיים|still|
cap|🧢|כובע מצחייה|still|
gloves|🧤|כפפות|still|
scarf|🧣|צעיף|still|
ring|💍|טבעת|still|
sunglasses|🕶️|משקפי שמש|still|
lock|🔒|מנעול|still|
wrench|🔧|מפתח ברגים|still|
gear|⚙️|גלגל שיניים|ball|
brick|🧱|לבנים|top|
rock|🪨|סלע|top|
wood|🪵|בול עץ|top|
battery|🔋|סוללה|still|
plug|🔌|תקע|still|
newspaper|📰|עיתון|still|
folder|📁|תיקייה|still|
ruler|📏|סרגל|still|
shield|🛡️|מגן|still|
bow|🏹|חץ וקשת|still|
wand|🪄|שרביט קסמים|still|
crystal|🔮|כדור בדולח|ball|
`;
// The fourteen things with a hand-made picture are recognized from these categories
const OWN = { ball: 'circle', car: 'car', plane: 'airplane', house: 'house,barn', tree: 'tree', ladder: 'ladder', flower: 'flower', sun: 'sun', cloud: 'cloud', fish: 'fish', cat: 'cat', heart: '', balloon: '', person: '' };
Object.assign(THINGS.car, { go: 'car' }); Object.assign(THINGS.plane, { go: 'air' }); Object.assign(THINGS.balloon, { go: 'balloon' });
for (const row of CATALOG.trim().split('\n')) {
  const [k, emoji, he, how] = row.split('|'), go = { car: 'car', boat: 'car', air: 'air' }[how];
  THINGS[k] = { he, emoji, go, ride: !!go, top: how === 'top', move: go ? 'drive' : how === 'top' ? 'still' : how };
}
THINGS.own = { he: 'הציור שלי', move: 'walk' }; // anything else: the drawing itself gets up and walks

/* ---------- emoji pictures, trimmed to their real edges ---------- */
const sprites = {};
function trimmed(text) {
  const c = document.createElement('canvas'), S = c.width = c.height = 220, x = c.getContext('2d', { willReadFrequently: true });
  x.font = '160px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, S / 2, S / 2);
  const d = x.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = 0, y1 = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { const px = (i >> 2) % S, py = (i >> 2) / S | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  if (x1 <= x0) return null;
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, -x0, -y0); return o;
}
let tofu;
// null when this device has no such emoji; the player's own drawing is shown then
function sprite(k) {
  if (k in sprites) return sprites[k];
  tofu ??= trimmed('\u{10FFFE}')?.toDataURL() || '-';
  const s = trimmed(THINGS[k].emoji);
  return sprites[k] = s && s.toDataURL() !== tofu ? s : null;
}
const own = picture;
picture = function (g, o, time) {
  const img = THINGS[o.k].emoji && sprite(o.k);
  if (img) { g.drawImage(img, -o.w / 2, -o.h, o.w, o.h); return; }
  if (!THINGS[o.k].emoji && o.k !== 'own') return own(g, o, time);
  const hop = o.move === 'still' ? 0 : Math.abs(Math.sin(time * .15)) * Math.min(6, Math.abs(o.vx || 0) * 3);
  for (const line of o.shape || []) {
    g.beginPath(); for (const [x, y] of line) g.lineTo(x * o.w / 100, y * o.h / 100 - hop);
    g.globalAlpha = .18; g.fillStyle = o.c; g.fill(); g.globalAlpha = 1; g.strokeStyle = o.c; g.lineWidth = 6; g.stroke();
  }
};

/* ---------- the small neural network ---------- */
let net;
function raster(strokes) { // the same 28x28 picture the network was trained on
  const c = document.createElement('canvas'); c.width = c.height = 28;
  const x = c.getContext('2d', { willReadFrequently: true }), all = strokes.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const lim = (a, f) => a.reduce((m, v) => f(m, v)), x0 = lim(xs, Math.min), x1 = lim(xs, Math.max), y0 = lim(ys, Math.min), y1 = lim(ys, Math.max);
  const k = 255 / (Math.max(x1 - x0, y1 - y0) || 1);
  x.scale(28 / 304, 28 / 304); x.translate(152, 152); x.scale(k, k); x.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  x.lineWidth = 16 / k; x.lineCap = x.lineJoin = 'round';
  for (const s of strokes) { x.beginPath(); s.forEach(p => x.lineTo(...p)); x.stroke(); }
  const d = x.getImageData(0, 0, 28, 28).data; return Float32Array.from({ length: 784 }, (_, i) => d[i * 4 + 3] / 255);
}
function think(a) {
  net ??= MODEL.layers.map(l => {
    const raw = Int8Array.from(atob(l.w), c => c.charCodeAt(0)), per = raw.length / l.s.length;
    return { w: Float32Array.from(raw, (v, i) => v * l.s[i / per | 0]), b: l.b, per };
  });
  let n = 28, ch = 1;
  for (const { w, b } of net.slice(0, 3)) {
    const out = b.length, h = n >> 1, next = new Float32Array(out * h * h);
    for (let o = 0; o < out; o++) {
      const map = new Float32Array(n * n).fill(b[o]);
      for (let c = 0; c < ch; c++) for (let q = 0; q < 9; q++) {
        const v = w[(o * ch + c) * 9 + q], dy = (q / 3 | 0) - 1, dx = q % 3 - 1;
        for (let y = Math.max(0, -dy); y < Math.min(n, n - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(n, n - dx); x++) map[y * n + x] += v * a[(c * n + y + dy) * n + x + dx];
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const i = (y * n + x) * 2; next[(o * h + y) * h + x] = Math.max(0, map[i], map[i + 1], map[i + n], map[i + n + 1]); }
    }
    a = next; n = h; ch = out;
  }
  const { w, b, per } = net[3];
  return b.map((v, o) => { for (let i = 0; i < per; i++) v += w[o * per + i] * a[i]; return v; });
}
// Every kind, best match first. Drawings the player has named before win when they are very close.
function recognize(strokes, learned = []) {
  const score = think(raster(strokes)), order = MODEL.keys.map((k, i) => [k, score[i]]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
  const c = cloudOf(strokes), known = learned.filter(l => THINGS[l.k]).map(l => [l.k, distance(c, l.c)]).sort((a, b) => a[1] - b[1])[0];
  return known && known[1] < .06 ? [known[0], ...order.filter(k => k !== known[0])] : order;
}
