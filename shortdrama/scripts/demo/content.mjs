// Demo catalogue: 5 series × 6 episodes. Media are generated locally by
// generate-media.sh (self-made gradients + tone), so they are free to use.

export const DEMO_EPISODES = 6;
export const FREE_EPISODES = 3;

export const DEMO_SERIES = [
  {
    n: 1,
    slug: "nevesta-milliardera",
    title: "Невеста миллиардера",
    genres: ["romance", "melodrama"],
    status: "completed",
    featured: true,
    description:
      "Чтобы спасти семейную пекарню, Алина соглашается на фиктивный брак с холодным наследником корпорации. Год по контракту, никаких чувств — но прошлое жениха и интриги его семьи превращают сделку в игру, где на кону её сердце.",
    episodes: ["Контракт", "Первый ужин", "Чужая фамилия", "Тайна кабинета", "Бал", "Правда"],
  },
  {
    n: 2,
    slug: "tayna-starogo-doma",
    title: "Тайна старого дома",
    genres: ["mystic", "thriller"],
    status: "ongoing",
    featured: false,
    description:
      "Получив в наследство дом на окраине города, Вера находит в подвале дневник пропавшей сорок лет назад девушки. Каждая страница совпадает с тем, что происходит с ней самой.",
    episodes: ["Наследство", "Дневник", "Шаги наверху", "Фотография", "Сосед", "Дверь"],
  },
  {
    n: 3,
    slug: "posledniy-shans",
    title: "Последний шанс",
    genres: ["drama", "crime"],
    status: "ongoing",
    featured: true,
    description:
      "Бывший боксёр выходит из тюрьмы и узнаёт, что у него есть дочь. Чтобы вернуть её доверие, ему придётся отказаться от единственного, что он умеет, — драться. Но старые долги никуда не делись.",
    episodes: ["Свобода", "Дочь", "Долг", "Ринг", "Выбор", "Последний раунд"],
  },
  {
    n: 4,
    slug: "serdtse-na-zamke",
    title: "Сердце на замке",
    genres: ["melodrama", "comedy"],
    status: "completed",
    featured: false,
    description:
      "Слесарь Миша вскрывает дверь в квартиру незнакомки — и оказывается втянут в её войну с бывшим, свекровью и целым подъездом. Лёгкая романтическая комедия о том, что некоторые замки открываются только изнутри.",
    episodes: ["Вызов", "Ключ", "Свекровь", "Соседи", "Запасной ключ", "Новоселье"],
  },
  {
    n: 5,
    slug: "kod-dostupa",
    title: "Код доступа",
    genres: ["sci-fi", "detective"],
    status: "ongoing",
    featured: false,
    description:
      "2041 год. Следователь, которой вживили нейроимплант, видит последние минуты жизни жертв. Новое дело ведёт к компании, создавшей её имплант.",
    episodes: ["Импульс", "Память", "Корпорация", "Сбой", "Двойник", "Код"],
  },
];

/** Pure plan of what the seed creates (used by --dry-run and unit tests). */
export function buildDemoPlan(series = DEMO_SERIES) {
  return series.map((s) => ({
    slug: s.slug,
    title: s.title,
    description: s.description,
    status: s.status,
    is_featured: s.featured,
    genres: s.genres,
    poster: `posters/${s.n}.jpg`,
    episodes: s.episodes.slice(0, DEMO_EPISODES).map((title, i) => ({
      episode_number: i + 1,
      title,
      access_type: i < FREE_EPISODES ? "free" : "locked",
      video: `videos/${s.n}-${i + 1}.mp4`,
    })),
  }));
}
