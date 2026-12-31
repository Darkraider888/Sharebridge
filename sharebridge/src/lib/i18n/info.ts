import type { Lang } from '../constants';

/**
 * The longer texts behind Settings > More information. They live apart from the main dictionaries,
 * so ordinary pages do not have to download them.
 */
export interface Block { title: string; text?: string; steps?: string[]; points?: string[] }

interface Info {
  guide: { intro: string; blood: Block[]; knowledge: Block[]; home: Block[]; faqTitle: string; faq: [string, string][] };
  safety: { intro: string; items: Block[]; badTitle: string; bad: string };
  emergency: { intro: string; numbers: { number: string; name: string; what: string }[]; note: string };
  about: { why: string[]; how: string; howTitle: string; not: string; notTitle: string; runBy: string; partner: string };
  guidelines: { intro: string; items: [string, string][]; after: string };
  privacy: { updated: string; intro: string; items: Block[] };
  terms: { updated: string; intro: string; items: Block[] };
}

const bn: Info = {
  guide: {
    intro: 'পোস্ট দেখা ও শেয়ার করতে অ্যাকাউন্ট লাগে না। পোস্ট দেওয়া, মন্তব্য বা মেসেজের জন্য একটি অ্যাকাউন্ট খুলুন। সবকিছু বিনামূল্যে।',
    blood: [
      { title: 'রক্ত প্রয়োজন হলে', steps: ['“রক্তের সন্ধান” খুলে “আমার রক্ত প্রয়োজন” চাপুন।', 'রক্তের গ্রুপ, হাসপাতাল ও সময় লিখুন। চাইলে ফোন নম্বর দিন।', 'প্রকাশ করে “শেয়ার করুন” চাপুন এবং পরিচিত গ্রুপগুলোতে পাঠান।', 'রক্ত পেয়ে গেলে পোস্ট খুলে “প্রয়োজন পূরণ হয়েছে” চাপুন, যাতে আর কেউ ফোন না করেন।'] },
      { title: 'রক্ত দিতে চাইলে', steps: ['একটি অনুরোধ খুলে “আমি রক্ত দিতে আগ্রহী” চাপুন, অথবা দেওয়া নম্বরে ফোন করুন।', 'হাসপাতালে গিয়ে রক্ত দিন। আপনি দিতে পারবেন কি না, সেখানেই পরীক্ষা করে জানাবে।', 'নিজের জেলার অনুরোধের খবর পেতে সেটিংস থেকে নোটিফিকেশন চালু করুন।'] },
    ],
    knowledge: [
      { title: 'কিছু শিখতে চাইলে', steps: ['“জ্ঞান বিনিময়” থেকে “আমি শিখতে চাই” খুলুন।', 'যাঁরা শেখাতে চান তাঁদের দেখুন, সনদ ও অভিজ্ঞতা যাচাই করুন।', 'পছন্দের কাউকে না পেলে কী শিখতে চান তা জানিয়ে পোস্ট দিন।'] },
      { title: 'কিছু শেখাতে চাইলে', steps: ['“আমি শেখাতে চাই” খুলুন।', 'এইচএসসি বা সমমানের একটি সনদের ছবি দিন। রোল, জন্মতারিখের মতো তথ্য ঢেকে দেওয়া যায়।', 'কী শেখাবেন, কখন শেখাবেন লিখে প্রকাশ করুন। কারও অনুমোদন লাগে না।'] },
    ],
    home: [
      { title: 'কিছু দিতে চাইলে', steps: ['“নতুন ঠিকানা” থেকে “আমি কিছু দিতে চাই” খুলুন।', 'জিনিসটির ছবি, অবস্থা ও এলাকা দিয়ে পোস্ট করুন।', 'আগ্রহী কারও সঙ্গে মেসেজে সময় ও জায়গা ঠিক করুন। দেওয়া হয়ে গেলে “হস্তান্তর সম্পন্ন” চাপুন।'] },
      { title: 'কিছু প্রয়োজন হলে', steps: ['“আমার কিছু প্রয়োজন” খুলে দেখুন কী কী পাওয়া যাচ্ছে।', 'না পেলে কী লাগবে লিখে পোস্ট দিন। কেন লাগবে, তা বলার দরকার নেই।'] },
    ],
    faqTitle: 'যা অনেকে জানতে চান',
    faq: [
      ['কোনো টাকা লাগে?', 'না। ShareBridge ব্যবহার করতে, রক্ত পেতে, শিখতে বা জিনিস নিতে কোনো টাকা লাগে না। কেউ টাকা চাইলে অভিযোগ করুন।'],
      ['আমার ফোন নম্বর কি সবাই দেখবেন?', 'শুধু রক্তের অনুরোধে আপনি নিজে নম্বর লিখলে সবাই দেখবেন। প্রবেশের নম্বর বা ইমেইল অন্য ব্যবহারকারীরা দেখতে পান না।'],
      ['পোস্ট বদলাব বা মুছব কীভাবে?', 'প্রোফাইল থেকে “আমার পোস্ট” খুলে পোস্টটি বেছে নিন। সেখানে সম্পাদনা, অবস্থা বদলানো ও মুছে ফেলার বোতাম আছে।'],
      ['কেউ বিরক্ত করলে কী করব?', 'মেসেজের তিন বিন্দুর মেনু থেকে তাঁকে ব্লক করুন এবং অভিযোগ পাঠান।'],
      ['প্রতিষ্ঠান বা ক্লাব কি যুক্ত হতে পারে?', 'পারে। “একটি প্রতিষ্ঠানের” অ্যাকাউন্ট খুলুন। তারপর যেকোনো শেখার বা জিনিসের পোস্টে জায়গা, উপকরণ বা স্বেচ্ছাশ্রমের প্রস্তাব দিতে পারবেন।'],
      ['শিশুরা কি ব্যবহার করতে পারে?', '১৮ বছরের কম বয়সীদের অ্যাকাউন্ট অভিভাবক খুলবেন। নতুন পোস্ট বা নতুন কারও সঙ্গে মেসেজ শুরু করতে অভিভাবকের পিন লাগে।'],
      ['লেখা ছোট লাগছে।', 'সেটিংস থেকে “লেখার আকার” বড় করে নিন।'],
      ['পাসওয়ার্ড ভুলে গেছি।', 'প্রবেশের পাতায় “পাসওয়ার্ড ভুলে গেছি” চাপুন।'],
    ],
  },
  safety: {
    intro: 'বেশিরভাগ মানুষ সাহায্য করতেই আসেন। তবু কয়েকটি বিষয়ে সতর্ক থাকুন।',
    items: [
      { title: 'রক্তের ক্ষেত্রে', points: ['রক্তের জন্য টাকা দেবেন না, নেবেনও না। “আগে গাড়িভাড়া পাঠান” বললে সাবধান হোন।', 'রক্ত দিতে শুধু হাসপাতাল বা অনুমোদিত রক্তকেন্দ্রে যান, কারও বাসায় নয়।', 'রওনা হওয়ার আগে পোস্টটি আবার দেখুন, রক্ত এখনও লাগবে কি না।', 'সন্দেহ হলে হাসপাতালে ফোন করে রোগীর প্রয়োজনের কথা নিশ্চিত করুন।'] },
      { title: 'দেখা করার সময়', points: ['দিনের বেলা, লোকজন আছে এমন জায়গায় দেখা করুন।', 'পরিবারের কাউকে জানিয়ে যান কোথায়, কার সঙ্গে দেখা করছেন।', 'বাড়ির ঠিকানা মন্তব্যে লিখবেন না। দরকার হলে শেষ মুহূর্তে মেসেজে দিন।', 'জিনিস নেওয়ার আগে দেখে নিন, বিশেষ করে বৈদ্যুতিক জিনিস।'] },
      { title: 'শিশুদের শেখার সময়', points: ['প্রথম কথা অভিভাবকই বলবেন।', 'ক্লাসে একজন অভিভাবক বা দায়িত্বশীল প্রাপ্তবয়স্ক থাকবেন। অনলাইন ক্লাসও খোলা জায়গায়, বড়দের চোখের সামনে হোক।', 'সনদ দেখলেই কাউকে নিরাপদ ধরে নেবেন না। আগে কথা বলুন, পরিচিতদের কাছে খোঁজ নিন।', 'শিশু অস্বস্তির কথা বললে সঙ্গে সঙ্গে ক্লাস বন্ধ করুন।'] },
      { title: 'মেসেজে', points: ['ওটিপি, পাসওয়ার্ড, বিকাশ বা নগদের পিন কাউকে দেবেন না। ShareBridge কখনও এসব চাইবে না।', 'জাতীয় পরিচয়পত্র বা ব্যাংকের তথ্য পাঠাবেন না।', 'অচেনা লিংকে চাপ দেবেন না।'] },
    ],
    badTitle: 'খারাপ কিছু ঘটলে', bad: 'আগে নিরাপদ জায়গায় যান। বিপদ হলে ৯৯৯ নম্বরে ফোন করুন। তারপর পোস্ট বা মেসেজের তিন বিন্দুর মেনু থেকে অভিযোগ পাঠান, আমরা ব্যবস্থা নেব।',
  },
  emergency: {
    intro: 'নম্বরে চাপ দিলেই ফোন যাবে। এগুলো সরকারি হেল্পলাইন, ShareBridge-এর নয়।',
    numbers: [
      { number: '999', name: 'জাতীয় জরুরি সেবা', what: 'পুলিশ, ফায়ার সার্ভিস ও অ্যাম্বুলেন্স' },
      { number: '16263', name: 'স্বাস্থ্য বাতায়ন', what: 'স্বাস্থ্য অধিদপ্তরের হেল্পলাইন, স্বাস্থ্যবিষয়ক পরামর্শ' },
      { number: '109', name: 'নারী ও শিশু নির্যাতন প্রতিরোধ', what: 'নির্যাতন বা হয়রানির শিকার নারী ও শিশুদের জন্য' },
      { number: '1098', name: 'চাইল্ড হেল্পলাইন', what: 'বিপদে পড়া শিশুদের জন্য' },
      { number: '333', name: 'জাতীয় তথ্য ও সেবা', what: 'সরকারি সেবা ও তথ্য' },
    ],
    note: 'রক্ত লাগলে আগে হাসপাতালের নিজস্ব রক্তকেন্দ্রে খোঁজ নিন। একই সঙ্গে এখানে অনুরোধ প্রকাশ করুন।',
  },
  about: {
    why: [
      'কোথাও একটি পরিবার মরিয়া হয়ে রক্ত খুঁজছে, অথচ কাছেই থাকা একজন রক্তদাতা সে কথা জানেন না। একটি শিশু শিখতে চায়, আর পাশের পাড়ায় কেউ শেখাতে চান। কারও আলমারিতে পড়ে আছে এমন কিছু, যা আরেকজনের খুব দরকার।',
      'অভাব সব সময় জিনিসের নয়। অনেক সময় শুধু একটি সংযোগের। ShareBridge সেই সংযোগটি তৈরি করে।',
    ],
    howTitle: 'কীভাবে কাজ করে', how: 'যাঁর প্রয়োজন তিনি জানান, যিনি পারেন তিনি সাড়া দেন, তারপর দুজনে কথা বলে ঠিক করেন। ব্যক্তি, শিক্ষার্থী, ক্লাব, এনজিও, হাসপাতাল বা স্কুল, সবাই একই প্রয়োজনে একসঙ্গে সাড়া দিতে পারেন। জাতিসংঘের টেকসই উন্নয়ন লক্ষ্য ১৭ (অংশীদারত্ব) থেকে এই ভাবনা এসেছে।',
    notTitle: 'আমরা যা নই', not: 'ShareBridge রক্তব্যাংক, হাসপাতাল, স্কুল, দোকান বা ডেলিভারি সেবা নয়। আমরা কোনো পোস্ট, মানুষ বা সনদ যাচাই করি না। রক্তদান, ক্লাস ও জিনিস হস্তান্তর হয় অ্যাপের বাইরে।',
    runBy: 'কারা চালান', partner: 'আপনার সংগঠন যুক্ত হতে চাইলে আমাদের জানান।',
  },
  guidelines: {
    intro: 'সবার সম্মান ও নিরাপত্তার জন্য কয়েকটি সহজ নিয়ম।',
    items: [
      ['সম্মান দিয়ে কথা বলুন', 'সাহায্য চাওয়া লজ্জার কিছু নয়। কাউকে ছোট করবেন না, কারণ জানতে চাপ দেবেন না।'],
      ['সবকিছু বিনামূল্যে', 'রক্ত, শেখানো বা জিনিসের জন্য টাকা, উপহার বা অন্য কিছু চাইবেন না।'],
      ['সত্য তথ্য দিন', 'ভুয়া অনুরোধ বা ভুয়া সনদ অন্যের ক্ষতি করে।'],
      ['ব্যক্তিগত তথ্য বাঁচিয়ে চলুন', 'অন্যের নাম, নম্বর, ঠিকানা বা রোগের বিবরণ তাঁর অনুমতি ছাড়া লিখবেন না।'],
      ['শিশুর নিরাপত্তা আগে', 'শিশুদের পক্ষে অভিভাবক যোগাযোগ করবেন।'],
      ['বিপজ্জনক বা অবৈধ কিছু নয়', 'অস্ত্র, মাদক, ওষুধ, তামাক, দাহ্য বা চোরাই জিনিস দেওয়া বা চাওয়া যাবে না।'],
      ['প্রচার নয়', 'ব্যবসা, রাজনীতি বা অন্য কিছুর প্রচারের জায়গা এটি নয়। একই পোস্ট বারবার দেবেন না।'],
    ],
    after: 'নিয়ম ভাঙলে মডারেটর পোস্ট সরাতে বা অ্যাকাউন্ট স্থগিত করতে পারেন। ভুল হয়েছে মনে হলে আমাদের লিখুন।',
  },
  privacy: {
    updated: '৩১ ডিসেম্বর ২০২৬', intro: 'আপনার কোন তথ্য আমরা রাখি, কেন রাখি, আর কে দেখতে পান।',
    items: [
      { title: 'আপনি যে তথ্য দেন', points: ['অ্যাকাউন্টের জন্য: নাম, মোবাইল নম্বর বা ইমেইল, পাসওয়ার্ড, জেলা। চাইলে ছবি, এলাকা ও পরিচিতি।', 'আপনার পোস্ট, মন্তব্য, মেসেজ ও ছবি।', 'শেখাতে চাইলে শিক্ষাগত যোগ্যতা ও সনদের ছবি।', 'শিশুর অ্যাকাউন্টে অভিভাবকের নাম ও পিন।'] },
      { title: 'কেন লাগে', text: 'শুধু ShareBridge চালাতে: আপনাকে প্রবেশ করাতে, পোস্ট দেখাতে, মানুষকে যুক্ত করতে এবং অপব্যবহার ঠেকাতে। আমরা তথ্য বিক্রি করি না, বিজ্ঞাপন দেখাই না।' },
      { title: 'সবাই যা দেখতে পান', text: 'নাম, ছবি, জেলা, এলাকা, পরিচিতি, পোস্ট, মন্তব্য ও প্রকাশ করা সনদ। রক্তের অনুরোধে আপনি নম্বর লিখলে সেটিও।' },
      { title: 'সবাই যা দেখতে পান না', points: ['প্রবেশের নম্বর বা ইমেইল এবং “ব্যক্তিগত যোগাযোগের তথ্য”। এগুলো শুধু আপনি ও পরিচালক দেখেন।', 'মেসেজ। শুধু দুজন অংশগ্রহণকারী দেখেন। কেউ অভিযোগ করলে মডারেটর অভিযুক্তের পাঠানো শেষ ৫টি মেসেজ দেখেন।', 'সনদের ঢেকে দেওয়া অংশ। আসল ছবি আপনার ফোনের বাইরে যায় না।', 'পাসওয়ার্ড ও পিন। এগুলো এমনভাবে রাখা হয় যে আমরাও পড়তে পারি না।'] },
      { title: 'পরিচালক যা করতে পারেন', text: 'পরিচালক সদস্যদের অ্যাকাউন্টের তথ্য, পোস্ট ও সনদ দেখতে, ঠিক করতে বা মুছতে পারেন, যেমন কেউ সাহায্য চাইলে, পাসওয়ার্ড ভুলে গেলে বা নিয়ম ভাঙলে। তিনি আপনার মেসেজ, পাসওয়ার্ড বা পিন দেখতে পান না।' },
      { title: 'রোগীর তথ্য', text: 'রক্তের অনুরোধে স্বাস্থ্যসংক্রান্ত তথ্য থাকতে পারে। তাই রোগী বা পরিবারের অনুমতি নিয়ে প্রকাশ করুন, রোগীর নাম লিখবেন না।' },
      { title: 'কতদিন রাখি', points: ['প্রয়োজন পূরণ হলে বা সময় শেষ হলে রক্তের অনুরোধের নম্বর সঙ্গে সঙ্গে পাতা থেকে সরে যায়, ৩০ দিন পরে পুরোপুরি মুছে যায়।', 'আমাদের লেখা বার্তা নিষ্পত্তির ১৮০ দিন পরে, অভিযোগ ১ বছর পরে মুছে যায়।', 'বাকি তথ্য থাকে যতদিন আপনি রাখেন। অ্যাকাউন্ট মুছলে আপনার পোস্ট, মন্তব্য, মেসেজ, ছবি ও সনদ মুছে যায়।', 'কেউ আগে কপি করে শেয়ার করলে সেই লেখা আমরা ফেরাতে পারি না।'] },
      { title: 'কুকি ও নোটিফিকেশন', text: 'প্রবেশ করা অবস্থা, ভাষা, থিম ও লেখার আকার মনে রাখতে কুকি লাগে। নজরদারির কোনো কুকি নেই। নোটিফিকেশন চালু করলে ব্রাউজার কোম্পানির (যেমন গুগল বা অ্যাপল) সেবার মাধ্যমে খবর যায়। তাতে মেসেজের লেখা থাকে না।' },
      { title: 'আপনার অধিকার', text: 'প্রোফাইল থেকে নিজের তথ্য দেখতে, ঠিক করতে ও মুছতে পারেন। না পারলে বা প্রশ্ন থাকলে আমাদের লিখুন।' },
    ],
  },
  terms: {
    updated: '৩১ ডিসেম্বর ২০২৬', intro: 'ShareBridge ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন।',
    items: [
      { title: 'কারা ব্যবহার করতে পারেন', text: '১৮ বছর বা তার বেশি বয়সী যে কেউ। ১৮ বছরের কম হলে অভিভাবক অ্যাকাউন্ট খুলবেন এবং দায়িত্ব নেবেন। একজনের তথ্য দিয়ে অন্যজন অ্যাকাউন্ট খুলবেন না।' },
      { title: 'আমরা শুধু যুক্ত করি', text: 'ShareBridge মানুষের মধ্যে তথ্য পৌঁছে দেয়। আমরা পোস্ট, পরিচয়, সনদ বা জিনিস যাচাই করি না। কার সঙ্গে যোগাযোগ করবেন, দেখা করবেন বা কী নেবেন, সে সিদ্ধান্ত আপনার।' },
      { title: 'চিকিৎসার বিষয়ে', text: 'এখানে কোনো চিকিৎসা পরামর্শ দেওয়া হয় না। রক্তদাতার যোগ্যতা, রক্ত পরীক্ষা ও রক্ত দেওয়া হাসপাতাল বা অনুমোদিত রক্তকেন্দ্রের দায়িত্ব। রক্ত পাওয়া যাবেই, এমন নিশ্চয়তা আমরা দিই না। জরুরি অবস্থায় শুধু ShareBridge-এর ওপর ভরসা করবেন না।' },
      { title: 'সবকিছু বিনামূল্যে', text: 'এখানে কেনাবেচা, ফি বা অনুদান তোলা যাবে না।' },
      { title: 'আপনার দায়িত্ব', points: ['সত্য তথ্য দেওয়া, এবং অন্যের তথ্য দিলে তাঁর অনুমতি নেওয়া।', 'কমিউনিটির নিয়ম ও দেশের আইন মেনে চলা।', 'নিজের পাসওয়ার্ড গোপন রাখা।'] },
      { title: 'আপনার লেখা ও ছবি', text: 'আপনার লেখা ও ছবি আপনারই থাকে। প্রকাশ করলে আমরা সেগুলো ShareBridge-এ দেখাতে পারি এবং অন্যরা লিংক শেয়ার করতে পারেন। মুছে দিলে আমরাও আর দেখাই না।' },
      { title: 'পোস্ট বা অ্যাকাউন্ট সরানো', text: 'নিয়ম ভাঙলে আমরা পোস্ট সরাতে বা অ্যাকাউন্ট স্থগিত করতে পারি। সিদ্ধান্তটি ভুল মনে হলে আমাদের জানান, আমরা আবার দেখব।' },
      { title: 'সীমাবদ্ধতা', text: 'আমরা ShareBridge চালু ও নিরাপদ রাখতে চেষ্টা করি, তবে সব সময় চালু থাকবে বা কোনো ভুল হবে না, এমন নিশ্চয়তা দিতে পারি না। ব্যবহারকারীদের মধ্যে যা ঘটে তার দায় আইনের সীমার মধ্যে তাঁদের নিজেদের।' },
      { title: 'শর্ত বদলালে', text: 'বড় কোনো পরিবর্তন হলে এই পাতায় নতুন তারিখ দিয়ে জানাব।' },
    ],
  },
};

const en: Info = {
  guide: {
    intro: 'You do not need an account to look at posts or share them. Create one to post, comment or send messages. Everything is free.',
    blood: [
      { title: 'If you need blood', steps: ['Open “Blood Connect” and press “I Need Blood”.', 'Enter the blood group, hospital and time. Add a phone number if you like.', 'Publish it, press “Share” and send it to the groups you know.', 'Once you have the blood, open the post and press “Resolved” so people stop calling.'] },
      { title: 'If you want to donate', steps: ['Open a request and press “I May Be Able to Donate”, or call the number given.', 'Donate at the hospital. They will check there whether you can.', 'To hear about requests in your district, turn on notifications in Settings.'] },
    ],
    knowledge: [
      { title: 'If you want to learn', steps: ['In “KnowledgeShare” open “I Want to Learn”.', 'Look through the people who teach, with their certificates and experience.', 'If nobody fits, post what you want to learn.'] },
      { title: 'If you want to teach', steps: ['Open “I Want to Teach”.', 'Add a photo of an HSC or equivalent certificate. You can cover details such as roll number and date of birth.', 'Write what and when you can teach, and publish. Nobody has to approve it.'] },
    ],
    home: [
      { title: 'If you want to give something', steps: ['In “SecondHome” open “I Want to Give”.', 'Post it with a photo, its condition and your area.', 'Agree on a time and place by message. When it is done, press “Handed Over”.'] },
      { title: 'If you need something', steps: ['Open “I Need Something” to see what is available.', 'If it is not there, post what you need. You do not have to say why.'] },
    ],
    faqTitle: 'Common questions',
    faq: [
      ['Does it cost anything?', 'No. Using ShareBridge, getting blood, learning and receiving things are all free. If someone asks for money, report them.'],
      ['Will everyone see my phone number?', 'Only if you type it into a blood request yourself. Other users cannot see the number or email you sign in with.'],
      ['How do I change or delete a post?', 'In your profile open “My posts” and choose the post. There you can edit it, change its status or delete it.'],
      ['What if someone bothers me?', 'Block them from the three-dot menu in the conversation, and send a report.'],
      ['Can an organization or club join?', 'Yes. Create an account for “An organization”. You can then offer a room, materials or volunteers on any learning or item post.'],
      ['Can children use it?', 'A guardian creates the account for anyone under 18. The guardian’s PIN is needed for each new post and to start messaging someone new.'],
      ['The text is too small.', 'Choose a larger “Text size” in Settings.'],
      ['I forgot my password.', 'Press “I forgot my password” on the sign-in page.'],
    ],
  },
  safety: {
    intro: 'Most people come here to help. Still, take care with a few things.',
    items: [
      { title: 'With blood', points: ['Never pay for blood and never accept payment. Be careful if someone says “send the fare first”.', 'Donate only at a hospital or licensed blood centre, never at someone’s home.', 'Before you set out, look at the post again to see whether blood is still needed.', 'If you are unsure, call the hospital to confirm the need.'] },
      { title: 'When you meet', points: ['Meet in daylight, in a place with other people around.', 'Tell someone in your family where you are going and whom you are meeting.', 'Do not write your home address in a comment. If it is needed, send it by message at the last moment.', 'Check things before you take them, especially anything electrical.'] },
      { title: 'When children learn', points: ['The guardian talks to the teacher first.', 'A guardian or responsible adult is present at classes. Online classes also take place in an open room where adults can see.', 'A certificate does not mean someone is safe. Talk to them and ask people who know them.', 'If a child feels uncomfortable, stop the class at once.'] },
      { title: 'In messages', points: ['Never give anyone a one-time code, a password, or your bKash or Nagad PIN. ShareBridge will never ask for them.', 'Do not send national ID or bank details.', 'Do not open links you do not recognise.'] },
    ],
    badTitle: 'If something bad happens', bad: 'Get to a safe place first. In danger, call 999. Then send a report from the three-dot menu beside the post or conversation, and we will act on it.',
  },
  emergency: {
    intro: 'Tap a number to call it. These are government helplines, not run by ShareBridge.',
    numbers: [
      { number: '999', name: 'National emergency service', what: 'Police, fire service and ambulance' },
      { number: '16263', name: 'Shastho Batayon', what: 'The health directorate’s helpline for health advice' },
      { number: '109', name: 'Violence against women and children', what: 'For women and children facing violence or harassment' },
      { number: '1098', name: 'Child helpline', what: 'For children in trouble' },
      { number: '333', name: 'National information and services', what: 'Government services and information' },
    ],
    note: 'If you need blood, ask the hospital’s own blood centre first, and publish a request here at the same time.',
  },
  about: {
    why: [
      'Somewhere a family is desperately searching for blood while a willing donor nearby does not know about it. A child wants to learn, and someone in the next neighbourhood wants to teach. Something lies unused in one person’s cupboard that another person badly needs.',
      'What is missing is not always the thing itself. Often it is only a connection. ShareBridge makes that connection.',
    ],
    howTitle: 'How it works', how: 'Someone says what they need, someone who can help responds, and the two of them arrange the rest. Individuals, students, clubs, NGOs, hospitals and schools can all answer the same need together. The idea comes from the United Nations’ Sustainable Development Goal 17, partnerships.',
    notTitle: 'What we are not', not: 'ShareBridge is not a blood bank, a hospital, a school, a shop or a delivery service. We do not check posts, people or certificates. Blood donation, classes and handovers take place outside the app.',
    runBy: 'Who runs it', partner: 'If your organization would like to join, let us know.',
  },
  guidelines: {
    intro: 'A few simple rules for everyone’s dignity and safety.',
    items: [
      ['Speak with respect', 'There is no shame in asking for help. Do not look down on anyone or press them for reasons.'],
      ['Everything is free', 'Do not ask for money, gifts or anything else for blood, teaching or belongings.'],
      ['Tell the truth', 'False requests and fake certificates hurt people.'],
      ['Protect private details', 'Do not write another person’s name, number, address or illness without their permission.'],
      ['Children’s safety comes first', 'Guardians handle communication for children.'],
      ['Nothing dangerous or illegal', 'Do not offer or ask for weapons, drugs, medicine, tobacco, flammable or stolen things.'],
      ['No advertising', 'This is not a place to promote a business, politics or anything else. Do not post the same thing again and again.'],
    ],
    after: 'If someone breaks the rules, a moderator can remove a post or suspend an account. If you think that was a mistake, write to us.',
  },
  privacy: {
    updated: '31 December 2026', intro: 'What we keep about you, why, and who can see it.',
    items: [
      { title: 'What you give us', points: ['For an account: your name, mobile number or email, password and district. If you like, also a photo, your area and an introduction.', 'Your posts, comments, messages and photos.', 'If you teach, your qualifications and photos of certificates.', 'On a child’s account, the guardian’s name and PIN.'] },
      { title: 'Why we need it', text: 'Only to run ShareBridge: to sign you in, show posts, connect people and prevent misuse. We do not sell information or show advertising.' },
      { title: 'What everyone can see', text: 'Your name, photo, district, area, introduction, posts, comments and published certificates. Also a number, if you type one into a blood request.' },
      { title: 'What is not public', points: ['The number or email you sign in with, and your “private contact details”. Only you and the administrator see these.', 'Messages. Only the two people in the conversation see them. If one of them makes a report, a moderator sees the last 5 messages sent by the reported person.', 'The covered parts of certificates. The original photo never leaves your device.', 'Passwords and PINs. They are stored in a way that even we cannot read.'] },
      { title: 'What the administrator can do', text: 'The administrator can see, correct or delete members’ account details, posts and certificates, for example when someone asks for help, forgets a password or breaks the rules. They cannot see your messages, password or PIN.' },
      { title: 'Patient information', text: 'A blood request can contain health information. Publish it only with the patient’s or family’s permission, and do not write the patient’s name.' },
      { title: 'How long we keep it', points: ['When a need is met or its time passes, the numbers in a blood request disappear from the page at once and are deleted completely after 30 days.', 'Messages to our team are deleted 180 days after they are dealt with, and reports after 1 year.', 'Everything else stays as long as you keep it. Deleting your account deletes your posts, comments, messages, photos and certificates.', 'We cannot take back text that someone already copied and shared.'] },
      { title: 'Cookies and notifications', text: 'Cookies remember that you are signed in, and your language, appearance and text size. There are no tracking cookies. If you turn on notifications, they are delivered through your browser maker’s service (such as Google or Apple). They never contain the words of a message.' },
      { title: 'Your rights', text: 'You can see, correct and delete your information in your profile. If you cannot, or have a question, write to us.' },
    ],
  },
  terms: {
    updated: '31 December 2026', intro: 'By using ShareBridge you accept these terms.',
    items: [
      { title: 'Who can use it', text: 'Anyone aged 18 or over. For anyone younger, a guardian creates the account and takes responsibility for it. Do not create an account with another person’s details.' },
      { title: 'We only connect people', text: 'ShareBridge passes information between people. We do not check posts, identities, certificates or items. Whom you contact, whom you meet and what you accept is your decision.' },
      { title: 'Medical matters', text: 'We give no medical advice. Donor eligibility, blood testing and transfusion are the responsibility of the hospital or licensed blood centre. We do not promise that blood will be found. In an emergency, do not rely on ShareBridge alone.' },
      { title: 'Everything is free', text: 'Buying, selling, charging fees and collecting donations are not allowed here.' },
      { title: 'Your responsibilities', points: ['Give true information, and get permission before sharing someone else’s.', 'Follow the community rules and the law.', 'Keep your password secret.'] },
      { title: 'Your words and photos', text: 'They remain yours. When you publish them, we may show them on ShareBridge and others may share the link. When you delete them, we stop showing them.' },
      { title: 'Removing posts and accounts', text: 'If the rules are broken, we can remove a post or suspend an account. If you think a decision was wrong, tell us and we will look again.' },
      { title: 'Limits', text: 'We try to keep ShareBridge running and safe, but we cannot promise that it will always be available or free of errors. As far as the law allows, people are responsible for what happens between them.' },
      { title: 'If the terms change', text: 'We will show any important change on this page with a new date.' },
    ],
  },
};

export const info: Record<Lang, Info> = { bn, en };
