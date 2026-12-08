export type EmojiCategory = { id: string; label: string; icon: string; items: string[] };

const raw: Record<string, { label: string; icon: string; data: string }> = {
  smileys: {
    label: "Smileys",
    icon: "😀",
    data: "😀 lachen grinsen smile|😃 froh lachen happy|😄 lachen freude|😁 grinsen strahlen|😆 lachen laut|😅 schwitzen erleichtert|🤣 rollen lachen lol|😂 tränen lachen lol|🙂 lächeln|🙃 kopfüber|😉 zwinkern|😊 erröten freundlich|😇 engel heilig|🥰 verliebt herzen|😍 herzaugen verliebt|🤩 begeistert sterne|😘 kuss|😗 kuss|😚 kuss|😙 kuss|😋 lecker|😛 zunge|😜 zunge zwinkern|🤪 verrückt|😝 zunge|🤑 geld|🤗 umarmung|🤭 kichern|🤫 psst leise|🤔 denken hmm|🤐 reissverschluss|🤨 skeptisch augenbraue|😐 neutral|😑 ausdruckslos|😶 sprachlos|😏 schmunzeln|😒 genervt|🙄 augen rollen|😬 grimasse|😮‍💨 seufzen|🤥 lügen|😌 erleichtert|😔 traurig|😪 müde|🤤 sabbern|😴 schlafen|😷 maske krank|🤒 fieber|🤕 verband|🤢 übel|🤮 erbrechen|🤧 niesen|🥵 heiss|🥶 kalt|🥴 benommen|😵 schwindel|🤯 explodieren kopf|🤠 cowboy|🥳 party feiern|🥸 verkleidet|😎 cool sonnenbrille|🤓 nerd|🧐 monokel|😕 verwirrt|😟 besorgt|🙁 traurig|😮 überrascht|😯 erstaunt|😲 erstaunt|😳 erröten peinlich|🥺 bitte flehen|😦 entsetzt|😧 bestürzt|😨 angst|😰 angst schweiss|😥 traurig erleichtert|😢 weinen|😭 heulen|😱 schreien schock|😖 verwirrt|😣 kämpfen|😞 enttäuscht|😓 schweiss|😩 erschöpft|😫 müde|🥱 gähnen|😤 schnauben|😡 wütend|😠 wütend|🤬 fluchen|😈 teufel|👿 teufel böse|💀 totenkopf|💩 haufen|🤡 clown|👻 geist|👽 alien|🤖 roboter|🎃 kürbis",
  },
  gesten: {
    label: "Gesten und Personen",
    icon: "👍",
    data: "👍 daumen hoch gut ok|👎 daumen runter schlecht|👌 ok perfekt|🤌 italienisch|✌️ sieg frieden|🤞 daumen drücken|🤟 liebe|🤘 rock|🤙 ruf mich an|👈 links zeigen|👉 rechts zeigen|👆 oben zeigen|👇 unten zeigen|☝️ eins zeigen|✋ hand stopp|🤚 hand|🖐️ hand|🖖 vulkanier|👋 winken hallo tschüss|👏 klatschen applaus|🙌 jubeln hände hoch|👐 offene hände|🤲 hände|🤝 handschlag deal|🙏 bitte danke beten|💪 stark muskel|🦾 roboterarm|🖕 mittelfinger|✍️ schreiben|🙋 melden hand|🙆 ok geste|🙅 nein geste|🤷 schulterzucken keine ahnung|🤦 facepalm|🙇 verbeugen|💁 info|🧑‍💻 entwickler computer|👩‍💻 entwicklerin computer|👨‍💻 entwickler computer|🧑‍💼 büro arbeit|🧑‍🔧 mechaniker|👷 bauarbeiter bau|👷‍♀️ bauarbeiterin bau|🧑‍🏫 lehrer|🧑‍🎨 künstler|🧑‍🚀 astronaut|🧑‍⚖️ richter|👀 augen schauen|👁️ auge|🧠 gehirn|🫶 herz hände|🫡 salut|🫠 schmelzen|🫣 spähen|🫢 überrascht hand",
  },
  herzen: {
    label: "Herzen und Symbole",
    icon: "❤️",
    data: "❤️ herz liebe|🧡 orange herz|💛 gelb herz|💚 grün herz|💙 blau herz|💜 lila herz|🖤 schwarz herz|🤍 weiss herz|🤎 braun herz|💔 gebrochen herz|❣️ herz|💕 herzen|💞 herzen|💓 herz|💗 herz|💖 herz funkeln|💘 herz pfeil|💝 herz geschenk|✨ funkeln glanz|⭐ stern|🌟 stern leuchten|💫 schwindel stern|💥 knall|🔥 feuer heiss|💯 hundert perfekt|✅ erledigt haken ok|☑️ haken|✔️ haken|❌ kreuz falsch|❎ kreuz|⚠️ warnung achtung|🚫 verboten|⛔ stopp|❗ ausrufezeichen|❓ fragezeichen|‼️ doppelt|⁉️ frage|💬 sprechblase chat|💭 gedanken|🗯️ wut sprechblase|♻️ recycling|🔔 glocke benachrichtigung|🔕 glocke aus|📌 pin anheften|📍 ort|🔒 schloss|🔓 offen|🔑 schlüssel|➕ plus|➖ minus|➡️ pfeil rechts|⬅️ pfeil links|⬆️ pfeil oben|⬇️ pfeil unten|🔄 aktualisieren|🔁 wiederholen|▶️ play|⏸️ pause|⏹️ stopp|🆕 neu|🆗 ok|🆒 cool|🔴 rot punkt|🟠 orange punkt|🟡 gelb punkt|🟢 grün punkt|🔵 blau punkt|🟣 lila punkt|⚫ schwarz punkt|⚪ weiss punkt|🟥 rot|🟩 grün|🟦 blau",
  },
  natur: {
    label: "Natur und Tiere",
    icon: "🌳",
    data: "🐶 hund|🐱 katze|🐭 maus|🐹 hamster|🐰 hase|🦊 fuchs|🐻 bär|🐼 panda|🐨 koala|🐯 tiger|🦁 löwe|🐮 kuh|🐷 schwein|🐸 frosch|🐵 affe|🙈 affe nichts sehen|🙉 affe nichts hören|🙊 affe nichts sagen|🐔 huhn|🐧 pinguin|🐦 vogel|🦅 adler|🦆 ente|🦉 eule|🐺 wolf|🐴 pferd|🦄 einhorn|🐝 biene|🐛 raupe|🦋 schmetterling|🐌 schnecke|🐞 marienkäfer|🐜 ameise|🕷️ spinne|🐢 schildkröte|🐍 schlange|🦎 echse|🐙 krake|🦑 tintenfisch|🐠 fisch|🐬 delfin|🐳 wal|🦈 hai|🐘 elefant|🦒 giraffe|🐑 schaf|🐐 ziege|🐕 hund|🐈 katze|🐇 hase|🌵 kaktus|🎄 weihnachtsbaum|🌲 tanne baum|🌳 baum|🌴 palme|🌱 spross wachsen|🌿 pflanze kraut|☘️ klee|🍀 glücksklee|🍁 ahorn herbst|🍂 laub herbst|🌸 blüte kirschblüte|🌹 rose|🌻 sonnenblume|🌷 tulpe|🌼 blume|☀️ sonne|🌤️ sonne wolke|⛅ wolke sonne|☁️ wolke|🌧️ regen|⛈️ gewitter|❄️ schnee|☃️ schneemann|🌈 regenbogen|⚡ blitz|🌊 welle wasser|💧 tropfen|🌍 erde|🌙 mond|🏔️ berg schnee|⛰️ berg|🌋 vulkan",
  },
  essen: {
    label: "Essen und Trinken",
    icon: "🍕",
    data: "🍎 apfel|🍐 birne|🍊 orange|🍋 zitrone|🍌 banane|🍉 wassermelone|🍇 trauben|🍓 erdbeere|🫐 heidelbeere|🍒 kirschen|🍑 pfirsich|🥭 mango|🍍 ananas|🥝 kiwi|🍅 tomate|🥑 avocado|🥕 karotte|🌽 mais|🥦 brokkoli|🥔 kartoffel|🍞 brot|🥐 gipfeli croissant|🥖 baguette|🥨 brezel|🧀 käse|🥚 ei|🍳 spiegelei|🥞 pfannkuchen|🥓 speck|🥩 fleisch|🍗 poulet|🌭 hotdog|🍔 burger|🍟 pommes|🍕 pizza|🥪 sandwich|🌮 taco|🌯 wrap|🥗 salat|🍝 pasta spaghetti|🍜 nudeln suppe|🍣 sushi|🍱 bento|🍛 curry|🍚 reis|🍰 kuchen torte|🎂 geburtstagstorte|🧁 cupcake|🍩 donut|🍪 keks guetzli|🍫 schokolade|🍬 bonbon|🍭 lolli|🍿 popcorn|☕ kaffee|🍵 tee|🥤 getränk|🧃 saft|🥛 milch|🍺 bier|🍻 prost bier|🥂 prost sekt|🍷 wein|🥃 whisky|🍸 cocktail|🍹 drink|🧊 eis|🥄 löffel|🍴 besteck|🍽️ teller",
  },
  aktivitaeten: {
    label: "Aktivitäten",
    icon: "⚽",
    data: "⚽ fussball|🏀 basketball|🏈 football|⚾ baseball|🎾 tennis|🏐 volleyball|🏉 rugby|🎱 billard|🏓 tischtennis|🏸 badminton|🏒 eishockey|⛳ golf|🏹 bogen|🎣 angeln|🥊 boxen|🥋 kampfsport|⛷️ ski|🏂 snowboard|🏄 surfen|🚴 velo fahrrad|🏃 rennen laufen|🧗 klettern|🏋️ gewichtheben|🧘 yoga|🏆 pokal sieg|🥇 gold medaille|🥈 silber medaille|🥉 bronze medaille|🎖️ medaille|🎯 ziel dart|🎮 spiel gamepad|🕹️ joystick|🎲 würfel|♟️ schach|🎨 malen kunst|🎭 theater|🎬 film klappe|🎤 mikrofon singen|🎧 kopfhörer musik|🎸 gitarre|🎹 klavier|🥁 schlagzeug|🎺 trompete|🎻 geige|🎉 party feiern konfetti|🎊 konfetti|🎈 ballon|🎁 geschenk|🎂 geburtstag|🎄 weihnachten|🎆 feuerwerk|🎇 feuerwerk|🪅 piñata",
  },
  reisen: {
    label: "Reisen und Orte",
    icon: "🚗",
    data: "🚗 auto|🚕 taxi|🚙 suv|🚌 bus|🚎 trolleybus|🏎️ rennauto|🚓 polizei|🚑 ambulanz|🚒 feuerwehr|🚚 lieferwagen|🚛 lastwagen|🚜 traktor|🚲 velo|🛴 trottinett|🏍️ motorrad|🚂 zug|🚆 zug|🚄 schnellzug|🚇 metro|🚊 tram|🚁 helikopter|✈️ flugzeug|🛫 abflug|🛬 landung|🚀 rakete start|🛸 ufo|⛵ segelboot|🚢 schiff|⚓ anker|🚧 baustelle|🚦 ampel|🗺️ karte|🧭 kompass|🏠 haus|🏡 haus garten|🏢 bürogebäude|🏗️ baustelle kran bau|🏭 fabrik|🏛️ gebäude|🏫 schule|🏥 spital|🏦 bank|🏨 hotel|🏪 laden|⛪ kirche|🏰 schloss|🗼 turm|🌉 brücke|🌆 stadt abend|🌃 nacht stadt|🌅 sonnenaufgang|🌄 sonnenaufgang berge|🏖️ strand|🏝️ insel|🏕️ camping|⛺ zelt|🇨🇭 schweiz|🇩🇪 deutschland|🇦🇹 österreich|🇱🇮 liechtenstein|🇫🇷 frankreich|🇮🇹 italien|🇪🇸 spanien|🇬🇧 grossbritannien|🇺🇸 usa|🇪🇺 europa|🏁 ziel flagge|🚩 flagge|🏳️ weisse flagge|🏴 schwarze flagge",
  },
  objekte: {
    label: "Objekte und Büro",
    icon: "💡",
    data: "⌚ uhr|📱 handy smartphone|💻 laptop notebook|🖥️ computer pc|⌨️ tastatur|🖱️ maus|🖨️ drucker|💾 diskette speichern|💿 cd|📷 kamera foto|📸 blitz foto|📹 video|🎥 film kamera|📞 telefon|☎️ telefon|📺 fernseher|📻 radio|🔋 batterie|🔌 stecker|💡 idee glühbirne|🔦 taschenlampe|🕯️ kerze|🧯 feuerlöscher|💰 geld sack|💵 dollar|💶 euro|💳 kreditkarte|🧾 beleg rechnung|💸 geld ausgeben|📈 steigend kurve wachstum|📉 fallend kurve|📊 diagramm balken statistik|📋 klemmbrett liste|📌 pin|📎 büroklammer anhang|🖇️ klammern|📏 lineal|📐 winkel dreieck plan|✂️ schere|🗂️ ordner register|📁 ordner|📂 ordner offen|🗃️ ablage|🗄️ aktenschrank|📄 dokument seite|📃 dokument|📑 lesezeichen seiten|📰 zeitung|📓 notizbuch|📔 notizbuch|📒 hauptbuch|📕 buch rot|📗 buch grün|📘 buch blau|📙 buch orange|📚 bücher|📖 offenes buch|🔖 lesezeichen|🏷️ etikett|✉️ umschlag mail brief|📧 e-mail mail|📨 eingehende mail|📩 mail pfeil|📤 postausgang|📥 posteingang|📦 paket|📮 briefkasten|🗳️ wahlurne|✏️ bleistift|✒️ füller|🖊️ stift|🖋️ füllfeder|🖌️ pinsel|🖍️ wachsmalstift|📝 notiz memo schreiben|🔍 suche lupe|🔎 suche lupe|🔬 mikroskop|🔭 teleskop|🛠️ werkzeug reparatur|🔧 schraubenschlüssel|🔨 hammer|⚒️ hammer pickel|🪛 schraubenzieher|🪚 säge|⚙️ zahnrad einstellungen|🧰 werkzeugkiste|🧱 ziegel mauer bau|🪜 leiter|⛏️ pickel|📅 kalender datum|📆 kalender|🗓️ kalender|⏰ wecker|⏱️ stoppuhr|⏳ sanduhr|⌛ sanduhr|🕐 uhr eins|🕒 uhr drei|🕔 uhr fünf|🕘 uhr neun|🌐 globus web internet|🧪 reagenzglas|🧬 dna|💊 pille|🩺 stethoskop|🛒 einkaufswagen|🛡️ schild sicherheit|🏅 medaille|🧩 puzzle|🪄 zauberstab|🔮 kristallkugel|🧲 magnet|🗑️ papierkorb",
  },
};

export const EMOJI_CATEGORIES: EmojiCategory[] = Object.entries(raw).map(([id, c]) => ({
  id,
  label: c.label,
  icon: c.icon,
  items: c.data.split("|").map((x) => x.trim()),
}));

export type EmojiEntry = { emoji: string; keywords: string };

export const ALL_EMOJIS: EmojiEntry[] = EMOJI_CATEGORIES.flatMap((c) =>
  c.items.map((x) => {
    const i = x.indexOf(" ");
    return { emoji: i < 0 ? x : x.slice(0, i), keywords: i < 0 ? "" : x.slice(i + 1).toLowerCase() };
  }),
);

const seen = new Set<string>();
export const UNIQUE_EMOJIS: EmojiEntry[] = ALL_EMOJIS.filter((e) => (seen.has(e.emoji) ? false : (seen.add(e.emoji), true)));

export function searchEmojis(query: string, limit = 60): EmojiEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts: EmojiEntry[] = [];
  const contains: EmojiEntry[] = [];
  for (const e of UNIQUE_EMOJIS) {
    const words = e.keywords.split(" ");
    if (words.some((w) => w.startsWith(q))) starts.push(e);
    else if (e.keywords.includes(q)) contains.push(e);
  }
  return [...starts, ...contains].slice(0, limit);
}

const RECENT_KEY = "tb-comm-emoji-recent";

export function readRecent(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
}

export function pushRecent(emoji: string): string[] {
  const next = [emoji, ...readRecent().filter((x) => x !== emoji)].slice(0, 24);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
