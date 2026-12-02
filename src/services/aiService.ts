import {
  Track,
  TrackMood,
  UserPreferences,
  OnlineRecommendation,
} from '../types/music';

export interface DailyMixResult {
  playlists: {
    title: string;
    description: string;
    moodCategory: string;
    coverGradient: string;
    coverEmoji: string;
    selectedTrackIds: string[];
  }[];
}

export interface OrganizeResult {
  folders: {
    folderName: string;
    description: string;
    genreOrMood: string;
    coverGradient: string;
    coverEmoji: string;
    trackIds: string[];
  }[];
}

export interface SmartShuffleResult {
  queueTrackIds: string[];
  rationale: string;
}

export interface TrackClassification {
  genre: string;
  mood: TrackMood;
  bpm: number;
  vibeSummary: string;
  vibeTags: string[];
  language: string;
  culturalGenre: string;
  isInternational: boolean;
}

export interface TasteProfile {
  topGenres: string[];
  topMoods: TrackMood[];
  topArtists: string[];
  topLanguages: string[];
  m4aCount: number;
  localCount: number;
  totalAnalyzed: number;
}

interface CuratedCatalogEntry {
  title: string;
  artist: string;
  album: string;
  genre: string;
  mood: TrackMood;
  language: string;
  tags: string[];
}

const GENERIC_ARTISTS = new Set([
  'unknown',
  'unknown artist',
  'local artist',
  'local upload',
  'various artists',
  'vettify audio lab',
  'device music',
  '',
]);

const GENERIC_GENRES = new Set([
  '',
  'audio',
  'music',
  'other',
  'unknown',
  'soundtrack',
  'general',
  'local',
]);

// Rich offline catalog of real songs across genres, moods, and languages for taste-matched off-device discovery
const CURATED_DISCOVERY_CATALOG: CuratedCatalogEntry[] = [
  // Lo-Fi & Chill
  { title: 'Snowfall', artist: 'Øneheart & reidenshi', album: 'Snowfall', genre: 'Ambient', mood: 'Ambient', language: 'English', tags: ['Atmospheric', 'Late Night', 'Minimal'] },
  { title: 'Affection', artist: 'Jinsang', album: 'Solitude', genre: 'Lo-Fi Hip Hop', mood: 'Chill', language: 'English', tags: ['Warm Vinyl', 'Study', 'Relaxing'] },
  { title: 'Aruarian Dance', artist: 'Nujabes', album: 'Samurai Champloo Music Record', genre: 'Lo-Fi Hip Hop', mood: 'Focus', language: 'Japanese', tags: ['Jazz Hop', 'Guitar Loop', 'Flow'] },
  { title: 'Feather', artist: 'Nujabes feat. Cise Starr', album: 'Modal Soul', genre: 'Lo-Fi Hip Hop', mood: 'Uplifting', language: 'English', tags: ['Piano', 'Chill Hop', 'Classic'] },
  { title: 'Luv(sic.) pt3', artist: 'Nujabes feat. Shing02', album: 'Modal Soul', genre: 'Hip-Hop / Rap', mood: 'Chill', language: 'English', tags: ['Smooth', 'Poetic', 'Warm Beats'] },
  { title: 'Warmth', artist: 'Kupla', album: 'Kingdom in Blue', genre: 'Lo-Fi Hip Hop', mood: 'Chill', language: 'English', tags: ['Cozy', 'Piano', 'Focus'] },

  // Synthwave & Electronic
  { title: 'Nightcall', artist: 'Kavinsky', album: 'OutRun', genre: 'Synthwave', mood: 'Groovy', language: 'English', tags: ['Midnight Drive', 'Retro Synth', '80s'] },
  { title: 'A Real Hero', artist: 'College & Electric Youth', album: 'Drive OST', genre: 'Synthwave', mood: 'Uplifting', language: 'English', tags: ['Nostalgic', 'Dreamy', 'Analog'] },
  { title: 'Midnight City', artist: 'M83', album: 'Hurry Up, We\'re Dreaming', genre: 'Synthwave', mood: 'Energetic', language: 'English', tags: ['Anthemic', 'Cinematic', 'Neon'] },
  { title: 'Resonance', artist: 'HOME', album: 'Odyssey', genre: 'Synthwave', mood: 'Chill', language: 'English', tags: ['Warm Synth', 'Vaporwave', 'Focus'] },
  { title: 'Instant Crush', artist: 'Daft Punk feat. Julian Casablancas', album: 'Random Access Memories', genre: 'Electronic', mood: 'Groovy', language: 'English', tags: ['Vocoder', 'Indie Electronic', 'Groove'] },
  { title: 'Veridis Quo', artist: 'Daft Punk', album: 'Discovery', genre: 'Electronic', mood: 'Focus', language: 'French', tags: ['Hypnotic', 'Retro', 'Flow'] },
  { title: 'Awake', artist: 'Tycho', album: 'Awake', genre: 'Ambient', mood: 'Focus', language: 'English', tags: ['Instrumental', 'Clean Guitar', 'Deep Work'] },
  { title: 'Strobe', artist: 'deadmau5', album: 'For Lack of a Better Name', genre: 'Electronic', mood: 'Energetic', language: 'English', tags: ['Progressive', 'Build-Up', 'Euphoric'] },
  { title: 'Breathe', artist: 'Télépopmusik', album: 'Genetic World', genre: 'Electronic', mood: 'Chill', language: 'French', tags: ['Downtempo', 'Airy', 'Relaxing'] },

  // R&B / Soul
  { title: 'Pink + White', artist: 'Frank Ocean', album: 'Blonde', genre: 'R&B / Soul', mood: 'Chill', language: 'English', tags: ['Warm Soul', 'Sunset', 'Smooth'] },
  { title: 'Nights', artist: 'Frank Ocean', album: 'Blonde', genre: 'R&B / Soul', mood: 'Melancholic', language: 'English', tags: ['Beat Switch', 'Late Night', 'Introspective'] },
  { title: 'Redbone', artist: 'Childish Gambino', album: 'Awaken, My Love!', genre: 'R&B / Soul', mood: 'Groovy', language: 'English', tags: ['Funk', 'Bassline', 'Midnight'] },
  { title: 'Get You', artist: 'Daniel Caesar feat. Kali Uchis', album: 'Freudian', genre: 'R&B / Soul', mood: 'Chill', language: 'English', tags: ['Intimate', 'Neo-Soul', 'Velvet'] },
  { title: 'Snooze', artist: 'SZA', album: 'SOS', genre: 'R&B / Soul', mood: 'Chill', language: 'English', tags: ['Smooth R&B', 'Atmospheric', 'Modern'] },
  { title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours', genre: 'Pop', mood: 'Energetic', language: 'English', tags: ['Synth Pop', 'Driving Beat', 'Night Run'] },
  { title: 'Die For You', artist: 'The Weeknd', album: 'Starboy', genre: 'R&B / Soul', mood: 'Melancholic', language: 'English', tags: ['Emotional', 'Synth R&B', 'Late Night'] },

  // Hip-Hop / Rap
  { title: 'PRIDE.', artist: 'Kendrick Lamar', album: 'DAMN.', genre: 'Hip-Hop / Rap', mood: 'Melancholic', language: 'English', tags: ['Psychedelic', 'Introspective', 'Deep'] },
  { title: 'Money Trees', artist: 'Kendrick Lamar feat. Jay Rock', album: 'good kid, m.A.A.d city', genre: 'Hip-Hop / Rap', mood: 'Groovy', language: 'English', tags: ['West Coast', 'Smooth Flow', 'Classic'] },
  { title: '90210', artist: 'Travis Scott feat. Kacy Hill', album: 'Rodeo', genre: 'Hip-Hop / Rap', mood: 'Ambient', language: 'English', tags: ['Atmospheric Trap', 'Beat Switch', 'Cinematic'] },
  { title: 'Flashing Lights', artist: 'Kanye West', album: 'Graduation', genre: 'Hip-Hop / Rap', mood: 'Groovy', language: 'English', tags: ['Strings', 'Synth Hip-Hop', 'Night Drive'] },
  { title: 'See You Again', artist: 'Tyler, The Creator feat. Kali Uchis', album: 'Flower Boy', genre: 'Hip-Hop / Rap', mood: 'Uplifting', language: 'English', tags: ['Melodic', 'Warm Chords', 'Dreamy'] },
  { title: 'goosebumps', artist: 'Travis Scott', album: 'Birds in the Trap Sing McKnight', genre: 'Hip-Hop / Rap', mood: 'Energetic', language: 'English', tags: ['Bass Heavy', 'Hype', 'Dark Trap'] },

  // Pop & Indie / Rock
  { title: 'The Less I Know The Better', artist: 'Tame Impala', album: 'Currents', genre: 'Indie Rock', mood: 'Groovy', language: 'English', tags: ['Psychedelic Pop', 'Funky Bass', 'Catchy'] },
  { title: 'Borderline', artist: 'Tame Impala', album: 'The Slow Rush', genre: 'Indie Rock', mood: 'Groovy', language: 'English', tags: ['Disco Indie', 'Warm Analog', 'Upbeat'] },
  { title: 'Do I Wanna Know?', artist: 'Arctic Monkeys', album: 'AM', genre: 'Rock', mood: 'Groovy', language: 'English', tags: ['Heavy Riff', 'Late Night', 'Alternative'] },
  { title: '505', artist: 'Arctic Monkeys', album: 'Favourite Worst Nightmare', genre: 'Indie Rock', mood: 'Melancholic', language: 'English', tags: ['Slow Burn', 'Emotional', 'Guitar'] },
  { title: 'Apocalypse', artist: 'Cigarettes After Sex', album: 'Cigarettes After Sex', genre: 'Indie Rock', mood: 'Ambient', language: 'English', tags: ['Dream Pop', 'Reverb', 'Midnight'] },
  { title: 'Levitating', artist: 'Dua Lipa', album: 'Future Nostalgia', genre: 'Pop', mood: 'Uplifting', language: 'English', tags: ['Nu-Disco', 'Upbeat', 'Dance'] },
  { title: 'As It Was', artist: 'Harry Styles', album: 'Harry\'s House', genre: 'Pop', mood: 'Uplifting', language: 'English', tags: ['Synth Pop', 'Bright', 'Feel-Good'] },
  { title: 'Mr. Brightside', artist: 'The Killers', album: 'Hot Fuss', genre: 'Rock', mood: 'Energetic', language: 'English', tags: ['Anthemic', 'High Energy', 'Guitar'] },

  // Acoustic & Jazz & Ambient
  { title: 'Holocene', artist: 'Bon Iver', album: 'Bon Iver', genre: 'Acoustic', mood: 'Melancholic', language: 'English', tags: ['Fingerpicked', 'Atmospheric', 'Folk'] },
  { title: 'Rivers and Roads', artist: 'The Head and the Heart', album: 'The Head and the Heart', genre: 'Acoustic', mood: 'Melancholic', language: 'English', tags: ['Harmonies', 'Warm Acoustic', 'Emotional'] },
  { title: 'Autumn Leaves', artist: 'Bill Evans Trio', album: 'Portrait in Jazz', genre: 'Jazz', mood: 'Focus', language: 'English', tags: ['Acoustic Piano', 'Warm Trio', 'Study'] },
  { title: 'Blue in Green', artist: 'Miles Davis', album: 'Kind of Blue', genre: 'Jazz', mood: 'Chill', language: 'English', tags: ['Late Night Jazz', 'Trumpet', 'Mellow'] },
  { title: 'Nuvole Bianche', artist: 'Ludovico Einaudi', album: 'Una Mattina', genre: 'Classical', mood: 'Focus', language: 'English', tags: ['Solo Piano', 'Deep Focus', 'Serene'] },
  { title: 'Weightless', artist: 'Marconi Union', album: 'Weightless', genre: 'Ambient', mood: 'Ambient', language: 'English', tags: ['Deep Calm', 'Sleep', 'Atmospheric'] },

  // Tamil Cinema & South Indian
  { title: 'Munbe Vaa', artist: 'A.R. Rahman, Shreya Ghoshal & Naresh Iyer', album: 'Sillunu Oru Kaadhal', genre: 'Tamil Cinema Melody', mood: 'Melancholic', language: 'Tamil', tags: ['Classic Melody', 'Soulful', 'Acoustic'] },
  { title: 'Vaseegara', artist: 'Harris Jayaraj & Bombay Jayashri', album: 'Minnale', genre: 'Tamil Cinema Melody', mood: 'Chill', language: 'Tamil', tags: ['Rainy Night', 'Romantic', 'Evergreen'] },
  { title: 'Why This Kolaveri Di', artist: 'Anirudh Ravichander & Dhanush', album: '3', genre: 'Tamil Cinema Melody', mood: 'Groovy', language: 'Tamil', tags: ['Folk Pop', 'Catchy', 'Upbeat'] },
  { title: 'Hukum - Thalaivar Alappara', artist: 'Anirudh Ravichander', album: 'Jailer', genre: 'Tamil Cinema Melody', mood: 'Energetic', language: 'Tamil', tags: ['Mass Anthem', 'High Energy', 'Workout'] },
  { title: 'New York Nagaram', artist: 'A.R. Rahman', album: 'Sillunu Oru Kaadhal', genre: 'Tamil Cinema Melody', mood: 'Melancholic', language: 'Tamil', tags: ['Guitar', 'Late Night', 'Nostalgic'] },
  { title: 'Naan Pizhai', artist: 'Anirudh Ravichander & Ravi G', album: 'Kaathuvaakula Rendu Kaadhal', genre: 'Tamil Cinema Melody', mood: 'Chill', language: 'Tamil', tags: ['Mellow', 'Romantic', 'Acoustic'] },
  { title: 'Malare', artist: 'Rajesh Murugesan & Vijay Yesudas', album: 'Premam', genre: 'Malayalam Acoustic & Melodies', mood: 'Melancholic', language: 'Malayalam', tags: ['Soulful', 'Acoustic', 'Nostalgic'] },
  { title: 'Inkem Inkem Inkem Kaavaale', artist: 'Gopi Sundar & Sid Sriram', album: 'Geetha Govindam', genre: 'Telugu Cinema Hits', mood: 'Uplifting', language: 'Telugu', tags: ['Melodic', 'Romantic', 'Smooth'] },

  // Hindi / Bollywood & Punjabi
  { title: 'Kun Faya Kun', artist: 'A.R. Rahman, Javed Ali & Mohit Chauhan', album: 'Rockstar', genre: 'Bollywood Romance', mood: 'Focus', language: 'Hindi', tags: ['Sufi', 'Acoustic', 'Peaceful'] },
  { title: 'Channa Mereya', artist: 'Pritam & Arijit Singh', album: 'Ae Dil Hai Mushkil', genre: 'Bollywood Romance', mood: 'Melancholic', language: 'Hindi', tags: ['Emotive', 'Strings', 'Ballad'] },
  { title: 'Kesariya', artist: 'Pritam & Arijit Singh', album: 'Brahmāstra', genre: 'Bollywood Romance', mood: 'Uplifting', language: 'Hindi', tags: ['Romantic', 'Bright', 'Melody'] },
  { title: 'Iktara', artist: 'Amit Trivedi & Kavita Seth', album: 'Wake Up Sid', genre: 'Bollywood Romance', mood: 'Chill', language: 'Hindi', tags: ['Indie Bollywood', 'Acoustic', 'Unwind'] },
  { title: 'Excuses', artist: 'AP Dhillon & Gurinder Gill', album: 'Excuses', genre: 'Punjabi Beats & Bhangra', mood: 'Groovy', language: 'Punjabi', tags: ['Synth Punjabi', 'Drive', 'Vibe'] },
  { title: 'Lover', artist: 'Diljit Dosanjh', album: 'MoonChild Era', genre: 'Punjabi Beats & Bhangra', mood: 'Uplifting', language: 'Punjabi', tags: ['Smooth', 'Groovy', 'Feel-Good'] },

  // K-Pop, J-Pop, Latin Urbano
  { title: 'Ditto', artist: 'NewJeans', album: 'OMG', genre: 'K-Pop Acoustic', mood: 'Chill', language: 'Korean', tags: ['Baltimore Club', 'Nostalgic', 'Dreamy'] },
  { title: 'Through the Night (밤편지)', artist: 'IU', album: 'Palette', genre: 'K-Pop Acoustic', mood: 'Melancholic', language: 'Korean', tags: ['Acoustic Guitar', 'Intimate', 'Late Night'] },
  { title: 'Spring Day', artist: 'BTS', album: 'You Never Walk Alone', genre: 'K-Pop', mood: 'Melancholic', language: 'Korean', tags: ['Emotional', 'Alternative Pop', 'Cinematic'] },
  { title: 'Shinunoga E-Wa', artist: 'Fujii Kaze', album: 'Help Ever Hurt Never', genre: 'J-Pop', mood: 'Groovy', language: 'Japanese', tags: ['Piano Groove', 'R&B Pop', 'Smooth'] },
  { title: 'Yoru ni Kakeru (Racing into the Night)', artist: 'YOASOBI', album: 'THE BOOK', genre: 'J-Pop', mood: 'Energetic', language: 'Japanese', tags: ['Fast Piano', 'Upbeat', 'Synth'] },
  { title: 'Plastic Love', artist: 'Mariya Takeuchi', album: 'Variety', genre: 'J-Pop', mood: 'Groovy', language: 'Japanese', tags: ['City Pop', '80s Funk', 'Midnight Drive'] },
  { title: 'Tití Me Preguntó', artist: 'Bad Bunny', album: 'Un Verano Sin Ti', genre: 'Latin Urbano', mood: 'Energetic', language: 'Spanish', tags: ['Dembow', 'Party', 'Summer'] },
  { title: 'Dakiti', artist: 'Bad Bunny & Jhayco', album: 'El Último Tour Del Mundo', genre: 'Latin Urbano', mood: 'Groovy', language: 'Spanish', tags: ['Synth Reggaeton', 'Night Drive', 'Bass'] },
];

const MOOD_KEYWORDS: Record<TrackMood, RegExp> = {
  Chill: /\b(chill|lofi|lo-fi|relax|calm|mellow|unwind|sunset|coffee|cozy|soft|smooth|bossa|downtempo|easy|lazy|sunday)\b/i,
  Focus: /\b(focus|study|work|instrumental|classical|piano|acoustic|coding|deep|flow|concentration|minimal|reading|jazz)\b/i,
  Energetic: /\b(energetic|workout|gym|hype|pump|fast|party|club|edm|trap|phonk|metal|punk|rock|banger|power|run|running|cardio|hukum|kuthu|mass|rage)\b/i,
  Melancholic: /\b(sad|melanchol|heartbreak|lonely|rain|monsoon|cry|tears|blue|nostalg|miss|memories|broken|slow|ballad|pain|grief|sorrow|emotional)\b/i,
  Uplifting: /\b(happy|uplift|bright|sun|summer|joy|smile|feel good|feel-good|good vibes|morning|optimis|celebrate|pop|anthem|love|sweet)\b/i,
  Groovy: /\b(groov|funk|disco|dance|bounce|rhythm|synthwave|reggaeton|afrobeat|house|city pop|drive|night drive|bhangra|vibe|club)\b/i,
  Ambient: /\b(ambient|sleep|meditat|drone|space|ethereal|atmospheric|midnight|night|dream|cinematic|soundscape|echo|reverb|drift)\b/i,
};

function normalizeKey(str: string | undefined): string {
  return (str || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function getMoodGradient(mood: string): string {
  switch (mood) {
    case 'Chill':
      return 'from-teal-600 via-emerald-700 to-slate-900';
    case 'Focus':
      return 'from-sky-600 via-blue-700 to-indigo-950';
    case 'Energetic':
      return 'from-orange-600 via-rose-600 to-red-900';
    case 'Melancholic':
      return 'from-purple-700 via-indigo-800 to-slate-950';
    case 'Uplifting':
      return 'from-amber-500 via-orange-500 to-rose-600';
    case 'Groovy':
      return 'from-fuchsia-600 via-purple-700 to-indigo-950';
    case 'Ambient':
      return 'from-indigo-700 via-slate-800 to-zinc-950';
    default:
      return 'from-zinc-700 via-zinc-800 to-zinc-950';
  }
}

function getMoodEmoji(mood: string): string {
  switch (mood) {
    case 'Chill':
      return '☕';
    case 'Focus':
      return '🧠';
    case 'Energetic':
      return '⚡';
    case 'Melancholic':
      return '🌧️';
    case 'Uplifting':
      return '☀️';
    case 'Groovy':
      return '🪩';
    case 'Ambient':
      return '🌌';
    default:
      return '🎵';
  }
}

class AiService {
  // Detect international script, language, and cultural genre from track metadata
  detectInternationalSong(track: Partial<Track>): {
    language: string;
    culturalGenre: string;
    isInternational: boolean;
  } {
    const t = track.title || '';
    const a = track.artist || '';
    const alb = track.album || '';
    const g = track.genre || '';
    const combined = `${t} ${a} ${alb} ${g}`.toLowerCase();

    // 1. Script checks
    if (/[\u0B80-\u0BFF]/.test(t + a + alb)) {
      return { language: 'Tamil', culturalGenre: 'Tamil Cinema & Classical', isInternational: true };
    }
    if (/[\u0900-\u097F]/.test(t + a + alb)) {
      return { language: 'Hindi', culturalGenre: 'Bollywood & Hindi Pop', isInternational: true };
    }
    if (/[\u0C00-\u0C7F]/.test(t + a + alb)) {
      return { language: 'Telugu', culturalGenre: 'Telugu Film Melodies', isInternational: true };
    }
    if (/[\u0D00-\u0D7F]/.test(t + a + alb)) {
      return { language: 'Malayalam', culturalGenre: 'Malayalam Melodies', isInternational: true };
    }
    if (/[\u0A00-\u0A7F]/.test(t + a + alb)) {
      return { language: 'Punjabi', culturalGenre: 'Punjabi Bhangra & Hip-Hop', isInternational: true };
    }
    if (/[\uAC00-\uD7AF]/.test(t + a + alb)) {
      return { language: 'Korean', culturalGenre: 'K-Pop & Korean Waves', isInternational: true };
    }
    if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(t + a + alb)) {
      return { language: 'Japanese', culturalGenre: 'J-Pop & Anime Soundscapes', isInternational: true };
    }
    if (/[\u0600-\u06FF]/.test(t + a + alb)) {
      return { language: 'Arabic', culturalGenre: 'Arabic Pop & Tarab', isInternational: true };
    }

    // 2. Strict regional & artist keywords
    if (
      /\b(tamil|kollywood|masstamilan|starmusiq|isaimini|kuttyweb|tamiltunes|tamilwire|isaiminiweb|sensongs)\b/i.test(
        combined
      ) ||
      /\b(anirudh|ilaiyaraaja|ilayaraja|harris jayaraj|santhosh narayanan|hiphop tamizha|sean roldan|gv prakash|g\.v\. prakash|vijay sethupathi|sivakarthikeyan|vetri maaran|pa ranjith|mari selvaraj|ponniyin selvan|enjoy enjami|rowdy baby|kannana kanne|kaavaalaa|arabic kuthu|halamithi habibo|kolaveri di|jimikki ponnu|munbe vaa|vaseegara|hukum)\b/i.test(
        combined
      )
    ) {
      return { language: 'Tamil', culturalGenre: 'Tamil Cinema & Film Melodies', isInternational: true };
    }
    if (
      /hindi|bollywood|t-series|arijit|shreya ghoshal|pritam|atif aslam|kishore kumar|lata mangeshkar|badshah|mohit chauhan|sonu nigam|jubin nautiyal|amit trivedi|armaan malik|vishal|shekhar|sachin jigar|shankar ehsaan loy|rd burman|sd burman|gulzar|javed akhtar|neha kakkar|alka yagnik|udit narayan|kumar sanu|shaan|rekha bhardwaj|sunidhi chauhan|sachet|parampara|raftaar|divine|mc stan|honey singh/i.test(
        combined
      )
    ) {
      return { language: 'Hindi', culturalGenre: 'Bollywood & Hindi Melodies', isInternational: true };
    }
    if (
      /telugu|tollywood|dsp|thaman|devi sri prasad|keeravaani|allu arjun|mahesh babu|prabhas|ram charan|jr ntr|nani|vijay deverakonda|pawan kalyan|aditya music|mango music/i.test(
        combined
      )
    ) {
      return { language: 'Telugu', culturalGenre: 'Telugu Cinema Hits', isInternational: true };
    }
    if (
      /malayalam|mollywood|sushin shyam|gopi sundar|shaan rahman|vidyasagar|yesudas|ks chithra|vijay yesudas|vineeth sreenivasan|job kurian|hesam abdul wahab|sooraj santhosh/i.test(
        combined
      )
    ) {
      return { language: 'Malayalam', culturalGenre: 'Malayalam Acoustic & Melodies', isInternational: true };
    }
    if (
      /punjabi|sidhu moosewala|ap dhillon|diljit|karan aujla|shubh|bhangra|amrit maan|jassie gill|hardy sandhu|parmish verma|guru randhawa|jasleen royal|b praak|jaani|garry sandhu|bohemia/i.test(
        combined
      )
    ) {
      return { language: 'Punjabi', culturalGenre: 'Punjabi Beats & Bhangra', isInternational: true };
    }
    if (
      /kpop|k-pop|bts|blackpink|newjeans|twice|stray kids|\biu\b|exo|seventeen|taeyeon|enhypen|\btxt\b|red velvet|aespa|\bive\b|le sserafim|ateez|itzy|nct|gidle|\(g\)i-dle|monsta x|shinee|got7|bigbang|2ne1|psy|day6|heize|krnb/i.test(
        combined
      )
    ) {
      return { language: 'Korean', culturalGenre: 'K-Pop & Korean Waves', isInternational: true };
    }
    if (
      /j-pop|jpop|anime|yoasobi|kenshi yonezu|lisa|ado|radwimps|hige dandism|vocaloid|city pop|joe hisaishi|ghibli|aimer|king gnu|fujii kaze|utada hikaru|milet|\beve\b|vaundy|nujabes/i.test(
        combined
      )
    ) {
      return { language: 'Japanese', culturalGenre: 'J-Pop & Anime Soundscapes', isInternational: true };
    }
    if (
      /bad bunny|rosal[ií]a|j balvin|daddy yankee|karol g|shakira|reggaeton|bachata|flamenco|cumbia|peso pluma|bizarrap|despacito|espanol|español|latino|anuel|maluma|ozuna|rauw alejandro|feid|myke towers|luis fonsi|enrique iglesias/i.test(
        combined
      )
    ) {
      return { language: 'Spanish', culturalGenre: 'Latin Urbano & Reggaeton', isInternational: true };
    }
    if (/stromae|ang[eè]le|aya nakamura|daft punk|gims|chanson|fran[cç]ais|french|indila|louane/i.test(combined)) {
      return { language: 'French', culturalGenre: 'French Electro & Chanson', isInternational: true };
    }

    return { language: 'English', culturalGenre: track.genre || 'Contemporary', isInternational: false };
  }

  /**
   * Deterministic on-device genre, mood/vibe, and language classifier for uploaded M4A & local audio tracks.
   * Uses embedded MP4/ID3 genre atoms, artist/title/album cues, cultural detection, and tempo heuristics.
   */
  classifyTrackAttributes(track: Partial<Track>): TrackClassification {
    const intl = this.detectInternationalSong(track);
    const rawGenre = (track.genre || '').trim();
    const combined = `${track.title || ''} ${track.artist || ''} ${track.album || ''} ${rawGenre}`.toLowerCase();

    // 1. Canonical Genre Resolution
    let genre = rawGenre;
    const isGenericGenre = GENERIC_GENRES.has(rawGenre.toLowerCase()) || rawGenre === 'Electronic';

    if (/\b(lo-?fi|chillhop|study beats|beats to relax)\b/i.test(combined)) {
      genre = 'Lo-Fi Hip Hop';
    } else if (/\b(synthwave|retrowave|outrun|vaporwave|80s synth|cyberpunk)\b/i.test(combined)) {
      genre = 'Synthwave';
    } else if (/\b(hip[\s-]?hop|rap|trap|drill|boom bap|phonk|kendrick|travis scott|drake|kanye|j\.?\s*cole|eminem|metro boomin|future|21 savage|tyler,?\s*the creator)\b/i.test(combined)) {
      genre = 'Hip-Hop / Rap';
    } else if (/\b(r&b|rnb|neo[\s-]?soul|soul|frank ocean|sza|the weeknd|daniel caesar|bryson tiller|brent faiyaz|kali uchis|summer walker|usher|alicia keys)\b/i.test(combined)) {
      genre = 'R&B / Soul';
    } else if (/\b(ambient|meditation|sleep|drone|soundscape|binaural|atmospheric|tycho|oneheart)\b/i.test(combined)) {
      genre = 'Ambient';
    } else if (/\b(jazz|bossa|swing|bebop|saxophone|miles davis|bill evans|coltrane|chet baker)\b/i.test(combined)) {
      genre = 'Jazz';
    } else if (/\b(classical|orchestra|symphony|sonata|concerto|chopin|beethoven|mozart|einaudi|hans zimmer|piano solo)\b/i.test(combined)) {
      genre = 'Classical';
    } else if (/\b(acoustic|folk|unplugged|singer[\s-]?songwriter|bon iver|ed sheeran|john mayer|hozier)\b/i.test(combined)) {
      genre = 'Acoustic';
    } else if (/\b(indie|alternative|dream pop|shoegaze|tame impala|arctic monkeys|cigarettes after sex|mac demarco|clairo|laufey)\b/i.test(combined)) {
      genre = 'Indie Rock';
    } else if (/\b(rock|metal|punk|grunge|guitar|nirvana|linkin park|coldplay|radiohead|queen|the killers|foo fighters)\b/i.test(combined)) {
      genre = 'Rock';
    } else if (/\b(edm|house|techno|trance|dubstep|dnb|drum and bass|club|electronic|daft punk|deadmau5|fred again|calvin harris|avicii|skrillex)\b/i.test(combined)) {
      genre = 'Electronic';
    } else if (/\b(pop|dance pop|synth pop|dua lipa|taylor swift|billie eilish|ariana grande|harry styles|olivia rodrigo|sabrina carpenter|bruno mars)\b/i.test(combined)) {
      genre = 'Pop';
    } else if (intl.isInternational && (isGenericGenre || !rawGenre)) {
      genre = intl.culturalGenre;
    } else if (!genre || GENERIC_GENRES.has(genre.toLowerCase())) {
      genre = 'Contemporary';
    }

    // 2. Mood / Vibe Classification
    let mood: TrackMood | null = null;
    const moodScores: Record<TrackMood, number> = {
      Chill: 0,
      Focus: 0,
      Energetic: 0,
      Melancholic: 0,
      Uplifting: 0,
      Groovy: 0,
      Ambient: 0,
    };

    // Keyword signal scoring
    (Object.keys(MOOD_KEYWORDS) as TrackMood[]).forEach((m) => {
      if (MOOD_KEYWORDS[m].test(combined)) {
        moodScores[m] += 3;
      }
    });

    // Genre-to-mood baseline priors
    const gLower = genre.toLowerCase();
    if (gLower.includes('lo-fi') || gLower.includes('r&b') || gLower.includes('soul') || gLower.includes('jazz')) {
      moodScores.Chill += 2;
      moodScores.Focus += 1;
    } else if (gLower.includes('ambient') || gLower.includes('classical')) {
      moodScores.Ambient += 2;
      moodScores.Focus += 2;
    } else if (gLower.includes('synthwave') || gLower.includes('latin') || gLower.includes('punjabi')) {
      moodScores.Groovy += 2;
      moodScores.Energetic += 1;
    } else if (gLower.includes('hip-hop') || gLower.includes('rap') || gLower.includes('electronic') || gLower.includes('rock')) {
      moodScores.Energetic += 2;
      moodScores.Groovy += 1;
    } else if (gLower.includes('pop') || gLower.includes('k-pop') || gLower.includes('j-pop')) {
      moodScores.Uplifting += 2;
      moodScores.Groovy += 1;
    } else if (gLower.includes('acoustic') || gLower.includes('bollywood') || gLower.includes('tamil') || gLower.includes('malayalam')) {
      moodScores.Melancholic += 1.5;
      moodScores.Chill += 1.5;
    }

    // BPM signal if known
    const bpm = track.bpm || this.estimateBpmForGenre(genre);
    if (bpm >= 124) moodScores.Energetic += 1.5;
    else if (bpm >= 105) moodScores.Groovy += 1;
    else if (bpm <= 76) moodScores.Ambient += 1;
    else if (bpm <= 88) moodScores.Chill += 1;

    let bestMood: TrackMood = track.mood || 'Chill';
    let bestScore = 0;
    (Object.entries(moodScores) as [TrackMood, number][]).forEach(([m, score]) => {
      if (score > bestScore) {
        bestScore = score;
        bestMood = m;
      }
    });
    mood = bestScore > 0 ? bestMood : track.mood || 'Chill';

    // 3. Vibe Tags & Human-Readable Summary
    const vibeTagMap: Record<TrackMood, string[]> = {
      Chill: ['Laid-Back', 'Smooth', 'Unwind'],
      Focus: ['Deep Work', 'Steady Flow', 'Clean'],
      Energetic: ['High Energy', 'Driving Beat', 'Hype'],
      Melancholic: ['Emotional', 'Late Night', 'Introspective'],
      Uplifting: ['Feel-Good', 'Bright', 'Upbeat'],
      Groovy: ['Rhythmic', 'Night Drive', 'Bounce'],
      Ambient: ['Atmospheric', 'Spatial', 'Dreamy'],
    };

    const vibeTags = [...vibeTagMap[mood]];
    if (intl.isInternational) vibeTags.push(intl.language);
    if (track.format === 'M4A' || track.format === 'AAC') vibeTags.push('M4A HQ');

    const vibeSummary = `${mood} ${genre} vibe · ${vibeTags.slice(0, 2).join(' & ')}`;

    return {
      genre,
      mood,
      bpm,
      vibeSummary,
      vibeTags,
      language: track.language || intl.language,
      culturalGenre: track.culturalGenre || intl.culturalGenre,
      isInternational: intl.isInternational,
    };
  }

  private estimateBpmForGenre(genre: string): number {
    const g = genre.toLowerCase();
    if (g.includes('ambient') || g.includes('classical')) return 70;
    if (g.includes('lo-fi') || g.includes('r&b') || g.includes('acoustic')) return 84;
    if (g.includes('hip-hop') || g.includes('rap') || g.includes('jazz')) return 96;
    if (g.includes('latin') || g.includes('indie')) return 106;
    if (g.includes('synthwave') || g.includes('pop') || g.includes('k-pop')) return 118;
    if (g.includes('electronic') || g.includes('rock') || g.includes('j-pop')) return 126;
    return 102;
  }

  /**
   * Builds a weighted Taste Profile from the user's library (prioritizing uploaded M4A/local and liked songs).
   */
  buildTasteProfile(libraryTracks: Track[], preferences?: UserPreferences): TasteProfile {
    const localTracks = libraryTracks.filter((t) => t.isLocal || t.format === 'M4A' || !t.id.startsWith('track-v'));
    const sourceTracks = localTracks.length > 0 ? localTracks : libraryTracks;
    const m4aCount = libraryTracks.filter((t) => t.format === 'M4A' || t.format === 'AAC').length;

    const genreWeights = new Map<string, number>();
    const moodWeights = new Map<TrackMood, number>();
    const artistWeights = new Map<string, number>();
    const languageWeights = new Map<string, number>();

    sourceTracks.forEach((t) => {
      const cls = this.classifyTrackAttributes(t);
      const weight =
        1 +
        (t.liked ? 2.5 : 0) +
        (t.format === 'M4A' || t.format === 'AAC' ? 0.75 : 0) +
        Math.min(3, (t.playCount || 0) * 0.2);

      genreWeights.set(cls.genre, (genreWeights.get(cls.genre) || 0) + weight);
      moodWeights.set(cls.mood, (moodWeights.get(cls.mood) || 0) + weight);
      languageWeights.set(cls.language, (languageWeights.get(cls.language) || 0) + weight);

      const artistClean = (t.artist || '').trim();
      if (artistClean && !GENERIC_ARTISTS.has(artistClean.toLowerCase())) {
        // Split collaborated artists on &, feat., comma
        const primaryArtist = artistClean.split(/\s*(?:&|,|feat\.?|ft\.?)\s*/i)[0].trim();
        if (primaryArtist && !GENERIC_ARTISTS.has(primaryArtist.toLowerCase())) {
          artistWeights.set(primaryArtist, (artistWeights.get(primaryArtist) || 0) + weight);
        }
      }
    });

    // Lightly blend user preference genres if library is sparse
    if (sourceTracks.length < 3 && preferences?.favoriteGenres) {
      preferences.favoriteGenres.forEach((g) => {
        genreWeights.set(g, (genreWeights.get(g) || 0) + 0.5);
      });
    }

    const sortTop = <T,>(map: Map<T, number>, limit: number): T[] =>
      Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([k]) => k);

    return {
      topGenres: sortTop(genreWeights, 5),
      topMoods: sortTop(moodWeights, 4),
      topArtists: sortTop(artistWeights, 5),
      topLanguages: sortTop(languageWeights, 3),
      m4aCount,
      localCount: localTracks.length,
      totalAnalyzed: sourceTracks.length,
    };
  }

  /**
   * Maps any freeform mood/vibe prompt (e.g., "Late Night Drive", "Workout", "Sad", "Study") to target TrackMoods.
   */
  private resolveMoodTargets(prompt?: string): TrackMood[] {
    if (!prompt || !prompt.trim()) return [];
    const matched: TrackMood[] = [];
    (Object.keys(MOOD_KEYWORDS) as TrackMood[]).forEach((m) => {
      if (MOOD_KEYWORDS[m].test(prompt)) {
        matched.push(m);
      }
    });
    return matched;
  }

  /**
   * Generates custom mood-based playlists directly from the user's uploaded M4A & local library.
   */
  async curateDailyPlaylists(
    libraryTracks: Track[],
    preferences: UserPreferences,
    targetMood?: string
  ): Promise<DailyMixResult> {
    if (!libraryTracks || libraryTracks.length === 0) {
      return { playlists: [] };
    }

    const enriched = libraryTracks.map((t) => ({
      track: t,
      cls: this.classifyTrackAttributes(t),
    }));

    const requestedMoods = this.resolveMoodTargets(targetMood || preferences?.dailyVibe);
    const playlists: DailyMixResult['playlists'] = [];

    // 1. Primary Custom Mood Playlist matching the user's explicit mood/vibe request
    if (targetMood && targetMood.trim()) {
      const q = targetMood.trim().toLowerCase();
      const scored = enriched
        .map(({ track, cls }) => {
          let score = 0;
          if (requestedMoods.includes(cls.mood)) score += 50;
          if (cls.genre.toLowerCase().includes(q) || q.includes(cls.genre.toLowerCase())) score += 35;
          if (cls.language.toLowerCase().includes(q)) score += 30;
          if (`${track.title} ${track.artist} ${track.album} ${cls.vibeSummary}`.toLowerCase().includes(q)) {
            score += 25;
          }
          if (track.liked) score += 10;
          if (track.format === 'M4A' || track.format === 'AAC') score += 5;
          return { track, cls, score };
        })
        .sort((a, b) => b.score - a.score);

      const matched = scored.filter((s) => s.score >= 25);
      const chosen = (matched.length > 0 ? matched : scored.slice(0, Math.min(12, scored.length))).map(
        (s) => s.track
      );
      const primaryMood = requestedMoods[0] || scored[0]?.cls.mood || 'Chill';

      playlists.push({
        title: `${targetMood.trim()} Mix`,
        description: `Custom ${primaryMood.toLowerCase()} playlist built from ${chosen.length} tracks in your library matching "${targetMood.trim()}".`,
        moodCategory: primaryMood,
        coverGradient: getMoodGradient(primaryMood),
        coverEmoji: getMoodEmoji(primaryMood),
        selectedTrackIds: chosen.map((t) => t.id),
      });
    }

    // 2. Group remaining library by classified Mood/Vibe for automatic daily mood mixes
    const moodBuckets = new Map<TrackMood, Track[]>();
    enriched.forEach(({ track, cls }) => {
      const list = moodBuckets.get(cls.mood) || [];
      list.push(track);
      moodBuckets.set(cls.mood, list);
    });

    const moodTitles: Record<TrackMood, { title: string; desc: string }> = {
      Chill: {
        title: 'Chill & Unwind Session',
        desc: 'Laid-back grooves, warm textures, and mellow rhythms from your uploaded tracks.',
      },
      Focus: {
        title: 'Deep Focus & Flow',
        desc: 'Steady tempos and uncluttered acoustics curated for work and study.',
      },
      Energetic: {
        title: 'High Energy & Drive',
        desc: 'Punchy drums and driving tempos to power workouts and momentum.',
      },
      Melancholic: {
        title: 'Late Night Melodies',
        desc: 'Emotional, atmospheric cuts for quiet reflections and rainy nights.',
      },
      Uplifting: {
        title: 'Feel-Good & Uplifting',
        desc: 'Bright melodies and upbeat rhythms to lift your energy.',
      },
      Groovy: {
        title: 'Midnight Groove & Rhythm',
        desc: 'Infectious basslines and syncopated beats for cruising and movement.',
      },
      Ambient: {
        title: 'Ambient Drift & Calm',
        desc: 'Spacious atmospheric soundscapes to clear your head.',
      },
    };

    const sortedMoodEntries = Array.from(moodBuckets.entries()).sort((a, b) => b[1].length - a[1].length);

    for (const [mood, tracksInMood] of sortedMoodEntries) {
      if (playlists.length >= 4) break;
      if (playlists.some((p) => p.moodCategory === mood)) continue;
      if (tracksInMood.length === 0) continue;

      const sorted = [...tracksInMood].sort(
        (a, b) => (b.liked ? 1 : 0) - (a.liked ? 1 : 0) || (b.playCount || 0) - (a.playCount || 0)
      );

      playlists.push({
        title: moodTitles[mood].title,
        description: `${moodTitles[mood].desc} (${sorted.length} track${sorted.length === 1 ? '' : 's'})`,
        moodCategory: mood,
        coverGradient: getMoodGradient(mood),
        coverEmoji: getMoodEmoji(mood),
        selectedTrackIds: sorted.map((t) => t.id),
      });
    }

    return { playlists };
  }

  /**
   * Automatically sorts uploaded M4A & local audio tracks into Genre and Mood/Vibe collections.
   */
  async organizeLibrary(libraryTracks: Track[], customGoal?: string): Promise<OrganizeResult> {
    if (!libraryTracks || libraryTracks.length === 0) {
      return { folders: [] };
    }

    const enriched = libraryTracks.map((t) => ({
      track: t,
      cls: this.classifyTrackAttributes(t),
    }));

    const folders: OrganizeResult['folders'] = [];

    // Optional custom goal collection first
    if (customGoal && customGoal.trim()) {
      const q = customGoal.trim().toLowerCase();
      const targetMoods = this.resolveMoodTargets(q);
      const matching = enriched
        .filter(({ track, cls }) => {
          const text = `${track.title} ${track.artist} ${track.album} ${cls.genre} ${cls.mood} ${cls.language}`.toLowerCase();
          return targetMoods.includes(cls.mood) || text.includes(q);
        })
        .map(({ track }) => track.id);

      if (matching.length > 0) {
        folders.push({
          folderName: `Custom: ${customGoal.trim().slice(0, 28)}`,
          description: `Sorted ${matching.length} tracks matching "${customGoal.trim()}".`,
          genreOrMood: targetMoods[0] || 'Custom Vibe',
          coverGradient: getMoodGradient(targetMoods[0] || 'Chill'),
          coverEmoji: '✨',
          trackIds: matching,
        });
      }
    }

    // 1. Sort by Mood / Vibe
    const moodMap = new Map<TrackMood, string[]>();
    const genreMap = new Map<string, string[]>();

    enriched.forEach(({ track, cls }) => {
      const mList = moodMap.get(cls.mood) || [];
      mList.push(track.id);
      moodMap.set(cls.mood, mList);

      const gList = genreMap.get(cls.genre) || [];
      gList.push(track.id);
      genreMap.set(cls.genre, gList);
    });

    Array.from(moodMap.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .forEach(([mood, ids]) => {
        folders.push({
          folderName: `${mood} Vibes`,
          description: `Auto-sorted ${ids.length} track${ids.length === 1 ? '' : 's'} with a ${mood.toLowerCase()} mood signature.`,
          genreOrMood: mood,
          coverGradient: getMoodGradient(mood),
          coverEmoji: getMoodEmoji(mood),
          trackIds: ids,
        });
      });

    // 2. Sort by Genre (top distinct genres)
    const genreGradients = [
      'from-emerald-600 via-teal-700 to-cyan-800',
      'from-purple-600 via-indigo-700 to-blue-900',
      'from-amber-600 via-orange-700 to-rose-800',
      'from-sky-600 via-blue-700 to-slate-900',
    ];

    Array.from(genreMap.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 6)
      .forEach(([genre, ids], idx) => {
        if (!folders.some((f) => f.folderName.toLowerCase() === genre.toLowerCase())) {
          folders.push({
            folderName: `${genre} Collection`,
            description: `${ids.length} ${genre} track${ids.length === 1 ? '' : 's'} grouped by genre and acoustic tags.`,
            genreOrMood: genre,
            coverGradient: genreGradients[idx % genreGradients.length],
            coverEmoji: '🎧',
            trackIds: ids,
          });
        }
      });

    return { folders };
  }

  async smartShuffle(
    libraryTracks: Track[],
    currentTrackId?: string,
    currentMood: string = 'Chill',
    _listeningHistory: any = {}
  ): Promise<SmartShuffleResult> {
    const tracks = [...libraryTracks];
    const current = tracks.find((t) => t.id === currentTrackId);
    const currentCls = current ? this.classifyTrackAttributes(current) : null;

    const scored = tracks
      .filter((t) => t.id !== currentTrackId)
      .map((t) => {
        const cls = this.classifyTrackAttributes(t);
        let score = Math.random() * 18;
        if (currentMood !== 'All' && cls.mood === currentMood) score += 40;
        if (currentCls && cls.genre === currentCls.genre) score += 25;
        if (currentCls && Math.abs(cls.bpm - currentCls.bpm) <= 15) score += 12;
        if (t.liked) score += 15;
        return { track: t, score };
      });

    scored.sort((a, b) => b.score - a.score);

    return {
      queueTrackIds: scored.map((s) => s.track.id),
      rationale: `Harmonically tuned to your ${currentMood} vibe with smooth tempo transitions.`,
    };
  }

  /**
   * Recommends REAL songs that are NOT on the user's device, based on their uploaded M4A/library taste profile.
   * Uses live public iTunes Search API when online (no API key required) + curated offline taste-matched catalog.
   */
  async fetchOnlineRecommendations(
    libraryTracks: Track[],
    preferences: UserPreferences,
    targetVibe?: string
  ): Promise<{ recommendations: OnlineRecommendation[]; tasteProfile: TasteProfile; source: 'online' | 'offline' }> {
    const tasteProfile = this.buildTasteProfile(libraryTracks, preferences);
    const requestedMoods = this.resolveMoodTargets(targetVibe);
    const targetMood: TrackMood | undefined = requestedMoods[0] || tasteProfile.topMoods[0];

    // Strict set of songs already on the user's device so we NEVER recommend a song they already own
    const ownedTitleArtistSet = new Set<string>();
    const ownedTitleSet = new Set<string>();
    libraryTracks.forEach((t) => {
      const nt = normalizeKey(t.title);
      const na = normalizeKey(t.artist);
      if (nt) {
        ownedTitleSet.add(nt);
        if (na) ownedTitleArtistSet.add(`${nt}::${na}`);
      }
    });

    const isAlreadyOnDevice = (title: string, artist: string): boolean => {
      const nt = normalizeKey(title);
      const na = normalizeKey(artist);
      if (!nt) return true;
      if (ownedTitleArtistSet.has(`${nt}::${na}`)) return true;
      if (nt.length >= 5 && ownedTitleSet.has(nt)) return true;
      return false;
    };

    const collected: OnlineRecommendation[] = [];
    const seenRecs = new Set<string>();
    let usedOnline = false;

    const pushIfNew = (rec: OnlineRecommendation) => {
      if (isAlreadyOnDevice(rec.title, rec.artist)) return;
      const key = `${normalizeKey(rec.title)}::${normalizeKey(rec.artist)}`;
      if (!key || seenRecs.has(key)) return;
      seenRecs.add(key);
      collected.push(rec);
    };

    // Tier 1: Live public iTunes Search API discovery (works offline-first: skipped cleanly if offline)
    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (isOnline) {
      const queries: { term: string; reason: string; country: string; baseScore: number }[] = [];
      const hasIndianTaste = tasteProfile.topLanguages.some((l) =>
        ['Tamil', 'Hindi', 'Telugu', 'Malayalam', 'Punjabi'].includes(l)
      );
      const defaultCountry = hasIndianTaste ? '&country=IN' : '';

      // Query top 2 favorite artists from the user's uploaded library
      tasteProfile.topArtists.slice(0, 2).forEach((artist, idx) => {
        queries.push({
          term: artist,
          reason: `More tracks by ${artist} matching your uploaded library — not on your device yet.`,
          country: defaultCountry,
          baseScore: 95 - idx * 2,
        });
      });

      // Query top genre + target mood/vibe
      const primaryGenre = tasteProfile.topGenres[0] || preferences.favoriteGenres[0] || 'Electronic';
      const moodQuery = targetVibe?.trim() || targetMood || 'Chill';
      queries.push({
        term: `${primaryGenre} ${moodQuery}`,
        reason: `Matches your ${moodQuery.toLowerCase()} mood and ${primaryGenre} taste profile.`,
        country: defaultCountry,
        baseScore: 91,
      });

      // Query secondary genre or international language
      if (tasteProfile.topLanguages[0] && tasteProfile.topLanguages[0] !== 'English') {
        queries.push({
          term: `${tasteProfile.topLanguages[0]} ${targetMood || 'melody'}`,
          reason: `Selected for your ${tasteProfile.topLanguages[0]} listening taste and ${
            (targetMood || 'chill').toLowerCase()
          } vibe.`,
          country: defaultCountry,
          baseScore: 93,
        });
      } else if (tasteProfile.topGenres[1]) {
        queries.push({
          term: `${tasteProfile.topGenres[1]} ${targetMood || ''}`.trim(),
          reason: `Inspired by the ${tasteProfile.topGenres[1]} tracks in your library.`,
          country: '',
          baseScore: 89,
        });
      }

      const fetchQuery = async (q: { term: string; reason: string; country: string; baseScore: number }) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3500);
          const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
            q.term
          )}&entity=song&limit=10${q.country}`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!res.ok) return [];
          const data = await res.json();
          if (!Array.isArray(data?.results)) return [];
          return data.results.map((item: any) => ({ item, q }));
        } catch {
          return [];
        }
      };

      const batchResults = await Promise.all(queries.map(fetchQuery));
      const flatResults = batchResults.flat();

      if (flatResults.length > 0) {
        usedOnline = true;
        for (const { item, q } of flatResults) {
          if (!item?.trackName || !item?.artistName) continue;
          const cls = this.classifyTrackAttributes({
            title: item.trackName,
            artist: item.artistName,
            album: item.collectionName,
            genre: item.primaryGenreName,
          });
          const moodBonus = targetMood && cls.mood === targetMood ? 3 : 0;
          pushIfNew({
            title: item.trackName,
            artist: item.artistName,
            album: item.collectionName || 'Single',
            genre: item.primaryGenreName || cls.genre,
            mood: cls.mood,
            matchReason: q.reason,
            similarityScore: Math.min(99, q.baseScore + moodBonus),
            suggestedTags: [...cls.vibeTags.slice(0, 2), 'Not on device'],
          });
          if (collected.length >= 8) break;
        }
      }
    }

    // Tier 2: Taste-scored offline curated catalog (fills remaining slots or powers full offline discovery)
    const scoredCatalog = CURATED_DISCOVERY_CATALOG.filter(
      (entry) => !isAlreadyOnDevice(entry.title, entry.artist)
    ).map((entry) => {
      let score = 70;
      const reasons: string[] = [];

      if (targetMood && entry.mood === targetMood) {
        score += 14;
        reasons.push(`${entry.mood.toLowerCase()} vibe`);
      } else if (tasteProfile.topMoods.includes(entry.mood)) {
        score += 9;
        reasons.push(`${entry.mood.toLowerCase()} mood`);
      }

      const genreMatch = tasteProfile.topGenres.find(
        (g) =>
          g.toLowerCase().includes(entry.genre.toLowerCase()) ||
          entry.genre.toLowerCase().includes(g.toLowerCase())
      );
      if (genreMatch) {
        score += 12;
        reasons.push(`${genreMatch} taste`);
      }

      if (tasteProfile.topLanguages.includes(entry.language)) {
        score += 6;
        if (entry.language !== 'English') {
          reasons.push(`${entry.language} catalog`);
        }
      }

      const artistMatch = tasteProfile.topArtists.find((a) =>
        entry.artist.toLowerCase().includes(a.toLowerCase())
      );
      if (artistMatch) {
        score += 15;
        reasons.unshift(`your ${artistMatch} tracks`);
      }

      if (targetVibe && targetVibe.trim()) {
        const q = targetVibe.trim().toLowerCase();
        if (`${entry.title} ${entry.artist} ${entry.genre} ${entry.mood} ${entry.tags.join(' ')}`.toLowerCase().includes(q)) {
          score += 10;
        }
      }

      const matchReason =
        reasons.length > 0
          ? `Recommended based on ${reasons.slice(0, 2).join(' & ')} — not on your device yet.`
          : `Curated ${entry.mood.toLowerCase()} ${entry.genre} pick tailored to expand your library.`;

      return {
        entry,
        score: Math.min(98, Math.round(score)),
        matchReason,
      };
    });

    scoredCatalog.sort((a, b) => b.score - a.score);

    for (const item of scoredCatalog) {
      if (collected.length >= 8) break;
      pushIfNew({
        title: item.entry.title,
        artist: item.entry.artist,
        album: item.entry.album,
        genre: item.entry.genre,
        mood: item.entry.mood,
        matchReason: item.matchReason,
        similarityScore: item.score,
        suggestedTags: [...item.entry.tags.slice(0, 2), 'Not on device'],
      });
    }

    collected.sort((a, b) => b.similarityScore - a.similarityScore);

    return {
      recommendations: collected.slice(0, 8),
      tasteProfile,
      source: usedOnline ? 'online' : 'offline',
    };
  }

  async analyzeTrack(filename: string, metadata?: Partial<Track>): Promise<{
    genre: string;
    mood: TrackMood;
    vibeSummary: string;
    suggestedBpm: number;
    language: string;
    culturalGenre: string;
  }> {
    const cls = this.classifyTrackAttributes({
      title: metadata?.title || filename.replace(/\.[^/.]+$/, ''),
      artist: metadata?.artist,
      album: metadata?.album,
      genre: metadata?.genre,
      bpm: metadata?.bpm,
      format: metadata?.format,
    });

    return {
      genre: cls.genre,
      mood: cls.mood,
      vibeSummary: cls.vibeSummary,
      suggestedBpm: cls.bpm,
      language: cls.language,
      culturalGenre: cls.culturalGenre,
    };
  }

  // Smart Playlist Maker: Sorts uploaded M4A & local songs by genre, mood/vibe, language, or custom prompt
  async makeSmartPlaylists(
    libraryTracks: Track[],
    options: {
      mode?: 'by-genre' | 'by-mood' | 'international' | 'auto-all' | 'custom';
      targetGenre?: string;
      targetMood?: string;
      targetLanguage?: string;
      customPrompt?: string;
    } = {}
  ): Promise<{
    playlists: {
      title: string;
      description: string;
      genreCategory: string;
      moodCategory?: string;
      languageCategory?: string;
      culturalContext?: string;
      coverGradient: string;
      coverEmoji?: string;
      selectedTrackIds: string[];
    }[];
  }> {
    const mode = options.mode || 'auto-all';
    const gradients = [
      'from-amber-600 via-rose-600 to-indigo-900',
      'from-cyan-600 via-blue-700 to-slate-900',
      'from-purple-600 via-pink-600 to-rose-900',
      'from-emerald-600 via-teal-700 to-zinc-900',
      'from-orange-600 via-amber-700 to-neutral-900',
      'from-fuchsia-600 via-indigo-700 to-slate-950',
    ];

    const langMap: Record<string, string[]> = {};
    const genreMap: Record<string, string[]> = {};
    const moodMap: Record<string, string[]> = {};

    const enriched = libraryTracks.map((t) => ({
      track: t,
      cls: this.classifyTrackAttributes(t),
    }));

    enriched.forEach(({ track, cls }) => {
      if (!langMap[cls.language]) langMap[cls.language] = [];
      langMap[cls.language].push(track.id);

      if (!genreMap[cls.genre]) genreMap[cls.genre] = [];
      genreMap[cls.genre].push(track.id);

      if (!moodMap[cls.mood]) moodMap[cls.mood] = [];
      moodMap[cls.mood].push(track.id);
    });

    const playlists: {
      title: string;
      description: string;
      genreCategory: string;
      moodCategory?: string;
      languageCategory?: string;
      culturalContext?: string;
      coverGradient: string;
      coverEmoji?: string;
      selectedTrackIds: string[];
    }[] = [];
    let idx = 0;

    // 1. Custom vibe / mood prompt
    if (options.customPrompt && options.customPrompt.trim().length > 0) {
      const prompt = options.customPrompt.trim();
      const query = prompt.toLowerCase();
      const targetMoods = this.resolveMoodTargets(query);

      const matchedIds = enriched
        .filter(({ track, cls }) => {
          const comb = `${track.title} ${track.artist} ${track.album} ${cls.genre} ${cls.mood} ${cls.language} ${cls.vibeSummary}`.toLowerCase();
          return (
            targetMoods.includes(cls.mood) ||
            comb.includes(query) ||
            query.split(/\s+/).some((q) => q.length > 2 && comb.includes(q))
          );
        })
        .map(({ track }) => track.id);

      const trackIds = matchedIds.length > 0 ? matchedIds : libraryTracks.map((t) => t.id);
      const primaryMood = targetMoods[0] || 'Custom';
      playlists.push({
        title: `Custom Vibe: ${prompt.slice(0, 30)}${prompt.length > 30 ? '...' : ''}`,
        description: `Custom playlist with ${trackIds.length} tracks matched to "${prompt}".`,
        genreCategory: 'Custom Vibe',
        moodCategory: primaryMood,
        languageCategory: 'Multilingual',
        culturalContext: `Tailored compilation sorted from your library for "${prompt}".`,
        coverGradient: getMoodGradient(primaryMood),
        coverEmoji: getMoodEmoji(primaryMood),
        selectedTrackIds: trackIds,
      });
      idx++;
    }

    // 2. Target Mood specific filter
    if (options.targetMood && options.targetMood !== 'All' && moodMap[options.targetMood]) {
      const ids = moodMap[options.targetMood];
      playlists.push({
        title: `${options.targetMood} Mood Mix`,
        description: `${ids.length} track${ids.length === 1 ? '' : 's'} sorted for a ${options.targetMood.toLowerCase()} vibe.`,
        genreCategory: `${options.targetMood} Vibe`,
        moodCategory: options.targetMood,
        languageCategory: 'Multilingual',
        culturalContext: `Curated ${options.targetMood.toLowerCase()} atmosphere from your local audio files.`,
        coverGradient: getMoodGradient(options.targetMood),
        coverEmoji: getMoodEmoji(options.targetMood),
        selectedTrackIds: ids,
      });
      idx++;
    }

    // 3. Target Genre specific filter
    if (options.targetGenre && options.targetGenre !== 'All' && genreMap[options.targetGenre]) {
      const ids = genreMap[options.targetGenre];
      playlists.push({
        title: `${options.targetGenre} Collection`,
        description: `All ${ids.length} ${options.targetGenre} track${ids.length === 1 ? '' : 's'} sorted from your library.`,
        genreCategory: options.targetGenre,
        languageCategory: 'Multilingual',
        culturalContext: `Signature ${options.targetGenre} soundscape.`,
        coverGradient: gradients[idx % gradients.length],
        coverEmoji: '🎧',
        selectedTrackIds: ids,
      });
      idx++;
    }

    // 4. Target Language specific filter
    if (options.targetLanguage && options.targetLanguage !== 'All' && langMap[options.targetLanguage]) {
      const ids = langMap[options.targetLanguage];
      playlists.push({
        title: `The Complete ${options.targetLanguage} Collection`,
        description: `All ${ids.length} ${options.targetLanguage} song${ids.length === 1 ? '' : 's'} in your library.`,
        genreCategory: `${options.targetLanguage} Regional`,
        languageCategory: options.targetLanguage,
        culturalContext: `Regional showcase for ${options.targetLanguage} music.`,
        coverGradient: gradients[idx % gradients.length],
        coverEmoji: options.targetLanguage === 'Tamil' ? '🪕' : '🌍',
        selectedTrackIds: ids,
      });
      idx++;
    }

    // 5. By Mood / Vibe mode or auto-all
    if (mode === 'by-mood' || mode === 'auto-all') {
      Object.entries(moodMap)
        .sort((a, b) => b[1].length - a[1].length)
        .forEach(([m, ids]) => {
          if (ids.length > 0 && !playlists.some((p) => p.moodCategory === m)) {
            playlists.push({
              title: `${m} Vibe Playlist`,
              description: `${ids.length} song${ids.length === 1 ? '' : 's'} matched to a ${m.toLowerCase()} mood from your uploaded audio.`,
              genreCategory: `${m} Vibe`,
              moodCategory: m,
              languageCategory: 'Multilingual',
              culturalContext: `${m} listening energy & tempo flow.`,
              coverGradient: getMoodGradient(m),
              coverEmoji: getMoodEmoji(m),
              selectedTrackIds: ids,
            });
            idx++;
          }
        });
    }

    // 6. By Genre mode or auto-all
    if (mode === 'by-genre' || mode === 'auto-all') {
      Object.entries(genreMap)
        .sort((a, b) => b[1].length - a[1].length)
        .forEach(([g, ids]) => {
          if (ids.length > 0 && !playlists.some((p) => p.genreCategory === g)) {
            playlists.push({
              title: `${g} Studio Essentials`,
              description: `Sorted mix of ${ids.length} ${g} track${ids.length === 1 ? '' : 's'} with cohesive genre energy.`,
              genreCategory: g,
              languageCategory: 'Multilingual',
              culturalContext: `Signature ${g} soundscape sorted from your device.`,
              coverGradient: gradients[idx % gradients.length],
              coverEmoji: '🎧',
              selectedTrackIds: ids,
            });
            idx++;
          }
        });
    }

    // 7. International mode or auto-all
    if (mode === 'international' || mode === 'auto-all') {
      Object.entries(langMap)
        .sort((a, b) => b[1].length - a[1].length)
        .forEach(([lang, ids]) => {
          if (
            ids.length > 0 &&
            (mode === 'international' || lang !== 'English') &&
            !playlists.some((p) => p.languageCategory === lang)
          ) {
            playlists.push({
              title: `${lang} Studio Selections`,
              description: `Acoustic compilation of ${ids.length} ${lang} song${ids.length === 1 ? '' : 's'} from your device library.`,
              genreCategory: `${lang} Regional`,
              languageCategory: lang,
              culturalContext: `Authentic ${lang} recordings sorted automatically.`,
              coverGradient: gradients[idx % gradients.length],
              coverEmoji: lang === 'Tamil' ? '🪕' : lang === 'Hindi' ? '🎵' : lang === 'Korean' ? '✨' : '🌍',
              selectedTrackIds: ids,
            });
            idx++;
          }
        });
    }

    // Safety fallback: ensure at least 1 playlist when tracks exist
    if (playlists.length === 0 && libraryTracks.length > 0) {
      playlists.push({
        title: 'Master Audio Collection',
        description: `All ${libraryTracks.length} tracks automatically grouped into a smart playlist.`,
        genreCategory: 'Full Library',
        languageCategory: 'Multilingual',
        culturalContext: 'Complete device library audio collection.',
        coverGradient: gradients[0],
        coverEmoji: '🎵',
        selectedTrackIds: libraryTracks.map((t) => t.id),
      });
    }

    return { playlists };
  }
}

export const aiService = new AiService();
