import type { UiLanguage } from './validation';

export type TranslationKey =
  | 'navHome'
  | 'navChat'
  | 'navTools'
  | 'navHistory'
  | 'navProfile'
  | 'navCreative'
  | 'navCoding'
  | 'navYoutube'
  | 'navStudy'
  | 'navStory'
  | 'navTranslator'
  | 'navSmartTools'
  | 'navAdmin'
  | 'newChat'
  | 'searchHistory'
  | 'recentHistory'
  | 'welcomeGreeting'
  | 'tagline'
  | 'aiSearchPlaceholder'
  | 'askAi'
  | 'quickActions'
  | 'featuredTools'
  | 'recentConversations'
  | 'notifications'
  | 'noNotifications'
  | 'signInGoogle'
  | 'signOut'
  | 'installApp'
  | 'send'
  | 'stop'
  | 'regenerate'
  | 'copy'
  | 'copied'
  | 'listen'
  | 'exportChat'
  | 'languageLabel'
  | 'languageSubtitle'
  | 'themeLabel'
  | 'themeSubtitle'
  | 'settingsSaved'
  | 'previewNotice'
  | 'offlineNotice';

const DICTIONARY: Record<UiLanguage, Record<TranslationKey, string>> = {
  en: {
    navHome: 'Home',
    navChat: 'AI Chat',
    navTools: 'AI Tools',
    navHistory: 'History',
    navProfile: 'Profile',
    navCreative: 'Creative Studio',
    navCoding: 'AI Coding Lab',
    navYoutube: 'YouTube Studio',
    navStudy: 'Study Assistant',
    navStory: 'Story Generator',
    navTranslator: 'AI Translator',
    navSmartTools: 'Smart Tools',
    navAdmin: 'Admin Console',
    newChat: 'New Chat',
    searchHistory: 'Search history...',
    recentHistory: 'Recent History',
    welcomeGreeting: 'Welcome back',
    tagline: 'Your Smart AI. Your Digital World.',
    aiSearchPlaceholder: 'Ask AGS AI anything, paste code, or describe what to build...',
    askAi: 'Ask AI',
    quickActions: 'Quick Actions',
    featuredTools: 'Featured AI Tools',
    recentConversations: 'Recent Conversations',
    notifications: 'Notifications',
    noNotifications: 'All systems nominal. No unread alerts.',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign Out',
    installApp: 'Install App',
    send: 'Send',
    stop: 'Stop',
    regenerate: 'Regenerate',
    copy: 'Copy',
    copied: 'Copied',
    listen: 'Listen',
    exportChat: 'Export',
    languageLabel: 'Interface Language',
    languageSubtitle: 'Switch navigation, buttons, and workspace labels across English, Hindi, and Marathi.',
    themeLabel: 'Interface Theme',
    themeSubtitle: 'Switch between deep navy dark mode and clean daylight mode.',
    settingsSaved: 'Saved to Firestore',
    previewNotice: 'Preview mode active. Sign in with Google to stream live AI responses and sync to Firestore.',
    offlineNotice: 'Offline Mode — Cached workspace is active.',
  },
  hi: {
    navHome: 'होम',
    navChat: 'AI चैट',
    navTools: 'AI टूल्स',
    navHistory: 'इतिहास',
    navProfile: 'प्रोफ़ाइल',
    navCreative: 'क्रिएटिव स्टूडियो',
    navCoding: 'AI कोडिंग लैब',
    navYoutube: 'यूट्यूब स्टूडियो',
    navStudy: 'स्टडी असिस्टेंट',
    navStory: 'स्टोरी जनरेटर',
    navTranslator: 'AI अनुवादक',
    navSmartTools: 'स्मार्ट टूल्स',
    navAdmin: 'एडमिन पैनल',
    newChat: 'नई चैट',
    searchHistory: 'इतिहास खोजें...',
    recentHistory: 'हाल का इतिहास',
    welcomeGreeting: 'वापसी पर स्वागत है',
    tagline: 'आपका स्मार्ट AI. आपकी डिजिटल दुनिया.',
    aiSearchPlaceholder: 'AGS AI से कुछ भी पूछें, कोड पेस्ट करें, या नया विचार लिखें...',
    askAi: 'AI से पूछें',
    quickActions: 'त्वरित कार्य',
    featuredTools: 'प्रमुख AI टूल्स',
    recentConversations: 'हाल की बातचीत',
    notifications: 'सूचनाएं',
    noNotifications: 'सभी सेवाएं सामान्य हैं। कोई नई सूचना नहीं है।',
    signInGoogle: 'Google से साइन इन करें',
    signOut: 'साइन आउट',
    installApp: 'ऐप इंस्टॉल करें',
    send: 'भेजें',
    stop: 'रोकें',
    regenerate: 'पुनः लिखें',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    listen: 'सुनें',
    exportChat: 'एक्सपोर्ट',
    languageLabel: 'इंटरफ़ेस भाषा',
    languageSubtitle: 'अंग्रेजी, हिंदी और मराठी में नेविगेशन, बटन और सिस्टम संदेश बदलें।',
    themeLabel: 'इंटरफ़ेस थीम',
    themeSubtitle: 'गहरे नेवी डार्क मोड और लाइट मोड के बीच बदलें।',
    settingsSaved: 'Firestore में सहेजा गया',
    previewNotice: 'प्रीव्यू मोड सक्रिय है। लाइव AI उत्तर और इतिहास सहेजने के लिए Google से साइन इन करें।',
    offlineNotice: 'ऑफ़लाइन मोड — कैश्ड कार्यक्षेत्र सक्रिय है।',
  },
  mr: {
    navHome: 'होम',
    navChat: 'AI चॅट',
    navTools: 'AI साधने',
    navHistory: 'इतिहास',
    navProfile: 'प्रोफाइल',
    navCreative: 'क्रिएटिव्ह स्टुडिओ',
    navCoding: 'AI कोडिंग लॅब',
    navYoutube: 'यूट्यूब स्टुडिओ',
    navStudy: 'अभ्यास सहाय्यक',
    navStory: 'कथा जनरेटर',
    navTranslator: 'AI अनुवादक',
    navSmartTools: 'स्मार्ट साधने',
    navAdmin: 'अ‍ॅडमिन डॅशबोर्ड',
    newChat: 'नवीन चॅट',
    searchHistory: 'इतिहास शोधा...',
    recentHistory: 'अलीकडील इतिहास',
    welcomeGreeting: 'पुन्हा स्वागत आहे',
    tagline: 'तुमचा स्मार्ट AI. तुमचे डिजिटल जग.',
    aiSearchPlaceholder: 'AGS AI ला काहीही विचारा, कोड पेस्ट करा किंवा कल्पना लिहा...',
    askAi: 'AI ला विचारा',
    quickActions: 'जलद कृती',
    featuredTools: 'मुख्य AI साधने',
    recentConversations: 'अलीकडील संभाषणे',
    notifications: 'सूचना',
    noNotifications: 'सर्व प्रणाली सुरळीत आहेत. कोणतीही नवीन सूचना नाही.',
    signInGoogle: 'Google ने साइन इन करा',
    signOut: 'साइन आउट',
    installApp: 'अ‍ॅप इन्स्टॉल करा',
    send: 'पाठवा',
    stop: 'थांबवा',
    regenerate: 'पुन्हा तयार करा',
    copy: 'कॉपी करा',
    copied: 'कॉपी झाले',
    listen: 'ऐका',
    exportChat: 'एक्सपोर्ट',
    languageLabel: 'इंटरफेस भाषा',
    languageSubtitle: 'इंग्रजी, हिंदी आणि मराठीमध्ये नेव्हिगेशन, बटणे आणि सिस्टम संदेश बदला.',
    themeLabel: 'इंटरफेस थीम',
    themeSubtitle: 'डार्क नेव्ही मोड आणि लाइट मोड दरम्यान स्विच करा.',
    settingsSaved: 'Firestore मध्ये जतन केले',
    previewNotice: 'प्रीव्ह्यू मोड सुरू आहे. थेट AI उत्तरे आणि इतिहास जतन करण्यासाठी Google ने साइन इन करा.',
    offlineNotice: 'ऑफलाइन मोड — कॅश केलेले कार्यक्षेत्र सक्रिय आहे.',
  },
};

export function t(lang: UiLanguage | undefined, key: TranslationKey): string {
  const safeLang: UiLanguage = lang === 'hi' || lang === 'mr' ? lang : 'en';
  return DICTIONARY[safeLang][key] ?? DICTIONARY.en[key];
}

export const ALL_TRANSLATION_KEYS = Object.keys(DICTIONARY.en) as TranslationKey[];
export const UI_LANGUAGES: Array<{ id: UiLanguage; label: string; nativeLabel: string }> = [
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];
