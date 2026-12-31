export const LANGS = ['bn', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const TEXT_SIZES = ['normal', 'large', 'xlarge', 'huge'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
/** Shows a real minus sign, which is much easier to read than a hyphen. */
export const showGroup = (g: string) => g.replace('-', '−');

export const URGENCIES = ['now', 'day', 'planned'] as const;
export type Urgency = (typeof URGENCIES)[number];

export const KINDS = ['blood', 'learn', 'teach', 'need', 'give'] as const;
export type Kind = (typeof KINDS)[number];
export type Module = 'blood' | 'knowledge' | 'home' | 'plain';

export const moduleOf = (kind: Kind): Module =>
  kind === 'blood' ? 'blood' : kind === 'learn' || kind === 'teach' ? 'knowledge' : 'home';

export const basePath = (kind: Kind): string =>
  kind === 'blood' ? '/blood' : kind === 'learn' || kind === 'teach' ? '/knowledge' : '/secondhome';

export const postPath = (kind: Kind, id: string): string => `${basePath(kind)}/${id}`;

/** The statuses an owner can choose. "expired" (blood) and "paused" (teaching) are worked out by the server. */
export const STATUSES = {
  blood: ['open', 'coordinating', 'resolved'],
  learn: ['open', 'coordinating', 'completed'],
  teach: ['open', 'coordinating', 'completed'],
  need: ['open', 'coordinating', 'fulfilled'],
  give: ['available', 'reserved', 'handed_over'],
} as const satisfies Record<Kind, readonly string[]>;

export type Status =
  | 'open' | 'coordinating' | 'resolved' | 'expired' | 'completed'
  | 'fulfilled' | 'available' | 'reserved' | 'handed_over' | 'paused';

export const CLOSED_STATUSES: readonly string[] = ['resolved', 'expired', 'completed', 'fulfilled', 'handed_over', 'paused'];
export const isClosed = (s: string) => CLOSED_STATUSES.includes(s);

export const EDU_CATEGORIES = ['academic', 'creative', 'technical', 'practical', 'other'] as const;
export type EduCategory = (typeof EDU_CATEGORIES)[number];

export const EDU_SUBJECTS: Record<EduCategory, readonly string[]> = {
  academic: ['mathematics', 'science', 'bangla', 'english', 'languages', 'school', 'literacy'],
  creative: ['singing', 'dancing', 'drawing', 'painting', 'instruments', 'photography', 'writing', 'crafts'],
  technical: ['computer', 'programming', 'graphic', 'technology', 'digital'],
  practical: ['gardening', 'sewing', 'cooking', 'handicrafts', 'lifeskills'],
  other: [],
};

export const LEVELS = ['starting', 'some', 'good', 'mixed'] as const;
export const MODES = ['in_person', 'online', 'either'] as const;
export const GROUP_SIZES = ['one', 'group', 'community', 'any'] as const;

export const QUALIFICATIONS = ['hsc', 'equivalent', 'undergraduate', 'graduate', 'higher'] as const;
export const DOC_CATEGORIES = ['academic', 'skill', 'work'] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];
export const DOC_TYPES: Record<DocCategory, readonly string[]> = {
  academic: ['hsc', 'equivalent', 'undergraduate', 'graduate', 'higher'],
  skill: ['music', 'dance', 'art', 'technical', 'professional', 'achievement'],
  work: ['sample'],
};

export const ITEM_CATEGORIES = [
  'clothing', 'books', 'education', 'furniture', 'kitchen', 'household',
  'electronics', 'plants', 'gardening', 'instruments', 'art', 'other',
] as const;
export const CONDITIONS = ['like_new', 'good', 'fair', 'repair'] as const;
export const DELIVERY = ['pickup', 'arranged', 'either'] as const;

export const ACCOUNT_TYPES = ['individual', 'volunteer', 'organization', 'child'] as const;
export const ORG_TYPES = ['ngo', 'university', 'school', 'hospital', 'club', 'community', 'other'] as const;

export const CONTRIBUTION_KINDS = {
  knowledge: ['space', 'furniture', 'materials', 'time', 'refer'],
  home: ['transport', 'collection', 'materials', 'time', 'refer'],
} as const;
export const ALL_CONTRIBUTIONS = ['space', 'furniture', 'materials', 'time', 'refer', 'transport', 'collection'] as const;

export const REPORT_REASONS = ['harmful', 'fraud', 'fake_document', 'privacy', 'child_safety', 'money', 'spam', 'other'] as const;

export const CONTACT_TOPICS = ['question', 'problem', 'idea', 'partner', 'other'] as const;

export const PHOTO_LIMIT = 4;
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export const DISTRICTS: Record<string, { bn: string; en: string }> = {
  dhaka: { bn: 'ঢাকা', en: 'Dhaka' }, gazipur: { bn: 'গাজীপুর', en: 'Gazipur' },
  narayanganj: { bn: 'নারায়ণগঞ্জ', en: 'Narayanganj' }, narsingdi: { bn: 'নরসিংদী', en: 'Narsingdi' },
  manikganj: { bn: 'মানিকগঞ্জ', en: 'Manikganj' }, munshiganj: { bn: 'মুন্সিগঞ্জ', en: 'Munshiganj' },
  tangail: { bn: 'টাঙ্গাইল', en: 'Tangail' }, kishoreganj: { bn: 'কিশোরগঞ্জ', en: 'Kishoreganj' },
  faridpur: { bn: 'ফরিদপুর', en: 'Faridpur' }, gopalganj: { bn: 'গোপালগঞ্জ', en: 'Gopalganj' },
  madaripur: { bn: 'মাদারীপুর', en: 'Madaripur' }, rajbari: { bn: 'রাজবাড়ী', en: 'Rajbari' },
  shariatpur: { bn: 'শরীয়তপুর', en: 'Shariatpur' },
  chattogram: { bn: 'চট্টগ্রাম', en: 'Chattogram' }, coxsbazar: { bn: 'কক্সবাজার', en: "Cox's Bazar" },
  cumilla: { bn: 'কুমিল্লা', en: 'Cumilla' }, brahmanbaria: { bn: 'ব্রাহ্মণবাড়িয়া', en: 'Brahmanbaria' },
  chandpur: { bn: 'চাঁদপুর', en: 'Chandpur' }, feni: { bn: 'ফেনী', en: 'Feni' },
  lakshmipur: { bn: 'লক্ষ্মীপুর', en: 'Lakshmipur' }, noakhali: { bn: 'নোয়াখালী', en: 'Noakhali' },
  khagrachhari: { bn: 'খাগড়াছড়ি', en: 'Khagrachhari' }, rangamati: { bn: 'রাঙ্গামাটি', en: 'Rangamati' },
  bandarban: { bn: 'বান্দরবান', en: 'Bandarban' },
  rajshahi: { bn: 'রাজশাহী', en: 'Rajshahi' }, bogura: { bn: 'বগুড়া', en: 'Bogura' },
  pabna: { bn: 'পাবনা', en: 'Pabna' }, sirajganj: { bn: 'সিরাজগঞ্জ', en: 'Sirajganj' },
  natore: { bn: 'নাটোর', en: 'Natore' }, naogaon: { bn: 'নওগাঁ', en: 'Naogaon' },
  chapainawabganj: { bn: 'চাঁপাইনবাবগঞ্জ', en: 'Chapainawabganj' }, joypurhat: { bn: 'জয়পুরহাট', en: 'Joypurhat' },
  khulna: { bn: 'খুলনা', en: 'Khulna' }, jashore: { bn: 'যশোর', en: 'Jashore' },
  satkhira: { bn: 'সাতক্ষীরা', en: 'Satkhira' }, bagerhat: { bn: 'বাগেরহাট', en: 'Bagerhat' },
  kushtia: { bn: 'কুষ্টিয়া', en: 'Kushtia' }, chuadanga: { bn: 'চুয়াডাঙ্গা', en: 'Chuadanga' },
  meherpur: { bn: 'মেহেরপুর', en: 'Meherpur' }, jhenaidah: { bn: 'ঝিনাইদহ', en: 'Jhenaidah' },
  magura: { bn: 'মাগুরা', en: 'Magura' }, narail: { bn: 'নড়াইল', en: 'Narail' },
  barishal: { bn: 'বরিশাল', en: 'Barishal' }, bhola: { bn: 'ভোলা', en: 'Bhola' },
  patuakhali: { bn: 'পটুয়াখালী', en: 'Patuakhali' }, pirojpur: { bn: 'পিরোজপুর', en: 'Pirojpur' },
  jhalokathi: { bn: 'ঝালকাঠি', en: 'Jhalokathi' }, barguna: { bn: 'বরগুনা', en: 'Barguna' },
  sylhet: { bn: 'সিলেট', en: 'Sylhet' }, moulvibazar: { bn: 'মৌলভীবাজার', en: 'Moulvibazar' },
  habiganj: { bn: 'হবিগঞ্জ', en: 'Habiganj' }, sunamganj: { bn: 'সুনামগঞ্জ', en: 'Sunamganj' },
  rangpur: { bn: 'রংপুর', en: 'Rangpur' }, dinajpur: { bn: 'দিনাজপুর', en: 'Dinajpur' },
  gaibandha: { bn: 'গাইবান্ধা', en: 'Gaibandha' }, kurigram: { bn: 'কুড়িগ্রাম', en: 'Kurigram' },
  lalmonirhat: { bn: 'লালমনিরহাট', en: 'Lalmonirhat' }, nilphamari: { bn: 'নীলফামারী', en: 'Nilphamari' },
  panchagarh: { bn: 'পঞ্চগড়', en: 'Panchagarh' }, thakurgaon: { bn: 'ঠাকুরগাঁও', en: 'Thakurgaon' },
  mymensingh: { bn: 'ময়মনসিংহ', en: 'Mymensingh' }, jamalpur: { bn: 'জামালপুর', en: 'Jamalpur' },
  netrokona: { bn: 'নেত্রকোনা', en: 'Netrokona' }, sherpur: { bn: 'শেরপুর', en: 'Sherpur' },
};
export const DISTRICT_KEYS = Object.keys(DISTRICTS);
