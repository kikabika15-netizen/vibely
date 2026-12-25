import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
  type ChangeEvent,
  type CSSProperties,
} from 'react';
import {
  createClient,
  type User,
  type SupabaseClient,
  type Session,
} from '@supabase/supabase-js';
import { supabase } from './supabase';
import RoomSystem from './RoomSystem';

const BUCKET = 'vibely-media';
const SIGNED_URL_SECONDS = 60 * 60;
const SHARE_POST_PREFIX = '::VIBELY_POST_SHARE::';
const CHAT_IMAGE_PREFIX = '::VIBELY_CHAT_IMAGE::';
const CHAT_AUDIO_PREFIX = '::VIBELY_CHAT_AUDIO::';

type Language = 'ar' | 'fr' | 'en';
type TranslationKey = keyof typeof translations.ar;

type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  cover_path: string | null;
  website_url: string | null;
  tiktok_url: string | null;
  youtube_url: string | null;
  is_private: boolean;
  connection_lists_public?: boolean;
};

type ConnectionPerson = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  connection_lists_public: boolean;
};

type Post = {
  id: string;
  user_id: string;
  image_path: string;
  media_type: string;
  caption: string;
  created_at: string;
};

type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  read_at?: string | null;
  is_pinned?: boolean;
  deleted_for?: string[];
};

type Conversation = {
  person: Profile;
  lastMessage: Message;
  unreadCount: number;
};

type Notice = {
  id: string;
  actor_id: string;
  type: string;
  created_at: string;
  read_at: string | null;
};

type SavedAccount = {
  id: string;
  email: string;
  label: string;
};

type ThemeMode = 'dark' | 'light';
type AccentTheme = 'pink' | 'sky' | 'navy' | 'green' | 'beige' | 'brown' | 'purple' | 'blue' | 'rainbow';

type Story = {
  id: string;
  user_id: string;
  media_path: string;
  media_type: string;
  caption: string;
  created_at: string;
  expires_at: string;
};

type ChatGroup = {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
};

type GroupMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

function readSavedAccounts(): SavedAccount[] {
  try {
    const value = JSON.parse(
      localStorage.getItem('vibely-saved-accounts') || '[]'
    );

    if (!Array.isArray(value)) return [];

    return value
      .filter(
        (item): item is SavedAccount =>
          item && typeof item.id === 'string' && typeof item.email === 'string'
      )
      .slice(0, 5);
  } catch {
    return [];
  }
}

function createAccountClient(userId: string): SupabaseClient {
  const base = supabase as unknown as {
    supabaseUrl: string;
    supabaseKey: string;
  };

  return createClient(base.supabaseUrl, base.supabaseKey, {
    auth: {
      storage: window.localStorage,
      storageKey: `vibely-account-${userId}`,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

function createPendingAccountClient(email: string): SupabaseClient {
  const base = supabase as unknown as {
    supabaseUrl: string;
    supabaseKey: string;
  };

  const key = encodeURIComponent(email.trim().toLowerCase()).replace(/%/g, '_');

  return createClient(base.supabaseUrl, base.supabaseKey, {
    auth: {
      storage: window.localStorage,
      storageKey: `vibely-pending-${key}`,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

const translations = {
  ar: {
    tagline: 'عالمك، صورك، أصدقاؤك.',
    signupTitle: 'أنشئ حسابك',
    loginTitle: 'مرحبًا بعودتك',
    signupTab: 'إنشاء حساب',
    loginTab: 'تسجيل الدخول',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    passwordHint: '8 أحرف على الأقل',
    signupName: 'الاسم الكامل',
    signupUsername: 'اسم المستخدم',
    signupAge: 'العمر',
    signupNamePlaceholder: 'اكتب اسمك',
    signupUsernamePlaceholder: 'اختر اسم مستخدم',
    sendOtp: 'إرسال رمز التحقق',
    verifyOtp: 'تأكيد الرمز والدخول',
    otpCode: 'رمز التحقق',
    otpSent: 'أرسلنا رمز تحقق إلى بريدك الإلكتروني. أدخليه للمتابعة.',
    changeEmail: 'تغيير البريد الإلكتروني',
    invalidOtp: 'أدخلي رمز التحقق الذي وصلك.',
    wait: 'يرجى الانتظار...',
    createAccount: 'إنشاء حساب جديد',
    login: 'دخول',
    privacyNote:
      'اختاري اسمك وصورتك لاحقًا. بريدك الإلكتروني لا يظهر في ملفك العام.',
    signupSuccess: 'تم إنشاء حسابك بنجاح! أهلًا بك في VIBELY 💜',
    signupConfirm: 'تم التسجيل. افتحي بريدك الإلكتروني لتأكيد الحساب.',
    loginSuccess: 'مرحبًا بعودتك إلى VIBELY!',
    authError: 'تعذر تسجيل الدخول.',
    logoutError: 'تعذر تسجيل الخروج.',
    imageOnly: 'الصورة يجب أن تكون صورة بصيغة مدعومة.',
    chooseMedia: 'اختاري صورة أو فيديو بصيغة مدعومة.',
    fileTooLarge: 'حجم الملف أكبر من 20 ميغابايت.',
    chooseImage: 'اختاري ملف صورة صالحًا.',
    backgroundTooLarge: 'حجم الصورة كبير جدًا. اختاري صورة أقل من 15 ميغابايت.',
    backgroundStillLarge: 'الصورة ما زالت كبيرة. اختاري صورة أصغر.',
    readImageError: 'تعذرت قراءة الصورة.',
    processImageError: 'تعذرت معالجة الصورة.',
    loadImageError: 'تعذر تحميل الصورة.',
    backgroundSuccess: 'تم تغيير خلفية VIBELY بنجاح!',
    backgroundRemove: 'تمت إزالة الخلفية والعودة للمظهر الافتراضي.',
    backgroundSaveError: 'تعذر حفظ الصورة. اختاري صورة أصغر.',
    invalidUrl: 'رابط {label} غير صحيح. أدخلي رابطًا يبدأ بـ https://',
    website: 'الموقع الشخصي',
    tiktok: 'TikTok',
    youtube: 'YouTube',
    avatarSuccess: 'تم تغيير الصورة الشخصية بنجاح!',
    avatarError: 'تعذر رفع الصورة.',
    coverSuccess: 'تم تغيير صورة الغلاف بنجاح!',
    coverError: 'تعذر رفع صورة الغلاف.',
    usernameInvalid:
      'اسم المستخدم يجب أن يكون من 3 إلى 30 حرفًا إنجليزيًا أو رقمًا أو _ أو نقطة.',
    profileSaveSuccess: 'تم حفظ تعديلات ملفك الشخصي وروابطك بنجاح.',
    profileSaveError: 'تعذر حفظ الملف الشخصي.',
    accountPrivate: 'تم تحويل حسابك إلى خاص.',
    accountPublic: 'تم تحويل حسابك إلى عام.',
    privacyError: 'تعذر تغيير خصوصية الحساب.',
    newPasswordMin: 'كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.',
    passwordsMismatch: 'كلمتا المرور غير متطابقتين. أعيدي التأكد منهما.',
    passwordSuccess: 'تم تغيير كلمة المرور بنجاح. احفظيها في مكان آمن.',
    passwordError: 'تعذر تغيير كلمة المرور. حاولي مرة أخرى.',
    chooseMediaFirst: 'اختاري صورة أو فيديو أولًا.',
    postSuccess: 'تم نشر منشورك بنجاح! ✨',
    postError: 'تعذر نشر المنشور.',
    deleteConfirm:
      'هل أنت متأكدة من حذف هذا المنشور؟ لا يمكن التراجع عن الحذف.',
    deleteOwnOnly: 'يمكنك حذف منشوراتك فقط.',
    deleteNotFound: 'لم يتم العثور على المنشور أو تعذر حذفه.',
    postDeletePartial: 'تم حذف المنشور، لكن تعذر حذف ملف الصورة أو الفيديو.',
    postDeleteSuccess: 'تم حذف المنشور بنجاح. 💜',
    commentAdded: 'تم إضافة تعليقك.',
    followCancelRequest: 'تم إلغاء طلب المتابعة.',
    unfollowed: 'تم إلغاء المتابعة.',
    followRequestSent: 'تم إرسال طلب المتابعة.',
    followed: 'تمت متابعة الحساب بنجاح.',
    requestNotFound: 'لم نعثر على طلب المتابعة أو أنه عولج سابقًا.',
    requestAccepted: 'تم قبول طلب المتابعة.',
    requestRejected: 'تم رفض طلب المتابعة.',
    requestError: 'تعذرت معالجة طلب المتابعة.',
    messageLoadError: 'تعذر تحميل الرسائل.',
    messageSent: 'تم إرسال الرسالة.',
    deleteMessage: 'حذف',
    removeForEveryone: 'إزالة لدى الجميع',
    deleteForMe: 'حذف لدي فقط',
    messageRemovedForEveryone: 'تمت إزالة الرسالة لدى الجميع.',
    messageDeletedForMe: 'تم حذف الرسالة من واجهتك فقط.',
    messageDeleteConfirm: 'هل تريد إزالة هذه الرسالة لدى الجميع؟',
    attachImage: 'إرسال صورة',
    recordVoice: 'تسجيل صوتي',
    stopRecording: 'إيقاف التسجيل',
    attachmentError: 'تعذر إرسال الملف.',
    recordingUnsupported: 'التسجيل الصوتي غير مدعوم في هذا المتصفح.',
    notificationError: 'تعذر تحديث الإشعارات.',
    loading: 'جارٍ التحميل...',
    loadingMedia: 'جارٍ تحميل الوسائط...',
    mediaError: 'تعذر تحميل هذه الوسائط.',
    member: 'عضو VIBELY',
    myAccount: 'حسابي',
    logout: 'خروج',
    home: 'الرئيسية',
    explore: 'استكشاف',
    messages: 'الرسائل',
    notifications: 'الإشعارات',
    profile: 'حسابي',
    settings: 'الإعدادات',
    welcome: 'أهلًا بك في VIBELY ✦',
    welcomeText: 'شارك لحظاتك واكتشف ما ينشره المجتمع.',
    createPost: 'إنشاء منشور جديد',
    postPlaceholder: 'بماذا تفكر؟ (يمكن ترك الوصف فارغًا)',
    choosePhotoVideo: '📷 اختر صورة أو فيديو',
    noFile: 'لم تختر ملفًا بعد',
    publishing: 'جارٍ النشر...',
    publish: 'نشر',
    latestPosts: 'أحدث المنشورات',
    noPosts: 'لا توجد منشورات بعد. كن أول من ينشر! 💜',
    like: 'إعجاب',
    comments: 'التعليقات',
    deletePost: '🗑️ حذف المنشور',
    commentPlaceholder: 'اكتب تعليقًا...',
    send: 'إرسال',
    refreshPosts: 'تحديث المنشورات',
    discover: 'اكتشف مجتمع VIBELY 🔎',
    searchPlaceholder: 'ابحث باسم المستخدم...',
    search: 'بحث',
    searchHint: 'ابحث عن اسم مستخدم للعثور على أشخاص.',
    follow: 'متابعة',
    unfollow: 'إلغاء المتابعة',
    cancelRequest: 'إلغاء الطلب',
    requestFollow: 'طلب متابعة',
    privateAccount: '🔒 حساب خاص',
    message: 'رسالة',
    followPending: 'الطلب معلّق',
    followsYou: 'تتابعه',
    myProfile: 'ملفي الشخصي',
    coverAlt: 'صورة غلاف الحساب',
    addCover: 'أضيفي صورة غلاف لحسابك',
    changeCover: '🖼️ تغيير صورة الغلاف',
    changeAvatar: 'تغيير الصورة الشخصية',
    privateLabel: '🔒 حساب خاص',
    publicLabel: '🌍 حساب عام',
    displayName: 'الاسم الظاهر',
    displayNamePlaceholder: 'الاسم الذي تريد أن يراه الناس',
    username: 'اسم المستخدم',
    bio: 'نبذة عنك',
    bioPlaceholder: 'اكتب نبذة قصيرة...',
    personalLinks: 'روابطك الشخصية',
    optionalLinks: 'هذه الروابط اختيارية، ويمكنك ترك أي حقل فارغًا.',
    websitePlaceholder: 'https://example.com',
    saveChanges: 'حفظ التغييرات',
    saving: 'جارٍ الحفظ...',
    myLinks: 'روابطي',
    incomingRequests: 'طلبات المتابعة الواردة',
    noRequests: 'لا توجد طلبات متابعة معلّقة.',
    accept: 'قبول',
    reject: 'رفض',
    myPosts: 'منشوراتي',
    notificationsTitle: 'الإشعارات 🔔',
    noNotifications: 'لا توجد إشعارات حتى الآن.',
    likedNotification: 'أعجب بمنشورك',
    commentedNotification: 'علّق على منشورك',
    followedNotification: 'بدأ بمتابعتك',
    messagedNotification: 'أرسل إليك رسالة',
    privateMessages: 'الرسائل الخاصة 💬',
    startChatHint: 'ابحث عن اسم المستخدم لبدء محادثة.',
    inboxTitle: 'صندوق الوارد',
    newMessage: 'رسالة جديدة',
    inboxSearch: 'ابحث في المحادثات...',
    noConversations: 'لا توجد محادثات بعد. ابدأ محادثة جديدة مع أحد الأعضاء.',
    noSearchResults: 'لم نعثر على أعضاء بهذا الاسم.',
    selectConversation: 'اختر محادثة لبدء المراسلة.',
    chatLoading: 'جارٍ تحميل المحادثة...',
    conversationLoading: 'جارٍ تحميل المحادثات...',
    chatToday: 'اليوم',
    usernamePlaceholder: 'اسم المستخدم...',
    back: 'عودة',
    startConversation: 'ابدأ المحادثة برسالة جديدة.',
    messagePlaceholder: 'اكتب رسالتك...',
    deleteConversation: 'حذف المحادثة لدى الطرفين',
    confirmDeleteConversation: 'هل تريد حذف المحادثة نهائيًا من حسابك وحساب الطرف الآخر؟',
    pinMessage: 'تثبيت الرسالة',
    unpinMessage: 'إلغاء تثبيت الرسالة',
    copyMessage: 'نسخ الرسالة',
    messagePinned: 'تم تثبيت الرسالة.',
    messageUnpinned: 'تم إلغاء تثبيت الرسالة.',
    copied: 'تم نسخ الرسالة.',
    conversationDeleted: 'تم حذف المحادثة من الطرفين.',
    messageDeleted: 'تم حذف الرسالة لدى الطرفين.',
    settingsTitle: 'الإعدادات ⚙️',
    settingsIntro: 'خصّصي خصوصية ومظهر VIBELY بالطريقة التي تحبينها.',
    languageSection: 'لغة الموقع',
    languageDescription:
      'اختاري لغة واجهة VIBELY. سيُحفظ اختيارك عند عودتك للموقع.',
    languageArabic: 'العربية',
    languageFrench: 'Français (الفرنسية)',
    languageEnglish: 'English (الإنجليزية)',
    languageSaved: 'تم حفظ لغة الموقع.',
    privacySection: 'خصوصية الحساب',
    privacyDescription:
      'الحساب العام يسمح للجميع بمشاهدة المنشورات. الحساب الخاص يجعل المنشورات متاحة لصاحب الحساب والمتابعين الذين تمت الموافقة عليهم فقط.',
    makePrivate: 'جعل حسابي خاصًا',
    privateHint: 'حسابك مضبوط حاليًا على الخاص.',
    publicHint: 'حسابك مضبوط حاليًا على العام.',
    connectionListsSection: 'خصوصية قوائم المتابعة',
    connectionListsDescription: 'اختاري من يستطيع رؤية قائمة متابعيك والأشخاص الذين تتابعينهم.',
    connectionListsPublic: 'ظاهرة للجميع',
    connectionListsPrivate: 'أراها أنا فقط',
    followersList: 'المتابعون',
    followingList: 'أتابع',
    noConnectionPeople: 'لا توجد حسابات لعرضها.',
    closeConnectionList: 'إغلاق القائمة',
    connectionListPrivateHint: 'هذه القائمة خاصة بصاحب الحساب.',
    passwordSection: 'تغيير كلمة المرور 🔐',
    passwordDescription:
      'أدخلي كلمة المرور الجديدة مرتين للتأكد من كتابتها بشكل صحيح. يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
    newPassword: 'كلمة المرور الجديدة',
    newPasswordPlaceholder: 'أدخلي كلمة المرور الجديدة',
    confirmPassword: 'تأكيد كلمة المرور الجديدة',
    confirmPasswordPlaceholder: 'أعيدي كتابة كلمة المرور الجديدة',
    changingPassword: 'جارٍ تغيير كلمة المرور...',
    saveNewPassword: 'حفظ كلمة المرور الجديدة',
    backgroundSection: 'خلفية الموقع',
    backgroundDescription:
      'اختاري صورة من جهازك لتظهر خلفيةً لصفحات VIBELY. سيتم تصغير الصورة وحفظها في هذا المتصفح.',
    chooseBackground: '🖼️ اختيار صورة للخلفية',
    currentBackground: 'معاينة الخلفية الحالية',
    removeBackground: 'إزالة الخلفية',
    noCustomBackground: 'لم تختاري خلفية مخصصة بعد.',
    defaultBackground: 'يستخدم الموقع خلفيته الأصلية حاليًا.',
    note: 'ملاحظة:',
    backgroundNote:
      'الخلفية محفوظة محليًا في هذا المتصفح، ولن تظهر تلقائيًا عند فتح حسابك من جهاز أو متصفح آخر.',
    footer: 'VIBELY ✦ · مجتمع يجمعنا',
    accountDefault: 'حسابك',
    forgotPassword: 'نسيت كلمة المرور؟',
    resetPasswordTitle: 'استعادة كلمة المرور',
    resetCodeSent: 'أرسلنا رمز تحقق إلى بريدك. أدخليه للمتابعة.',
    resetCodeVerified: 'تم التحقق. اختاري كلمة مرور جديدة.',
    resetPasswordAction: 'حفظ كلمة المرور الجديدة',
    resetPasswordSuccess: 'تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.',
    cancelForgotPassword: 'العودة إلى تسجيل الدخول',
    addAccountTitle: 'إضافة حساب',
    cancelAddAccount: 'إلغاء إضافة الحساب',
    switchAccount: 'التبديل بين الحسابات',
    removeSavedAccount: 'إزالة الحساب المحفوظ',
    accountSwitched: 'تم التبديل إلى الحساب.',
    accountRemoved: 'تمت إزالة الحساب المحفوظ.',
    accountRemoveError: 'تعذرت إزالة الحساب المحفوظ.',
    accountSwitchError: 'تعذر التبديل إلى هذا الحساب.',
    accountSessionMissing: 'انتهت جلسة هذا الحساب. سجّلي الدخول إليه من جديد.',
    maxAccounts: 'يمكن حفظ خمسة حسابات كحد أقصى. أزيلي حسابًا أولًا.',
    stories: 'القصص',
    addStory: 'إضافة قصة',
    storyExpiry: 'قصص من أتابع',
    storyViewers: 'المشاهدون',
    storyLikes: 'الإعجابات',
    storyLike: 'إعجاب',
    storyUnlike: 'إلغاء الإعجاب',
    noStoryViews: 'لم يشاهد أحد قصتك بعد.',
    myStory: 'قصتي',
    storyCaption: 'اكتبي وصفًا للقصة (اختياري)',
    publishStory: 'نشر القصة',
    storyPublished: 'تم نشر القصة!',
    storyError: 'تعذر نشر القصة.',
    reels: 'ريلز',
    noReels: 'لا توجد مقاطع فيديو بعد.',
    directChats: 'المحادثات الخاصة',
    groupChats: 'المجموعات',
    yourGroups: 'مجموعاتك',
    createGroup: 'إنشاء مجموعة',
    groupName: 'اسم المجموعة',
    selectGroupMembers: 'اختاري أعضاء المجموعة',
    noGroups: 'لا توجد مجموعات بعد.',
    chooseGroup: 'اختاري مجموعة لعرض المحادثة.',
    groupCreated: 'تم إنشاء المجموعة.',
    groupCreateError: 'تعذر إنشاء المجموعة.',
    appearanceSection: 'المظهر والألوان',
    appearanceDescription: 'اختاري الوضع والألوان التي تفضلينها.',
    themeMode: 'وضع العرض',
    darkMode: 'ليلي',
    lightMode: 'فاتح',
    accentColor: 'لون الواجهة',
    purple: 'بنفسجي',
    blue: 'أزرق',
    pink: 'وردي',
    rainbow: 'قوس المطر',
    sky: 'أزرق فاتح',
    navy: 'أزرق داكن',
    green: 'أخضر',
    beige: 'بيج',
    brown: 'بني',
    selfChat: 'محادثتي مع نفسي',
    sharePost: 'مشاركة',
    shareDialogTitle: 'إرسال المنشور إلى',
    shareSearchPlaceholder: 'ابحث عن شخص...',
    shareSent: 'تم إرسال المنشور في رسالة خاصة.',
    shareError: 'تعذر إرسال المنشور.',
    sharedPostMessage: 'تمت مشاركة منشور معك.',
    viewSharedPost: 'عرض المنشور',
    sharedPostUnavailable: 'هذا المنشور غير متاح لك أو لم يعد موجودًا.',
    close: 'إغلاق',
  },

  fr: {
    tagline: 'Votre univers, vos photos, vos amis.',
    signupTitle: 'Créer votre compte',
    loginTitle: 'Heureux de vous revoir',
    signupTab: 'Créer un compte',
    loginTab: 'Se connecter',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    passwordHint: '8 caractères minimum',
    signupName: 'Nom complet',
    signupUsername: 'Nom d’utilisateur',
    signupAge: 'Âge',
    signupNamePlaceholder: 'Saisissez votre nom',
    signupUsernamePlaceholder: 'Choisissez un nom d’utilisateur',
    sendOtp: 'Envoyer le code',
    verifyOtp: 'Confirmer le code et se connecter',
    otpCode: 'Code de vérification',
    otpSent:
      'Un code a été envoyé à votre adresse e-mail. Saisissez-le pour continuer.',
    changeEmail: 'Modifier l’adresse e-mail',
    invalidOtp: 'Saisissez le code reçu par e-mail.',
    wait: 'Veuillez patienter...',
    createAccount: 'Créer un nouveau compte',
    login: 'Connexion',
    privacyNote:
      'Vous pourrez choisir votre nom et votre photo plus tard. Votre adresse e-mail reste privée.',
    signupSuccess:
      'Votre compte a été créé avec succès ! Bienvenue sur VIBELY 💜',
    signupConfirm:
      'Inscription terminée. Consultez votre e-mail pour confirmer votre compte.',
    loginSuccess: 'Heureux de vous revoir sur VIBELY !',
    authError: 'Connexion impossible.',
    logoutError: 'Déconnexion impossible.',
    imageOnly: 'Veuillez choisir une image dans un format pris en charge.',
    chooseMedia:
      'Choisissez une image ou une vidéo dans un format pris en charge.',
    fileTooLarge: 'Le fichier dépasse 20 Mo.',
    chooseImage: 'Choisissez un fichier image valide.',
    backgroundTooLarge:
      'L’image est trop volumineuse. Choisissez une image de moins de 15 Mo.',
    backgroundStillLarge:
      'L’image est encore trop volumineuse. Choisissez-en une plus petite.',
    readImageError: 'Impossible de lire l’image.',
    processImageError: 'Impossible de traiter l’image.',
    loadImageError: 'Impossible de charger l’image.',
    backgroundSuccess: 'VIBELY background changed successfully!',
    backgroundRemove:
      'Background removed. The default appearance has been restored.',
    backgroundSaveError: 'Could not save the image. Choose a smaller image.',
    invalidUrl:
      'Le lien {label} est invalide. Saisissez une adresse commençant par https://',
    website: 'Site personnel',
    tiktok: 'TikTok',
    youtube: 'YouTube',
    avatarSuccess: 'Photo de profil mise à jour !',
    avatarError: 'Impossible de téléverser la photo.',
    coverSuccess: 'Photo de couverture mise à jour !',
    coverError: 'Impossible de téléverser la couverture.',
    usernameInvalid:
      'Le nom d’utilisateur doit contenir 3 à 30 caractères : lettres anglaises, chiffres, _ ou point.',
    profileSaveSuccess: 'Votre profil et vos liens ont été enregistrés.',
    profileSaveError: 'Impossible d’enregistrer le profil.',
    accountPrivate: 'Votre compte est maintenant privé.',
    accountPublic: 'Votre compte est maintenant public.',
    privacyError: 'Impossible de modifier la confidentialité du compte.',
    newPasswordMin:
      'Le nouveau mot de passe doit contenir au moins 8 caractères.',
    passwordsMismatch:
      'Les deux mots de passe ne correspondent pas. Vérifiez-les.',
    passwordSuccess: 'Mot de passe modifié. Conservez-le en lieu sûr.',
    passwordError: 'Impossible de modifier le mot de passe. Réessayez.',
    chooseMediaFirst: 'Choisissez d’abord une image ou une vidéo.',
    postSuccess: 'Votre publication a été publiée ! ✨',
    postError: 'Impossible de publier.',
    deleteConfirm:
      'Voulez-vous vraiment supprimer cette publication ? Cette action est irréversible.',
    deleteOwnOnly: 'Vous ne pouvez supprimer que vos propres publications.',
    deleteNotFound: 'Publication introuvable ou suppression impossible.',
    postDeletePartial:
      'Publication supprimée, mais le fichier image ou vidéo n’a pas pu être supprimé.',
    postDeleteSuccess: 'Publication supprimée. 💜',
    commentAdded: 'Votre commentaire a été ajouté.',
    followCancelRequest: 'Demande d’abonnement annulée.',
    unfollowed: 'Vous ne suivez plus ce compte.',
    followRequestSent: 'Demande d’abonnement envoyée.',
    followed: 'Vous suivez maintenant ce compte.',
    requestNotFound: 'Demande introuvable ou déjà traitée.',
    requestAccepted: 'Demande d’abonnement acceptée.',
    requestRejected: 'Demande d’abonnement refusée.',
    requestError: 'Impossible de traiter la demande.',
    messageLoadError: 'Impossible de charger les messages.',
    messageSent: 'Message envoyé.',
    deleteMessage: 'Supprimer',
    removeForEveryone: 'Supprimer pour tout le monde',
    deleteForMe: 'Supprimer pour moi',
    messageRemovedForEveryone: 'Message supprimé pour tout le monde.',
    messageDeletedForMe: 'Message supprimé uniquement pour vous.',
    messageDeleteConfirm: 'Supprimer ce message pour tout le monde ?',
    attachImage: 'Envoyer une photo',
    recordVoice: 'Enregistrer un audio',
    stopRecording: 'Arrêter',
    attachmentError: 'Impossible d’envoyer le fichier.',
    recordingUnsupported: 'L’enregistrement audio n’est pas pris en charge.',
    notificationError: 'Impossible de mettre à jour les notifications.',
    loading: 'Chargement...',
    loadingMedia: 'Chargement du média...',
    mediaError: 'Impossible de charger ce média.',
    member: 'Membre VIBELY',
    myAccount: 'Mon compte',
    logout: 'Déconnexion',
    home: 'Accueil',
    explore: 'Explorer',
    messages: 'Messages',
    notifications: 'Notifications',
    profile: 'Profil',
    settings: 'Paramètres',
    welcome: 'Bienvenue sur VIBELY ✦',
    welcomeText:
      'Partagez vos moments et découvrez les publications de la communauté.',
    createPost: 'Créer une publication',
    postPlaceholder: 'À quoi pensez-vous ? (description facultative)',
    choosePhotoVideo: '📷 Choisir une photo ou une vidéo',
    noFile: 'Aucun fichier sélectionné',
    publishing: 'Publication...',
    publish: 'Publier',
    latestPosts: 'Publications récentes',
    noPosts: 'Aucune publication pour le moment. Soyez le premier ! 💜',
    like: 'J’aime',
    comments: 'Commentaires',
    deletePost: '🗑️ Supprimer la publication',
    commentPlaceholder: 'Écrire un commentaire...',
    send: 'Envoyer',
    refreshPosts: 'Actualiser les publications',
    discover: 'Découvrir la communauté VIBELY 🔎',
    searchPlaceholder: 'Rechercher un nom d’utilisateur...',
    search: 'Rechercher',
    searchHint: 'Recherchez un nom d’utilisateur pour trouver des personnes.',
    follow: 'Suivre',
    unfollow: 'Ne plus suivre',
    cancelRequest: 'Annuler la demande',
    requestFollow: 'Demander à suivre',
    privateAccount: '🔒 Compte privé',
    message: 'Message',
    followPending: 'Demande en attente',
    followsYou: 'Suivi',
    myProfile: 'Mon profil',
    coverAlt: 'Photo de couverture du compte',
    addCover: 'Ajoutez une photo de couverture',
    changeCover: '🖼️ Changer la couverture',
    changeAvatar: 'Changer la photo de profil',
    privateLabel: '🔒 Compte privé',
    publicLabel: '🌍 Compte public',
    displayName: 'Nom affiché',
    displayNamePlaceholder: 'Le nom que les autres verront',
    username: 'Nom d’utilisateur',
    bio: 'À propos de vous',
    bioPlaceholder: 'Écrivez une courte présentation...',
    personalLinks: 'Vos liens personnels',
    optionalLinks:
      'Ces liens sont facultatifs. Vous pouvez laisser les champs vides.',
    websitePlaceholder: 'https://example.com',
    saveChanges: 'Enregistrer les modifications',
    saving: 'Enregistrement...',
    myLinks: 'Mes liens',
    incomingRequests: 'Demandes d’abonnement reçues',
    noRequests: 'Aucune demande en attente.',
    accept: 'Accepter',
    reject: 'Refuser',
    myPosts: 'Mes publications',
    notificationsTitle: 'Notifications 🔔',
    noNotifications: 'Aucune notification pour le moment.',
    likedNotification: 'a aimé votre publication',
    commentedNotification: 'a commenté votre publication',
    followedNotification: 'a commencé à vous suivre',
    messagedNotification: 'vous a envoyé un message',
    privateMessages: 'Messages privés 💬',
    startChatHint:
      'Recherchez un nom d’utilisateur pour commencer une conversation.',
    inboxTitle: 'Boîte de réception',
    newMessage: 'Nouveau message',
    inboxSearch: 'Rechercher dans les conversations...',
    noConversations:
      'Aucune conversation pour le moment. Commencez à discuter avec un membre.',
    noSearchResults: 'Aucun membre trouvé avec ce nom.',
    selectConversation:
      'Choisissez une conversation pour commencer à discuter.',
    chatLoading: 'Chargement de la conversation...',
    conversationLoading: 'Chargement des conversations...',
    chatToday: 'Aujourd’hui',
    usernamePlaceholder: 'Nom d’utilisateur...',
    back: 'Retour',
    startConversation: 'Commencez la conversation en envoyant un message.',
    messagePlaceholder: 'Écrivez votre message...',
    deleteConversation: 'Supprimer la conversation pour les deux',
    confirmDeleteConversation: 'Supprimer définitivement cette conversation des deux comptes ?',
    pinMessage: 'Épingler le message',
    unpinMessage: 'Désépingler le message',
    copyMessage: 'Copier le message',
    messagePinned: 'Message épinglé.',
    messageUnpinned: 'Message désépinglé.',
    copied: 'Message copié.',
    conversationDeleted: 'Conversation supprimée pour les deux.',
    messageDeleted: 'Message supprimé pour les deux.',
    settingsTitle: 'Paramètres ⚙️',
    settingsIntro: 'Personnalisez la confidentialité et l’apparence de VIBELY.',
    languageSection: 'Langue du site',
    languageDescription:
      'Choisissez la langue de VIBELY. Votre choix sera conservé lors de vos prochaines visites.',
    languageArabic: 'العربية (arabe)',
    languageFrench: 'Français',
    languageEnglish: 'English (anglais)',
    languageSaved: 'Langue du site enregistrée.',
    privacySection: 'Confidentialité du compte',
    privacyDescription:
      'Un compte public permet à tout le monde de voir les publications. Un compte privé les réserve au propriétaire et aux abonnés approuvés.',
    makePrivate: 'Rendre mon compte privé',
    privateHint: 'Votre compte est actuellement privé.',
    publicHint: 'Votre compte est actuellement public.',
    connectionListsSection: 'Confidentialité des listes',
    connectionListsDescription: 'Choisissez qui peut voir vos abonnés et les comptes que vous suivez.',
    connectionListsPublic: 'Visible par tout le monde',
    connectionListsPrivate: 'Moi uniquement',
    followersList: 'Abonnés',
    followingList: 'Abonnements',
    noConnectionPeople: 'Aucun compte à afficher.',
    closeConnectionList: 'Fermer la liste',
    connectionListPrivateHint: 'Cette liste est privée.',
    passwordSection: 'Changer le mot de passe 🔐',
    passwordDescription:
      'Saisissez deux fois le nouveau mot de passe pour le vérifier. Il doit contenir au moins 8 caractères.',
    newPassword: 'Nouveau mot de passe',
    newPasswordPlaceholder: 'Saisissez le nouveau mot de passe',
    confirmPassword: 'Confirmer le nouveau mot de passe',
    confirmPasswordPlaceholder: 'Saisissez à nouveau le nouveau mot de passe',
    changingPassword: 'Modification du mot de passe...',
    saveNewPassword: 'Enregistrer le nouveau mot de passe',
    backgroundSection: 'Arrière-plan du site',
    backgroundDescription:
      'Choisissez une image de votre appareil pour l’arrière-plan de VIBELY. Elle sera réduite et enregistrée dans ce navigateur.',
    chooseBackground: '🖼️ Choisir une image d’arrière-plan',
    currentBackground: 'Aperçu de l’arrière-plan actuel',
    removeBackground: 'Supprimer l’arrière-plan',
    noCustomBackground: 'Aucun arrière-plan personnalisé sélectionné.',
    defaultBackground:
      'Le site utilise actuellement son arrière-plan d’origine.',
    note: 'Remarque :',
    backgroundNote:
      'L’arrière-plan est enregistré dans ce navigateur. Il ne sera pas automatiquement disponible sur un autre appareil ou navigateur.',
    footer: 'VIBELY ✦ · Une communauté qui nous rassemble',
    accountDefault: 'Mon compte',
    forgotPassword: 'Mot de passe oublié ?',
    resetPasswordTitle: 'Réinitialiser le mot de passe',
    resetCodeSent:
      'Un code a été envoyé à votre adresse e-mail. Saisissez-le pour continuer.',
    resetCodeVerified: 'Code vérifié. Choisissez un nouveau mot de passe.',
    resetPasswordAction: 'Enregistrer le nouveau mot de passe',
    resetPasswordSuccess: 'Mot de passe modifié. Vous pouvez vous connecter.',
    cancelForgotPassword: 'Retour à la connexion',
    addAccountTitle: 'Ajouter un compte',
    cancelAddAccount: 'Annuler l’ajout du compte',
    switchAccount: 'Changer de compte',
    removeSavedAccount: 'Supprimer le compte enregistré',
    accountSwitched: 'Compte changé.',
    accountRemoved: 'Compte enregistré supprimé.',
    accountRemoveError: 'Impossible de supprimer ce compte.',
    accountSwitchError: 'Impossible de changer de compte.',
    accountSessionMissing: 'La session a expiré. Connectez-vous à nouveau.',
    maxAccounts:
      'Vous pouvez enregistrer cinq comptes au maximum. Supprimez-en un avant d’en ajouter un autre.',
    stories: 'Stories',
    addStory: 'Ajouter une story',
    storyExpiry: 'Stories des personnes suivies',
    storyViewers: 'Vues par',
    storyLikes: 'J’aime',
    storyLike: 'J’aime',
    storyUnlike: 'Je n’aime plus',
    noStoryViews: 'Personne n’a encore vu votre story.',
    myStory: 'Ma story',
    storyCaption: 'Description de la story (facultatif)',
    publishStory: 'Publier la story',
    storyPublished: 'Story publiée !',
    storyError: 'Impossible de publier la story.',
    reels: 'Reels',
    noReels: 'Aucune vidéo pour le moment.',
    directChats: 'Messages privés',
    groupChats: 'Groupes',
    yourGroups: 'Vos groupes',
    createGroup: 'Créer un groupe',
    groupName: 'Nom du groupe',
    selectGroupMembers: 'Choisissez les membres du groupe',
    noGroups: 'Aucun groupe pour le moment.',
    chooseGroup: 'Choisissez un groupe pour afficher la conversation.',
    groupCreated: 'Groupe créé.',
    groupCreateError: 'Impossible de créer le groupe.',
    appearanceSection: 'Apparence et couleurs',
    appearanceDescription:
      'Choisissez le mode et les couleurs que vous préférez.',
    themeMode: 'Mode d’affichage',
    darkMode: 'Sombre',
    lightMode: 'Clair',
    accentColor: 'Couleur de l’interface',
    purple: 'Violet',
    blue: 'Bleu',
    pink: 'Rose',
    rainbow: 'Arc-en-ciel',
    sky: 'Bleu clair',
    navy: 'Bleu foncé',
    green: 'Vert',
    beige: 'Beige',
    brown: 'Marron',
    selfChat: 'Ma conversation personnelle',
    sharePost: 'Partager',
    shareDialogTitle: 'Envoyer la publication à',
    shareSearchPlaceholder: 'Rechercher une personne...',
    shareSent: 'Publication envoyée dans un message privé.',
    shareError: 'Impossible de partager cette publication.',
    sharedPostMessage: 'Une publication a été partagée avec vous.',
    viewSharedPost: 'Voir la publication',
    sharedPostUnavailable:
      'Cette publication est indisponible ou n’existe plus.',
    close: 'Fermer',
  },

  en: {
    tagline: 'Your world, your photos, your friends.',
    signupTitle: 'Create your account',
    loginTitle: 'Welcome back',
    signupTab: 'Sign up',
    loginTab: 'Log in',
    email: 'Email address',
    password: 'Password',
    passwordHint: 'At least 8 characters',
    signupName: 'Full name',
    signupUsername: 'Username',
    signupAge: 'Age',
    signupNamePlaceholder: 'Enter your name',
    signupUsernamePlaceholder: 'Choose a username',
    sendOtp: 'Send verification code',
    verifyOtp: 'Verify code and log in',
    otpCode: 'Verification code',
    otpSent:
      'A verification code was sent to your email. Enter it to continue.',
    changeEmail: 'Change email address',
    invalidOtp: 'Enter the verification code sent to your email.',
    wait: 'Please wait...',
    createAccount: 'Create a new account',
    login: 'Log in',
    privacyNote:
      'You can choose your name and photo later. Your email address is not shown on your public profile.',
    signupSuccess:
      'Your account was created successfully! Welcome to VIBELY 💜',
    signupConfirm:
      'You are registered. Check your email to confirm your account.',
    loginSuccess: 'Welcome back to VIBELY!',
    authError: 'Unable to sign in.',
    logoutError: 'Unable to sign out.',
    imageOnly: 'Please choose an image in a supported format.',
    chooseMedia: 'Choose an image or video in a supported format.',
    fileTooLarge: 'The file is larger than 20 MB.',
    chooseImage: 'Please choose a valid image file.',
    backgroundTooLarge:
      'The image is too large. Choose an image smaller than 15 MB.',
    backgroundStillLarge:
      'The image is still too large. Choose a smaller image.',
    readImageError: 'Could not read the image.',
    processImageError: 'Could not process the image.',
    loadImageError: 'Could not load the image.',
    backgroundSuccess: 'VIBELY background changed successfully!',
    backgroundRemove:
      'Background removed. The default appearance has been restored.',
    backgroundSaveError: 'Could not save the image. Choose a smaller image.',
    invalidUrl:
      'The {label} link is invalid. Enter a URL that starts with https://',
    website: 'Personal website',
    tiktok: 'TikTok',
    youtube: 'YouTube',
    avatarSuccess: 'Profile photo updated successfully!',
    avatarError: 'Could not upload the photo.',
    coverSuccess: 'Cover photo updated successfully!',
    coverError: 'Could not upload the cover photo.',
    usernameInvalid:
      'Username must be 3–30 characters and use English letters, numbers, _ or a period.',
    profileSaveSuccess: 'Your profile changes and links have been saved.',
    profileSaveError: 'Could not save the profile.',
    accountPrivate: 'Your account is now private.',
    accountPublic: 'Your account is now public.',
    privacyError: 'Could not change account privacy.',
    newPasswordMin: 'The new password must contain at least 8 characters.',
    passwordsMismatch: 'The passwords do not match. Please check them.',
    passwordSuccess: 'Password changed successfully. Keep it somewhere safe.',
    passwordError: 'Could not change the password. Please try again.',
    chooseMediaFirst: 'Choose an image or video first.',
    postSuccess: 'Your post was published! ✨',
    postError: 'Could not publish the post.',
    deleteConfirm:
      'Are you sure you want to delete this post? This action cannot be undone.',
    deleteOwnOnly: 'You can only delete your own posts.',
    deleteNotFound: 'Post not found or could not be deleted.',
    postDeletePartial:
      'The post was deleted, but its image or video file could not be removed.',
    postDeleteSuccess: 'Post deleted successfully. 💜',
    commentAdded: 'Your comment was added.',
    followCancelRequest: 'Follow request cancelled.',
    unfollowed: 'You unfollowed this account.',
    followRequestSent: 'Follow request sent.',
    followed: 'You are now following this account.',
    requestNotFound: 'Follow request not found or already handled.',
    requestAccepted: 'Follow request accepted.',
    requestRejected: 'Follow request declined.',
    requestError: 'Could not process the follow request.',
    messageLoadError: 'Could not load messages.',
    messageSent: 'Message sent.',
    deleteMessage: 'Delete',
    removeForEveryone: 'Unsend for everyone',
    deleteForMe: 'Delete for me',
    messageRemovedForEveryone: 'Message removed for everyone.',
    messageDeletedForMe: 'Message deleted only for you.',
    messageDeleteConfirm: 'Unsend this message for everyone?',
    attachImage: 'Send photo',
    recordVoice: 'Record audio',
    stopRecording: 'Stop recording',
    attachmentError: 'Could not send the file.',
    recordingUnsupported: 'Audio recording is not supported in this browser.',
    notificationError: 'Could not update notifications.',
    loading: 'Loading...',
    loadingMedia: 'Loading media...',
    mediaError: 'Could not load this media.',
    member: 'VIBELY member',
    myAccount: 'My account',
    logout: 'Log out',
    home: 'Home',
    explore: 'Explore',
    messages: 'Messages',
    notifications: 'Notifications',
    profile: 'Profile',
    settings: 'Settings',
    welcome: 'Welcome to VIBELY ✦',
    welcomeText:
      'Share your moments and discover what the community is posting.',
    createPost: 'Create a new post',
    postPlaceholder: 'What are you thinking? (caption is optional)',
    choosePhotoVideo: '📷 Choose a photo or video',
    noFile: 'No file selected',
    publishing: 'Publishing...',
    publish: 'Post',
    latestPosts: 'Latest posts',
    noPosts: 'No posts yet. Be the first to share! 💜',
    like: 'Like',
    comments: 'Comments',
    deletePost: '🗑️ Delete post',
    commentPlaceholder: 'Write a comment...',
    send: 'Send',
    refreshPosts: 'Refresh posts',
    discover: 'Discover the VIBELY community 🔎',
    searchPlaceholder: 'Search by username...',
    search: 'Search',
    searchHint: 'Search for a username to find people.',
    follow: 'Follow',
    unfollow: 'Unfollow',
    cancelRequest: 'Cancel request',
    requestFollow: 'Request to follow',
    privateAccount: '🔒 Private account',
    message: 'Message',
    followPending: 'Request pending',
    followsYou: 'Following',
    myProfile: 'My profile',
    coverAlt: 'Account cover photo',
    addCover: 'Add a cover photo to your account',
    changeCover: '🖼️ Change cover photo',
    changeAvatar: 'Change profile photo',
    privateLabel: '🔒 Private account',
    publicLabel: '🌍 Public account',
    displayName: 'Display name',
    displayNamePlaceholder: 'The name people will see',
    username: 'Username',
    bio: 'About you',
    bioPlaceholder: 'Write a short bio...',
    personalLinks: 'Your personal links',
    optionalLinks: 'These links are optional. You can leave any field blank.',
    websitePlaceholder: 'https://example.com',
    saveChanges: 'Save changes',
    saving: 'Saving...',
    myLinks: 'My links',
    incomingRequests: 'Incoming follow requests',
    noRequests: 'There are no pending follow requests.',
    accept: 'Accept',
    reject: 'Decline',
    myPosts: 'My posts',
    notificationsTitle: 'Notifications 🔔',
    noNotifications: 'No notifications yet.',
    likedNotification: 'liked your post',
    commentedNotification: 'commented on your post',
    followedNotification: 'started following you',
    messagedNotification: 'sent you a message',
    privateMessages: 'Private messages 💬',
    startChatHint: 'Search for a username to start a conversation.',
    inboxTitle: 'Inbox',
    newMessage: 'New message',
    inboxSearch: 'Search conversations...',
    noConversations: 'No conversations yet. Start chatting with a member.',
    noSearchResults: 'No members found with that name.',
    selectConversation: 'Select a conversation to start messaging.',
    chatLoading: 'Loading conversation...',
    conversationLoading: 'Loading conversations...',
    chatToday: 'Today',
    usernamePlaceholder: 'Username...',
    back: 'Back',
    startConversation: 'Start the conversation by sending a message.',
    messagePlaceholder: 'Write your message...',
    deleteConversation: 'Delete conversation for both',
    confirmDeleteConversation: 'Permanently delete this conversation from both accounts?',
    pinMessage: 'Pin message',
    unpinMessage: 'Unpin message',
    copyMessage: 'Copy message',
    messagePinned: 'Message pinned.',
    messageUnpinned: 'Message unpinned.',
    copied: 'Message copied.',
    conversationDeleted: 'Conversation deleted for both.',
    messageDeleted: 'Message deleted for both.',
    settingsTitle: 'Settings ⚙️',
    settingsIntro: 'Customize VIBELY privacy and appearance.',
    languageSection: 'Site language',
    languageDescription:
      'Choose the language for VIBELY. Your choice will be saved for future visits.',
    languageArabic: 'العربية (Arabic)',
    languageFrench: 'Français (French)',
    languageEnglish: 'English',
    languageSaved: 'Site language saved.',
    privacySection: 'Account privacy',
    privacyDescription:
      'A public account lets everyone see your posts. A private account makes posts available only to you and approved followers.',
    makePrivate: 'Make my account private',
    privateHint: 'Your account is currently private.',
    publicHint: 'Your account is currently public.',
    connectionListsSection: 'Following list privacy',
    connectionListsDescription: 'Choose who can see your followers and the accounts you follow.',
    connectionListsPublic: 'Visible to everyone',
    connectionListsPrivate: 'Only me',
    followersList: 'Followers',
    followingList: 'Following',
    noConnectionPeople: 'No accounts to show.',
    closeConnectionList: 'Close list',
    connectionListPrivateHint: 'This list is private.',
    passwordSection: 'Change password 🔐',
    passwordDescription:
      'Enter your new password twice to confirm it. It must contain at least 8 characters.',
    newPassword: 'New password',
    newPasswordPlaceholder: 'Enter your new password',
    confirmPassword: 'Confirm new password',
    confirmPasswordPlaceholder: 'Enter your new password again',
    changingPassword: 'Changing password...',
    saveNewPassword: 'Save new password',
    backgroundSection: 'Site background',
    backgroundDescription:
      'Choose an image from your device for VIBELY pages. It will be resized and saved in this browser.',
    chooseBackground: '🖼️ Choose a background image',
    currentBackground: 'Current background preview',
    removeBackground: 'Remove background',
    noCustomBackground: 'You have not chosen a custom background.',
    defaultBackground: 'The site is currently using its default background.',
    note: 'Note:',
    backgroundNote:
      'The background is saved locally in this browser. It will not automatically appear when you open your account on another device or browser.',
    footer: 'VIBELY ✦ · A community that brings us together',
    accountDefault: 'My account',
    forgotPassword: 'Forgot password?',
    resetPasswordTitle: 'Reset password',
    resetCodeSent:
      'A verification code was sent to your email. Enter it to continue.',
    resetCodeVerified: 'Code verified. Choose a new password.',
    resetPasswordAction: 'Save new password',
    resetPasswordSuccess: 'Your password has been changed. You can now log in.',
    cancelForgotPassword: 'Back to login',
    addAccountTitle: 'Add an account',
    cancelAddAccount: 'Cancel adding account',
    switchAccount: 'Switch accounts',
    removeSavedAccount: 'Remove saved account',
    accountSwitched: 'Account switched.',
    accountRemoved: 'Saved account removed.',
    accountRemoveError: 'Could not remove this account.',
    accountSwitchError: 'Could not switch to this account.',
    accountSessionMissing:
      'This account session has expired. Please log in again.',
    maxAccounts:
      'You can save up to five accounts. Remove one before adding another.',
    stories: 'Stories',
    addStory: 'Add a story',
    storyExpiry: 'Stories from people you follow',
    storyViewers: 'Viewers',
    storyLikes: 'Likes',
    storyLike: 'Like',
    storyUnlike: 'Unlike',
    noStoryViews: 'No one has viewed your story yet.',
    myStory: 'Your story',
    storyCaption: 'Story caption (optional)',
    publishStory: 'Publish story',
    storyPublished: 'Story published!',
    storyError: 'Could not publish the story.',
    reels: 'Reels',
    noReels: 'No videos yet.',
    directChats: 'Private chats',
    groupChats: 'Groups',
    yourGroups: 'Your groups',
    createGroup: 'Create group',
    groupName: 'Group name',
    selectGroupMembers: 'Choose group members',
    noGroups: 'No groups yet.',
    chooseGroup: 'Choose a group to view the conversation.',
    groupCreated: 'Group created.',
    groupCreateError: 'Could not create the group.',
    appearanceSection: 'Appearance and colors',
    appearanceDescription: 'Choose your preferred display mode and colors.',
    themeMode: 'Display mode',
    darkMode: 'Dark',
    lightMode: 'Light',
    accentColor: 'Accent color',
    purple: 'Purple',
    blue: 'Blue',
    pink: 'Pink',
    rainbow: 'Rainbow',
    sky: 'Light blue',
    navy: 'Dark blue',
    green: 'Green',
    beige: 'Beige',
    brown: 'Brown',
    selfChat: 'My personal chat',
    sharePost: 'Share',
    shareDialogTitle: 'Send post to',
    shareSearchPlaceholder: 'Search for a person...',
    shareSent: 'Post sent in a private message.',
    shareError: 'Could not share this post.',
    sharedPostMessage: 'A post was shared with you.',
    viewSharedPost: 'View post',
    sharedPostUnavailable: 'This post is unavailable or no longer exists.',
    close: 'Close',
  },
} as const;

function tr(language: Language, key: TranslationKey): string {
  return translations[language][key];
}

function detectInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('vibely-language');

    if (saved === 'ar' || saved === 'fr' || saved === 'en') {
      return saved;
    }
  } catch {
    // Use the browser language if storage is unavailable.
  }

  const browserLanguage =
    typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en';

  if (browserLanguage.startsWith('ar')) return 'ar';
  if (browserLanguage.startsWith('fr')) return 'fr';

  return 'en';
}

function fileExtension(file: File) {
  const parts = file.name.split('.');
  return (parts[parts.length - 1] || 'jpg').toLowerCase();
}

function validMedia(file: File, language: Language, avatar = false) {
  const isImage = file.type.startsWith('image/');

  const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(
    file.type
  );

  if (avatar && !isImage) return tr(language, 'imageOnly');
  if (!avatar && !isImage && !isVideo) return tr(language, 'chooseMedia');
  if (file.size > 20 * 1024 * 1024) return tr(language, 'fileTooLarge');

  return '';
}

function normalizeOptionalUrl(
  value: string,
  label: string,
  language: Language
) {
  const trimmed = value.trim();

  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);

    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      !parsed.hostname.includes('.')
    ) {
      throw new Error();
    }

    return parsed.toString();
  } catch {
    throw new Error(tr(language, 'invalidUrl').replace('{label}', label));
  }
}

async function compressBackgroundImage(
  file: File,
  language: Language
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error(tr(language, 'readImageError')));

    reader.onerror = () => reject(new Error(tr(language, 'readImageError')));

    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      const maxDimension = 1600;

      const scale = Math.min(
        1,
        maxDimension / Math.max(image.width, image.height)
      );

      const canvas = document.createElement('canvas');

      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));

      const context = canvas.getContext('2d');

      if (!context) {
        reject(new Error(tr(language, 'processImageError')));
        return;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };

    image.onerror = () => reject(new Error(tr(language, 'loadImageError')));

    image.src = dataUrl;
  });
}

export default function App() {
  const [language, setLanguage] = useState<Language>(detectInitialLanguage);

  const t = (key: TranslationKey) => tr(language, key);

  const direction = language === 'ar' ? 'rtl' : 'ltr';

  const dateLocale =
    language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-US';

  const [db, setDb] = useState<SupabaseClient>(supabase);
  const migrationStarted = useRef(false);

  const [savedAccounts, setSavedAccounts] =
    useState<SavedAccount[]>(readSavedAccounts);

  const [activeAccountId, setActiveAccountId] = useState(() => {
    try {
      return localStorage.getItem('vibely-active-account') || '';
    } catch {
      return '';
    }
  });

  const [addingAccount, setAddingAccount] = useState(false);

  const [pendingAuthClient, setPendingAuthClient] =
    useState<SupabaseClient | null>(null);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('vibely-theme-mode') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  const [accentTheme, setAccentTheme] = useState<AccentTheme>(() => {
    try {
      const saved = localStorage.getItem('vibely-accent-theme');

      return ['pink', 'sky', 'navy', 'green', 'beige', 'brown', 'purple', 'blue', 'rainbow'].includes(saved || '')
        ? (saved as AccentTheme)
        : 'pink';
    } catch {
      return 'pink';
    }
  });

  const [stories, setStories] = useState<Story[]>([]);
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyCaption, setStoryCaption] = useState('');
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [storyViewers, setStoryViewers] = useState<Profile[]>([]);
  const [storyLikeCount, setStoryLikeCount] = useState(0);
  const [storyLiked, setStoryLiked] = useState(false);
  const [storyEngagementBusy, setStoryEngagementBusy] = useState(false);

  const [groupList, setGroupList] = useState<ChatGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState<ChatGroup | null>(null);
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>([]);
  const [groupText, setGroupText] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupCandidates, setGroupCandidates] = useState<Profile[]>([]);
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>(
    []
  );
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [messageMode, setMessageMode] = useState<'direct' | 'groups' | 'rooms'>('direct');

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [viewedProfile, setViewedProfile] = useState<Profile | null>(null);
  const [viewedProfilePosts, setViewedProfilePosts] = useState<Post[]>([]);
  const [viewedProfileLoading, setViewedProfileLoading] = useState(false);
  const [profileReturnPage, setProfileReturnPage] = useState('explore');
  const [posts, setPosts] = useState<Post[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [following, setFollowing] = useState<string[]>([]);
  const [pendingFollowing, setPendingFollowing] = useState<string[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<Profile[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});

  const [page, setPage] = useState('home');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [authMode, setAuthMode] = useState<'signup' | 'login'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupAge, setSignupAge] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [forgotPassword, setForgotPassword] = useState(false);
  const [resetOtpVerified, setResetOtpVerified] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [caption, setCaption] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [commentsOpen, setCommentsOpen] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentText, setCommentText] = useState('');

  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editTikTok, setEditTikTok] = useState('');
  const [editYouTube, setEditYouTube] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [connectionListsPublic, setConnectionListsPublic] = useState(true);
  const [connectionListOpen, setConnectionListOpen] = useState<'followers' | 'following' | null>(null);
  const [connectionListProfileId, setConnectionListProfileId] = useState<string | null>(null);
  const [connectionListPeople, setConnectionListPeople] = useState<ConnectionPerson[]>([]);
  const [connectionListLoading, setConnectionListLoading] = useState(false);

  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [chatUser, setChatUser] = useState<Profile | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [openMessageMenu, setOpenMessageMenu] = useState<string | null>(null);
  const [chatText, setChatText] = useState('');
  const [chatUploading, setChatUploading] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const chatImageInputRef = useRef<HTMLInputElement | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [conversationSearch, setConversationSearch] = useState('');

  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [shareSearch, setShareSearch] = useState('');
  const [shareResults, setShareResults] = useState<Profile[]>([]);
  const [shareBusy, setShareBusy] = useState(false);
  const [sharedPostPreview, setSharedPostPreview] = useState<Post | null>(null);

  const [backgroundImage, setBackgroundImage] = useState<string>(() => {
    try {
      return localStorage.getItem('vibely-background') || '';
    } catch {
      return '';
    }
  });

  function showError(text: string) {
    setError(text);
    setMessage('');
  }

  function showMessage(text: string) {
    setMessage(text);
    setError('');
  }

  async function activateAccountSession(
    authClient: SupabaseClient,
    session: Session,
    authenticatedUser: User
  ) {
    const existingAccounts = readSavedAccounts();

    const alreadySaved = existingAccounts.some(
      (account) => account.id === authenticatedUser.id
    );

    if (!alreadySaved && existingAccounts.length >= 5) {
      await authClient.auth.signOut();
      throw new Error(t('maxAccounts'));
    }

    const dedicatedClient = createAccountClient(authenticatedUser.id);

    const { error: sessionError } = await dedicatedClient.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });

    if (sessionError) throw sessionError;

    await authClient.auth.signOut();

    const account: SavedAccount = {
      id: authenticatedUser.id,
      email: authenticatedUser.email || '',
      label: authenticatedUser.email || t('accountDefault'),
    };

    const nextAccounts = [
      account,
      ...existingAccounts.filter((item) => item.id !== authenticatedUser.id),
    ].slice(0, 5);

    try {
      localStorage.setItem(
        'vibely-saved-accounts',
        JSON.stringify(nextAccounts)
      );

      localStorage.setItem('vibely-active-account', authenticatedUser.id);
    } catch {
      // Session remains available during this visit.
    }

    setSavedAccounts(nextAccounts);
    setActiveAccountId(authenticatedUser.id);
    setDb(dedicatedClient);
    setUser(authenticatedUser);
    setAddingAccount(false);
    setPendingAuthClient(null);
    setForgotPassword(false);
    setOtpSent(false);
    setOtpCode('');
    setResetOtpVerified(false);
    setNewPassword('');
    setConfirmPassword('');
    setPassword('');

    showMessage(t('loginSuccess'));
  }

  useEffect(() => {
    try {
      localStorage.setItem('vibely-language', language);
    } catch {
      // Ignore storage errors.
    }

    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.body.dir = direction;
  }, [language, direction]);

  useEffect(() => {
    try {
      if (backgroundImage) {
        localStorage.setItem('vibely-background', backgroundImage);
      } else {
        localStorage.removeItem('vibely-background');
      }
    } catch {
      showError(t('backgroundSaveError'));
    }
  }, [backgroundImage, language]);

  useEffect(() => {
    const paths = new Set<string>();

    posts.forEach((post) => {
      if (post.image_path) paths.add(post.image_path);
    });

    viewedProfilePosts.forEach((post) => {
      if (post.image_path) paths.add(post.image_path);
    });

    stories.forEach((story) => {
      if (story.media_path) paths.add(story.media_path);
    });

    Object.values(profiles).forEach((person) => {
      if (person.avatar_path) paths.add(person.avatar_path);
      if (person.cover_path) paths.add(person.cover_path);
    });

    searchResults.forEach((person) => {
      if (person.avatar_path) paths.add(person.avatar_path);
      if (person.cover_path) paths.add(person.cover_path);
    });

    shareResults.forEach((person) => {
      if (person.avatar_path) paths.add(person.avatar_path);
    });

    incomingRequests.forEach((person) => {
      if (person.avatar_path) paths.add(person.avatar_path);
    });

    if (profile?.avatar_path) paths.add(profile.avatar_path);
    if (profile?.cover_path) paths.add(profile.cover_path);
    if (viewedProfile?.avatar_path) paths.add(viewedProfile.avatar_path);
    if (viewedProfile?.cover_path) paths.add(viewedProfile.cover_path);
    if (chatUser?.avatar_path) paths.add(chatUser.avatar_path);

    if (sharedPostPreview?.image_path) {
      paths.add(sharedPostPreview.image_path);
    }

    chatMessages.forEach((item) => {
      if (item.content.startsWith(CHAT_IMAGE_PREFIX)) paths.add(item.content.slice(CHAT_IMAGE_PREFIX.length));
      if (item.content.startsWith(CHAT_AUDIO_PREFIX)) paths.add(item.content.slice(CHAT_AUDIO_PREFIX.length));
    });

    const missingPaths = [...paths].filter(
      (path) => !Object.prototype.hasOwnProperty.call(mediaUrls, path)
    );

    if (missingPaths.length === 0) return;

    let active = true;

    async function loadSignedUrls() {
      const results: Record<string, string> = {};

      await Promise.all(
        missingPaths.map(async (path) => {
          const { data, error: urlError } = await db.storage
            .from(BUCKET)
            .createSignedUrl(path, SIGNED_URL_SECONDS);

          results[path] = urlError ? '' : data.signedUrl;
        })
      );

      if (active) {
        setMediaUrls((old) => ({ ...old, ...results }));
      }
    }

    void loadSignedUrls();

    return () => {
      active = false;
    };
  }, [
    posts,
    viewedProfilePosts,
    viewedProfile?.avatar_path,
    viewedProfile?.cover_path,
    stories,
    profiles,
    searchResults,
    shareResults,
    incomingRequests,
    profile?.avatar_path,
    profile?.cover_path,
    chatUser?.avatar_path,
    sharedPostPreview?.image_path,
    chatMessages,
    mediaUrls,
  ]);

  async function handleBackgroundChange(file?: File) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showError(t('chooseImage'));
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showError(t('backgroundTooLarge'));
      return;
    }

    try {
      const compressed = await compressBackgroundImage(file, language);

      if (compressed.length > 3.8 * 1024 * 1024) {
        showError(t('backgroundStillLarge'));
        return;
      }

      setBackgroundImage(compressed);
      showMessage(t('backgroundSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('processImageError'));
    }
  }

  function removeBackground() {
    setBackgroundImage('');
    showMessage(t('backgroundRemove'));
  }

  const backgroundStyle: CSSProperties = {};

  useEffect(() => {
    try { localStorage.removeItem('vibely-background'); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function restoreAccount() {
      try {
        const stored = readSavedAccounts();

        const preferredId = (() => {
          try {
            return localStorage.getItem('vibely-active-account') || '';
          } catch {
            return '';
          }
        })();

        const orderedAccounts = [
          ...stored.filter((item) => item.id === preferredId),
          ...stored.filter((item) => item.id !== preferredId),
        ];

        for (const account of orderedAccounts) {
          const client = createAccountClient(account.id);
          const { data } = await client.auth.getSession();

          if (data.session && mounted) {
            setDb(client);
            setUser(data.session.user);
            setActiveAccountId(account.id);

            try {
              localStorage.setItem('vibely-active-account', account.id);
            } catch {
              // Ignore.
            }

            setLoading(false);
            return;
          }
        }

        const { data, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (mounted) {
          setSavedAccounts(stored);
          setUser(data.session?.user ?? null);
          setLoading(false);
        }
      } catch (err) {
        if (mounted) {
          showError(err instanceof Error ? err.message : t('authError'));

          setLoading(false);
        }
      }
    }

    void restoreAccount();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const { data: listener } = db.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user ?? null)
    );

    return () => listener.subscription.unsubscribe();
  }, [db]);

  useEffect(() => {
    if (!user) return;

    if (db === supabase) {
      if (migrationStarted.current) return;

      migrationStarted.current = true;

      void db.auth.getSession().then(async ({ data }) => {
        if (!data.session || data.session.user.id !== user.id) return;

        const client = createAccountClient(user.id);

        const { error: copyError } = await client.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });

        if (copyError) {
          showError(copyError.message);
          return;
        }

        setDb(client);
        setActiveAccountId(user.id);
      });

      return;
    }

    const account: SavedAccount = {
      id: user.id,
      email: user.email || '',
      label: user.email || t('accountDefault'),
    };

    setSavedAccounts((old) => {
      const next = [
        account,
        ...old.filter((item) => item.id !== user.id),
      ].slice(0, 5);

      try {
        localStorage.setItem('vibely-saved-accounts', JSON.stringify(next));
      } catch {
        // Ignore.
      }

      return next;
    });

    setActiveAccountId(user.id);

    try {
      localStorage.setItem('vibely-active-account', user.id);
    } catch {
      // Ignore.
    }
  }, [user?.id, db]);

  useEffect(() => {
    try {
      localStorage.setItem('vibely-theme-mode', themeMode);
      localStorage.setItem('vibely-accent-theme', accentTheme);
    } catch {
      // Ignore.
    }
  }, [themeMode, accentTheme]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setPosts([]);
      setProfiles({});
      setViewedProfile(null);
      setViewedProfilePosts([]);
      setViewedProfileLoading(false);
      setFollowing([]);
      setPendingFollowing([]);
      setIncomingRequests([]);
      setNotifications([]);
      setSearchResults([]);
      setLiked([]);
      setLikeCounts({});
      setIsPrivate(false);
      setConversations([]);
      setChatUser(null);
      setChatMessages([]);
      setStories([]);
      setGroupList([]);
      setActiveGroup(null);
      setGroupMessages([]);
      return;
    }

    void loadProfile();
    void loadFeed();
    void loadFollowing();
    void loadIncomingRequests();
    void loadNotifications();
    void loadConversations();
    void loadStories();
    void loadGroups();
  }, [user?.id]);

  async function loadStories() {
    if (!user) return;

    const { data, error: queryError } = await db
      .from('stories')
      .select('*')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(100);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    const items = (data ?? []) as Story[];
    setStories(items);

    const ids = [...new Set(items.map((story) => story.user_id))];

    if (ids.length) {
      const { data: people, error: peopleError } = await db
        .from('profiles')
        .select('*')
        .in('id', ids);

      if (peopleError) {
        showError(peopleError.message);
        return;
      }

      setProfiles((old) => {
        const next = { ...old };

        (people ?? []).forEach((person) => {
          next[person.id] = person as Profile;
        });

        return next;
      });
    }
  }

  async function openStory(story: Story) {
    if (!user) return;
    setActiveStory(story);
    setStoryViewers([]);
    setStoryLikeCount(0);
    setStoryLiked(false);

    if (story.user_id !== user.id) {
      const { error: viewError } = await db.from('story_views').upsert(
        { story_id: story.id, viewer_id: user.id },
        { onConflict: 'story_id,viewer_id', ignoreDuplicates: true }
      );
      if (viewError) showError(viewError.message);
    }

    const { data: likes, error: likesError } = await db
      .from('story_likes')
      .select('user_id')
      .eq('story_id', story.id);
    if (!likesError) {
      setStoryLikeCount((likes ?? []).length);
      setStoryLiked((likes ?? []).some((item) => item.user_id === user.id));
    }

    if (story.user_id === user.id) {
      const { data: views, error: viewsError } = await db
        .from('story_views')
        .select('viewer_id,viewed_at')
        .eq('story_id', story.id)
        .order('viewed_at', { ascending: false });
      if (viewsError) {
        showError(viewsError.message);
        return;
      }
      const ids = [...new Set((views ?? []).map((item) => item.viewer_id))];
      if (ids.length) {
        const { data: people, error: peopleError } = await db
          .from('profiles')
          .select('*')
          .in('id', ids);
        if (!peopleError) {
          setStoryViewers((people ?? []) as Profile[]);
          setProfiles((old) => {
            const next = { ...old };
            (people ?? []).forEach((person) => { next[person.id] = person as Profile; });
            return next;
          });
        }
      }
    }
  }

  async function toggleStoryLike() {
    if (!user || !activeStory || storyEngagementBusy) return;
    setStoryEngagementBusy(true);
    try {
      if (storyLiked) {
        const { error: deleteError } = await db
          .from('story_likes')
          .delete()
          .eq('story_id', activeStory.id)
          .eq('user_id', user.id);
        if (deleteError) throw deleteError;
        setStoryLiked(false);
        setStoryLikeCount((count) => Math.max(0, count - 1));
      } else {
        const { error: insertError } = await db.from('story_likes').insert({
          story_id: activeStory.id,
          user_id: user.id,
        });
        if (insertError) throw insertError;
        setStoryLiked(true);
        setStoryLikeCount((count) => count + 1);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : t('storyError'));
    } finally {
      setStoryEngagementBusy(false);
    }
  }

  async function createStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !storyFile) return;

    const validation = validMedia(storyFile, language);

    if (validation) {
      showError(validation);
      return;
    }

    setBusy(true);

    try {
      const path = `${user.id}/stories/${crypto.randomUUID()}.${fileExtension(
        storyFile
      )}`;

      const mediaType = storyFile.type.startsWith('video/') ? 'video' : 'image';

      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, storyFile, {
          upsert: false,
          contentType: storyFile.type,
        });

      if (uploadError) throw uploadError;

      const expiresAt = new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ).toISOString();

      const { error: insertError } = await db.from('stories').insert({
        user_id: user.id,
        media_path: path,
        media_type: mediaType,
        caption: storyCaption.trim(),
        expires_at: expiresAt,
      });

      if (insertError) throw insertError;

      setStoryFile(null);
      setStoryCaption('');

      await loadStories();

      showMessage(t('storyPublished'));
    } catch (err) {
      const detail = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : err instanceof Error ? err.message : t('storyError');
      showError(detail || t('storyError'));
    } finally {
      setBusy(false);
    }
  }

  async function loadGroups() {
    if (!user) return;

    const { data: memberships, error: membershipError } = await db
      .from('group_members')
      .select('group_id')
      .eq('user_id', user.id);

    if (membershipError) {
      showError(membershipError.message);
      return;
    }

    const ids = [
      ...new Set((memberships ?? []).map((item) => item.group_id as string)),
    ];

    if (!ids.length) {
      setGroupList([]);
      return;
    }

    const { data, error: groupsError } = await db
      .from('chat_groups')
      .select('*')
      .in('id', ids)
      .order('created_at', { ascending: false });

    if (groupsError) {
      showError(groupsError.message);
      return;
    }

    setGroupList((data ?? []) as ChatGroup[]);
  }

  // تحميل جميع الحسابات الأخرى المتاحة بدل الاقتصار على الحسابات التي تتابعينها.
  async function loadGroupCandidates() {
    if (!user) return;

    setGroupCandidates([]);

    const { data, error: peopleError } = await db
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .order('username', { ascending: true })
      .limit(100);

    if (peopleError) {
      showError(peopleError.message);
      return;
    }

    setGroupCandidates((data ?? []) as Profile[]);
  }

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !groupName.trim()) return;

    if (selectedGroupMembers.length === 0) {
      showError(
        language === 'ar'
          ? 'اختاري عضوًا واحدًا على الأقل لإنشاء المجموعة.'
          : language === 'fr'
          ? 'Choisissez au moins un membre pour créer le groupe.'
          : 'Choose at least one member to create the group.'
      );
      return;
    }

    setBusy(true);

    try {
      const { data: group, error: createError } = await db
        .from('chat_groups')
        .insert({
          name: groupName.trim(),
          created_by: user.id,
        })
        .select('*')
        .single();

      if (createError) throw createError;

      const memberIds = [
        user.id,
        ...selectedGroupMembers.filter((id) => id !== user.id),
      ];

      const { error: membersError } = await db.from('group_members').insert(
        memberIds.map((id) => ({
          group_id: group.id,
          user_id: id,
          role: id === user.id ? 'owner' : 'member',
        }))
      );

      if (membersError) throw membersError;

      setGroupName('');
      setSelectedGroupMembers([]);
      setShowCreateGroup(false);

      await loadGroups();
      await openGroup(group as ChatGroup);

      showMessage(t('groupCreated'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('groupCreateError'));
    } finally {
      setBusy(false);
    }
  }

  async function openGroup(group: ChatGroup) {
    if (!user) return;

    setActiveGroup(group);
    setGroupMessages([]);

    const { data, error: queryError } = await db
      .from('group_messages')
      .select('*')
      .eq('group_id', group.id)
      .order('created_at', { ascending: true })
      .limit(500);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    const items = (data ?? []) as GroupMessage[];
    setGroupMessages(items);

    const ids = [...new Set(items.map((item) => item.sender_id))];

    if (ids.length) {
      const { data: people, error: peopleError } = await db
        .from('profiles')
        .select('*')
        .in('id', ids);

      if (peopleError) {
        showError(peopleError.message);
        return;
      }

      setProfiles((old) => {
        const next = { ...old };

        (people ?? []).forEach((person) => {
          next[person.id] = person as Profile;
        });

        return next;
      });
    }
  }

  async function sendGroupMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !activeGroup || !groupText.trim()) return;

    const { error: insertError } = await db.from('group_messages').insert({
      group_id: activeGroup.id,
      sender_id: user.id,
      content: groupText.trim(),
    });

    if (insertError) {
      showError(insertError.message);
      return;
    }

    setGroupText('');

    await openGroup(activeGroup);
  }

  async function loadProfile() {
    if (!user) return;

    const { data, error: queryError } = await db
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (queryError) {
      showError(queryError.message);
      return;
    }

    if (data) {
      const p = data as Profile;

      setProfile(p);
      setProfiles((old) => ({ ...old, [p.id]: p }));
      setIsPrivate(Boolean(p.is_private));
      setConnectionListsPublic(p.connection_lists_public !== false);

      setEditName(p.display_name || '');
      setEditUsername(p.username || '');
      setEditBio(p.bio || '');
      setEditWebsite(p.website_url || '');
      setEditTikTok(p.tiktok_url || '');
      setEditYouTube(p.youtube_url || '');
    }
  }

  async function loadFeed() {
    const { data, error: queryError } = await db
      .from('posts')
      .select('id,user_id,image_path,media_type,caption,created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    const feed = (data ?? []) as Post[];
    setPosts(feed);

    if (feed.length === 0) {
      setProfiles({});
      setLikeCounts({});
      setLiked([]);
      return;
    }

    const ids = [...new Set(feed.map((post) => post.user_id))];

    const { data: people, error: peopleError } = await db
      .from('profiles')
      .select('*')
      .in('id', ids);

    if (peopleError) {
      showError(peopleError.message);
      return;
    }

    const map: Record<string, Profile> = {};

    (people ?? []).forEach((person) => {
      map[person.id] = person as Profile;
    });

    setProfiles((old) => ({ ...old, ...map }));

    const { data: allLikes, error: likesError } = await db
      .from('likes')
      .select('post_id,user_id')
      .in(
        'post_id',
        feed.map((post) => post.id)
      );

    if (likesError) {
      showError(likesError.message);
      return;
    }

    const counts: Record<string, number> = {};
    const mine: string[] = [];

    (allLikes ?? []).forEach((item) => {
      counts[item.post_id] = (counts[item.post_id] || 0) + 1;

      if (user && item.user_id === user.id) {
        mine.push(item.post_id);
      }
    });

    setLikeCounts(counts);
    setLiked(mine);
  }

  async function openPublicProfile(person: Profile) {
    if (!user) return;

    if (person.id === user.id) {
      setPage('profile');
      return;
    }

    setProfileReturnPage(page);
    setViewedProfile(person);
    setViewedProfilePosts([]);
    setPage('public-profile');

    // الحسابات الخاصة لا تعرض منشوراتها إلا لصاحب الحساب أو للمتابع المقبول.
    if (person.is_private && !following.includes(person.id)) {
      setViewedProfileLoading(false);
      return;
    }

    setViewedProfileLoading(true);

    try {
      const { data, error: postsError } = await db
        .from('posts')
        .select('id,user_id,image_path,media_type,caption,created_at')
        .eq('user_id', person.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (postsError) throw postsError;

      setViewedProfilePosts((data ?? []) as Post[]);
      setProfiles((old) => ({ ...old, [person.id]: person }));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('mediaError'));
    } finally {
      setViewedProfileLoading(false);
    }
  }

  async function loadFollowing() {
    if (!user) return;

    const { data, error: queryError } = await db
      .from('follows')
      .select('following_id,status')
      .eq('follower_id', user.id);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    setFollowing(
      (data ?? [])
        .filter((item) => item.status === 'accepted')
        .map((item) => item.following_id)
    );

    setPendingFollowing(
      (data ?? [])
        .filter((item) => item.status === 'pending')
        .map((item) => item.following_id)
    );
  }

  async function loadIncomingRequests() {
    if (!user) return;

    const { data, error: queryError } = await db
      .from('follows')
      .select('follower_id,created_at')
      .eq('following_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (queryError) {
      showError(queryError.message);
      return;
    }

    const ids = (data ?? []).map((item) => item.follower_id);

    if (ids.length === 0) {
      setIncomingRequests([]);
      return;
    }

    const { data: people, error: peopleError } = await db
      .from('profiles')
      .select('*')
      .in('id', ids);

    if (peopleError) {
      showError(peopleError.message);
      return;
    }

    const requesters = (people ?? []) as Profile[];

    setIncomingRequests(requesters);

    setProfiles((old) => {
      const next = { ...old };

      requesters.forEach((person) => {
        next[person.id] = person;
      });

      return next;
    });
  }

  async function loadNotifications() {
    if (!user) return;

    const { data, error: queryError } = await db
      .from('notifications')
      .select('*')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(40);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    setNotifications((data ?? []) as Notice[]);
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (authMode === 'signup' && !addingAccount && !forgotPassword) {
        const signupClient = createPendingAccountClient(email);

        if (!signupName.trim() || !signupUsername.trim() || !signupAge) {
          throw new Error(language === 'ar' ? 'يرجى إدخال الاسم واسم المستخدم والعمر.' : language === 'fr' ? 'Veuillez saisir le nom, le nom d’utilisateur et l’âge.' : 'Please enter your name, username, and age.');
        }
        if (!/^[a-zA-Z0-9._]{3,30}$/.test(signupUsername.trim())) {
          throw new Error(t('usernameInvalid'));
        }
        const ageValue = Number(signupAge);
        if (!Number.isInteger(ageValue) || ageValue < 13 || ageValue > 120) {
          throw new Error(language === 'ar' ? 'يجب أن يكون العمر بين 13 و120 سنة.' : language === 'fr' ? 'L’âge doit être compris entre 13 et 120 ans.' : 'Age must be between 13 and 120.');
        }

        const { data, error: signupError } = await signupClient.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: signupName.trim(),
              username: signupUsername.trim().replace(/^@/, ''),
              age: ageValue,
            },
          },
        });

        if (signupError) throw signupError;

        if (data.session && data.user) {
          await activateAccountSession(signupClient, data.session, data.user);

          showMessage(t('signupSuccess'));
        } else {
          showMessage(t('signupConfirm'));
        }

        return;
      }

      const authClient = pendingAuthClient || createPendingAccountClient(email);

      if (!pendingAuthClient) {
        setPendingAuthClient(authClient);
      }

      if (forgotPassword) {
        if (!otpSent) {
          const { error: otpError } = await authClient.auth.signInWithOtp({
            email: email.trim(),
            options: { shouldCreateUser: false },
          });

          if (otpError) throw otpError;

          setOtpSent(true);
          setOtpCode('');
          setResetOtpVerified(false);
          showMessage(t('resetCodeSent'));

          return;
        }

        if (!resetOtpVerified) {
          if (!otpCode.trim()) {
            throw new Error(t('invalidOtp'));
          }

          const { error: verifyError } = await authClient.auth.verifyOtp({
            email: email.trim(),
            token: otpCode.trim(),
            type: 'email',
          });

          if (verifyError) throw verifyError;

          setResetOtpVerified(true);
          setOtpCode('');
          showMessage(t('resetCodeVerified'));

          return;
        }

        if (newPassword.length < 8) {
          throw new Error(t('newPasswordMin'));
        }

        if (newPassword !== confirmPassword) {
          throw new Error(t('passwordsMismatch'));
        }

        const { error: updateError } = await authClient.auth.updateUser({
          password: newPassword,
        });

        if (updateError) throw updateError;

        const { data: sessionData, error: sessionError } =
          await authClient.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session || !sessionData.session.user) {
          throw new Error(t('authError'));
        }

        await activateAccountSession(
          authClient,
          sessionData.session,
          sessionData.session.user
        );

        showMessage(t('resetPasswordSuccess'));
        return;
      }

      const { data, error: signinError } =
        await authClient.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signinError) throw signinError;

      if (!data.session || !data.user) {
        throw new Error(t('authError'));
      }

      await activateAccountSession(authClient, data.session, data.user);
    } catch (err) {
      showError(err instanceof Error ? err.message : t('authError'));
    } finally {
      setBusy(false);
    }
  }

  async function switchAccount(accountId: string) {
    if (!accountId || accountId === user?.id) return;

    setBusy(true);

    try {
      const client = createAccountClient(accountId);

      const { data, error: sessionError } = await client.auth.getSession();

      if (sessionError) throw sessionError;

      if (!data.session) {
        throw new Error(t('accountSessionMissing'));
      }

      setDb(client);
      setUser(data.session.user);
      setActiveAccountId(accountId);

      try {
        localStorage.setItem('vibely-active-account', accountId);
      } catch {
        // Ignore.
      }

      setPage('home');
      setChatUser(null);
      setActiveGroup(null);

      showMessage(t('accountSwitched'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('accountSwitchError'));
    } finally {
      setBusy(false);
    }
  }

  function startAddAccount() {
    if (savedAccounts.length >= 5) {
      showError(t('maxAccounts'));
      return;
    }

    setAddingAccount(true);
    setPendingAuthClient(null);
    setAuthMode('login');
    setForgotPassword(false);
    setResetOtpVerified(false);
    setEmail('');
    setOtpSent(false);
    setOtpCode('');
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setMessage('');
  }

  function startForgotPassword() {
    setForgotPassword(true);
    setPendingAuthClient(null);
    setOtpSent(false);
    setOtpCode('');
    setResetOtpVerified(false);
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setMessage('');
  }

  function cancelForgotPassword() {
    setForgotPassword(false);
    setPendingAuthClient(null);
    setOtpSent(false);
    setOtpCode('');
    setResetOtpVerified(false);
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setMessage('');
  }

  async function removeSavedAccount(accountId: string) {
    const remaining = savedAccounts.filter(
      (account) => account.id !== accountId
    );

    try {
      localStorage.setItem('vibely-saved-accounts', JSON.stringify(remaining));

      localStorage.removeItem(`vibely-account-${accountId}`);

      setSavedAccounts(remaining);

      if (accountId === user?.id) {
        await db.auth.signOut();

        let restoredAnotherAccount = false;

        for (const account of remaining) {
          const client = createAccountClient(account.id);
          const { data } = await client.auth.getSession();

          if (data.session) {
            setDb(client);
            setUser(data.session.user);
            setActiveAccountId(account.id);

            localStorage.setItem('vibely-active-account', account.id);

            restoredAnotherAccount = true;
            break;
          }
        }

        if (!restoredAnotherAccount) {
          setUser(null);
          setDb(supabase);
          setActiveAccountId('');
          localStorage.removeItem('vibely-active-account');
        }
      }

      showMessage(t('accountRemoved'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('accountRemoveError'));
    }
  }

  async function logout() {
    setBusy(true);

    const { error: logoutError } = await db.auth.signOut();

    if (logoutError) {
      showError(logoutError.message);
    }

    setBusy(false);
  }

  async function uploadAvatar(file?: File) {
    if (!user || !file) return;

    const validation = validMedia(file, language, true);

    if (validation) {
      showError(validation);
      return;
    }

    setBusy(true);

    try {
      const path = `${user.id}/avatars/${crypto.randomUUID()}.${fileExtension(
        file
      )}`;

      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { error: updateError } = await db
        .from('profiles')
        .update({ avatar_path: path })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();

      showMessage(t('avatarSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('avatarError'));
    } finally {
      setBusy(false);
    }
  }

  async function uploadCover(file?: File) {
    if (!user || !file) return;

    const validation = validMedia(file, language, true);

    if (validation) {
      showError(validation);
      return;
    }

    setBusy(true);

    try {
      const path = `${user.id}/covers/${crypto.randomUUID()}.${fileExtension(
        file
      )}`;

      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { error: updateError } = await db
        .from('profiles')
        .update({ cover_path: path })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();

      showMessage(t('coverSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('coverError'));
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) return;

    const username = editUsername.trim().replace(/^@/, '');

    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
      showError(t('usernameInvalid'));
      return;
    }

    setBusy(true);

    try {
      const websiteUrl = normalizeOptionalUrl(
        editWebsite,
        t('website'),
        language
      );

      const tiktokUrl = normalizeOptionalUrl(editTikTok, t('tiktok'), language);

      const youtubeUrl = normalizeOptionalUrl(
        editYouTube,
        t('youtube'),
        language
      );

      const { error: updateError } = await db
        .from('profiles')
        .update({
          username,
          display_name: editName.trim() || t('member'),
          bio: editBio.trim(),
          website_url: websiteUrl,
          tiktok_url: tiktokUrl,
          youtube_url: youtubeUrl,
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();

      showMessage(t('profileSaveSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('profileSaveError'));
    } finally {
      setBusy(false);
    }
  }

  async function savePrivacy(nextValue: boolean) {
    if (!user) return;

    setBusy(true);

    try {
      const { error: updateError } = await db
        .from('profiles')
        .update({ is_private: nextValue })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setIsPrivate(nextValue);

      await loadProfile();
      await loadFeed();

      showMessage(nextValue ? t('accountPrivate') : t('accountPublic'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('privacyError'));
    } finally {
      setBusy(false);
    }
  }

  async function saveConnectionListsPrivacy(nextValue: boolean) {
    if (!user) return;
    setBusy(true);
    try {
      const { error: updateError } = await db
        .from('profiles')
        .update({ connection_lists_public: nextValue })
        .eq('id', user.id);
      if (updateError) throw updateError;
      setConnectionListsPublic(nextValue);
      await loadProfile();
      setConnectionListOpen(null);
      showMessage(nextValue ? t('connectionListsPublic') : t('connectionListsPrivate'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('privacyError'));
    } finally {
      setBusy(false);
    }
  }

  async function openConnectionList(profileId: string, listType: 'followers' | 'following') {
    if (!user) return;
    setConnectionListProfileId(profileId);
    setConnectionListOpen(listType);
    setConnectionListPeople([]);
    setConnectionListLoading(true);
    const { data, error: listError } = await db.rpc('vibely_get_connection_list', {
      p_profile_id: profileId,
      p_list_type: listType,
    });
    if (listError) {
      showError(listError.message);
      setConnectionListOpen(null);
    } else {
      setConnectionListPeople((data ?? []) as ConnectionPerson[]);
    }
    setConnectionListLoading(false);
  }

  function renderConnectionLists(profileId: string, isOwner: boolean, isPublic: boolean) {
    if (!isOwner && !isPublic) return null;
    return (
      <div className="connection-lists-area">
        <div className="connection-list-buttons">
          <button type="button" className="small-button secondary" onClick={() => void openConnectionList(profileId, 'followers')}>
            {t('followersList')}
          </button>
          <button type="button" className="small-button secondary" onClick={() => void openConnectionList(profileId, 'following')}>
            {t('followingList')}
          </button>
        </div>
        {connectionListProfileId === profileId && connectionListOpen && (
          <div className="connection-list-panel">
            <div className="connection-list-heading">
              <strong>{t(connectionListOpen === 'followers' ? 'followersList' : 'followingList')}</strong>
              <button type="button" className="small-button secondary" onClick={() => setConnectionListOpen(null)}>{t('closeConnectionList')}</button>
            </div>
            {connectionListLoading ? <p className="muted">{t('loading')}</p> : connectionListPeople.length === 0 ? <p className="muted">{t('noConnectionPeople')}</p> : connectionListPeople.map((person) => (
              <button type="button" className="connection-list-person" key={person.id} onClick={() => {
                const fullPerson = profiles[person.id] || ({ ...person, bio: '', cover_path: null, website_url: null, tiktok_url: null, youtube_url: null, is_private: false } as Profile);
                setConnectionListOpen(null);
                void openPublicProfile(fullPerson);
              }}>
                {avatar(person.avatar_path, 'small')}
                <span><strong>{person.display_name || t('member')}</strong><small>@{person.username}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (newPassword.length < 8) {
      showError(t('newPasswordMin'));
      return;
    }

    if (newPassword !== confirmPassword) {
      showError(t('passwordsMismatch'));
      return;
    }

    setBusy(true);

    try {
      const { error: passwordError } = await db.auth.updateUser({
        password: newPassword,
      });

      if (passwordError) throw passwordError;

      setNewPassword('');
      setConfirmPassword('');

      showMessage(t('passwordSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('passwordError'));
    } finally {
      setBusy(false);
    }
  }

  async function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !mediaFile) {
      showError(t('chooseMediaFirst'));
      return;
    }

    const validation = validMedia(mediaFile, language);

    if (validation) {
      showError(validation);
      return;
    }

    setBusy(true);

    try {
      const path = `${user.id}/posts/${crypto.randomUUID()}.${fileExtension(
        mediaFile
      )}`;

      const mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image';

      const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(path, mediaFile, {
          upsert: false,
          contentType: mediaFile.type,
        });

      if (uploadError) throw uploadError;

      const { error: postError } = await db.from('posts').insert({
        user_id: user.id,
        image_path: path,
        media_type: mediaType,
        caption: caption.trim(),
      });

      if (postError) throw postError;

      setCaption('');
      setMediaFile(null);

      await loadFeed();

      showMessage(t('postSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('postError'));
    } finally {
      setBusy(false);
    }
  }

  async function deletePost(post: Post) {
    if (!user || post.user_id !== user.id) {
      showError(t('deleteOwnOnly'));
      return;
    }

    if (!window.confirm(t('deleteConfirm'))) return;

    setBusy(true);

    try {
      const { data, error: deleteError } = await db
        .from('posts')
        .delete()
        .eq('id', post.id)
        .eq('user_id', user.id)
        .select('id')
        .maybeSingle();

      if (deleteError) throw deleteError;

      if (!data) {
        throw new Error(t('deleteNotFound'));
      }

      setPosts((old) => old.filter((item) => item.id !== post.id));

      setLiked((old) => old.filter((id) => id !== post.id));

      setLikeCounts((old) => {
        const next = { ...old };
        delete next[post.id];
        return next;
      });

      setComments((old) => {
        const next = { ...old };
        delete next[post.id];
        return next;
      });

      if (commentsOpen === post.id) {
        setCommentsOpen(null);
      }

      const { error: mediaError } = await db.storage
        .from(BUCKET)
        .remove([post.image_path]);

      setMediaUrls((old) => {
        const next = { ...old };
        delete next[post.image_path];
        return next;
      });

      showMessage(mediaError ? t('postDeletePartial') : t('postDeleteSuccess'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('deleteNotFound'));
    } finally {
      setBusy(false);
    }
  }

  async function toggleLike(postId: string) {
    if (!user) return;

    const alreadyLiked = liked.includes(postId);

    const result = alreadyLiked
      ? await db
          .from('likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id)
      : await db.from('likes').insert({
          post_id: postId,
          user_id: user.id,
        });

    if (result.error) {
      showError(result.error.message);
      return;
    }

    await loadFeed();
  }

  async function openComments(postId: string) {
    if (commentsOpen === postId) {
      setCommentsOpen(null);
      return;
    }

    setCommentsOpen(postId);

    const { data, error: queryError } = await db
      .from('comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (queryError) {
      showError(queryError.message);
      return;
    }

    const items = (data ?? []) as Comment[];

    setComments((old) => ({
      ...old,
      [postId]: items,
    }));

    const ids = [...new Set(items.map((item) => item.user_id))];

    if (ids.length) {
      const { data: people, error: peopleError } = await db
        .from('profiles')
        .select('*')
        .in('id', ids);

      if (peopleError) {
        showError(peopleError.message);
        return;
      }

      if (people) {
        setProfiles((old) => {
          const next = { ...old };

          people.forEach((person) => {
            next[person.id] = person as Profile;
          });

          return next;
        });
      }
    }
  }

  async function addComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();

    if (!user || !commentText.trim()) return;

    const { error: insertError } = await db.from('comments').insert({
      post_id: postId,
      user_id: user.id,
      content: commentText.trim(),
    });

    if (insertError) {
      showError(insertError.message);
      return;
    }

    setCommentText('');

    const { data, error: queryError } = await db
      .from('comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (queryError) {
      showError(queryError.message);
      return;
    }

    setComments((old) => ({
      ...old,
      [postId]: (data ?? []) as Comment[],
    }));

    setCommentsOpen(postId);

    showMessage(t('commentAdded'));
  }

  async function searchPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const term = search.trim().replace(/^@/, '');

    if (!term) {
      setSearchResults([]);
      return;
    }

    const { data, error: queryError } = await db
      .from('profiles')
      .select('*')
      .ilike('username', `%${term}%`)
      .limit(30);

    if (queryError) {
      showError(queryError.message);
      return;
    }

    setSearchResults((data ?? []) as Profile[]);
  }

  async function toggleFollow(person: Profile) {
    if (!user || person.id === user.id) return;

    const isAccepted = following.includes(person.id);
    const isPending = pendingFollowing.includes(person.id);

    if (isAccepted || isPending) {
      const { error: deleteError } = await db
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', person.id);

      if (deleteError) {
        showError(deleteError.message);
        return;
      }

      await loadFollowing();

      showMessage(isPending ? t('followCancelRequest') : t('unfollowed'));

      return;
    }

    const status = person.is_private ? 'pending' : 'accepted';

    const { error: insertError } = await db.from('follows').insert({
      follower_id: user.id,
      following_id: person.id,
      status,
    });

    if (insertError) {
      showError(insertError.message);
      return;
    }

    await loadFollowing();

    showMessage(person.is_private ? t('followRequestSent') : t('followed'));
  }

  async function handleFollowRequest(personId: string, accept: boolean) {
    if (!user) return;

    setBusy(true);

    try {
      if (accept) {
        const { data, error: updateError } = await db
          .from('follows')
          .update({ status: 'accepted' })
          .eq('follower_id', personId)
          .eq('following_id', user.id)
          .eq('status', 'pending')
          .select('follower_id')
          .maybeSingle();

        if (updateError) throw updateError;
        if (!data) throw new Error(t('requestNotFound'));
      } else {
        const { data, error: deleteError } = await db
          .from('follows')
          .delete()
          .eq('follower_id', personId)
          .eq('following_id', user.id)
          .eq('status', 'pending')
          .select('follower_id')
          .maybeSingle();

        if (deleteError) throw deleteError;
        if (!data) throw new Error(t('requestNotFound'));
      }

      await loadIncomingRequests();
      await loadFollowing();
      await loadFeed();

      showMessage(accept ? t('requestAccepted') : t('requestRejected'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('requestError'));
    } finally {
      setBusy(false);
    }
  }

  async function loadConversations() {
    if (!user) {
      setConversations([]);
      return;
    }

    setConversationLoading(true);

    try {
      const [sent, received] = await Promise.all([
        db
          .from('messages')
          .select('*')
          .not('deleted_for', 'cs', `{${user.id}}`)
          .eq('sender_id', user.id)
          .order('created_at', { ascending: false })
          .limit(300),

        db
          .from('messages')
          .select('*')
          .not('deleted_for', 'cs', `{${user.id}}`)
          .eq('receiver_id', user.id)
          .order('created_at', { ascending: false })
          .limit(300),
      ]);

      if (sent.error || received.error) {
        throw new Error(
          sent.error?.message ||
            received.error?.message ||
            t('messageLoadError')
        );
      }

      // إزالة الرسائل المكررة، خصوصًا في المحادثة الذاتية.
      const uniqueMessages = new Map<string, Message>();

      [...(sent.data ?? []), ...(received.data ?? [])].forEach((item) => {
        uniqueMessages.set(item.id, item as Message);
      });

      const allMessages = [...uniqueMessages.values()];

      allMessages.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      const grouped = new Map<
        string,
        { lastMessage: Message; unreadCount: number }
      >();

      allMessages.forEach((item) => {
        const otherId =
          item.sender_id === user.id ? item.receiver_id : item.sender_id;

        const existing = grouped.get(otherId);

        if (!existing) {
          grouped.set(otherId, {
            lastMessage: item,
            unreadCount: item.receiver_id === user.id && !item.read_at ? 1 : 0,
          });
        } else if (item.receiver_id === user.id && !item.read_at) {
          existing.unreadCount += 1;
        }
      });

      const ids = [...grouped.keys()];

      if (ids.length === 0) {
        setConversations([]);
        return;
      }

      const { data: people, error: peopleError } = await db
        .from('profiles')
        .select('*')
        .in('id', ids);

      if (peopleError) throw peopleError;

      const peopleMap: Record<string, Profile> = {};

      (people ?? []).forEach((person) => {
        peopleMap[person.id] = person as Profile;
      });

      setProfiles((old) => ({
        ...old,
        ...peopleMap,
      }));

      const nextConversations: Conversation[] = ids
        .filter((id) => Boolean(peopleMap[id]))
        .map((id) => ({
          person: peopleMap[id],
          lastMessage: grouped.get(id)!.lastMessage,
          unreadCount: grouped.get(id)!.unreadCount,
        }))
        .sort(
          (a, b) =>
            new Date(b.lastMessage.created_at).getTime() -
            new Date(a.lastMessage.created_at).getTime()
        );

      setConversations(nextConversations);
    } catch (err) {
      showError(err instanceof Error ? err.message : t('messageLoadError'));
    } finally {
      setConversationLoading(false);
    }
  }

  async function openChat(person: Profile) {
    if (!user) return;

    setChatUser(person);
    setPage('messages');
    setShowNewChat(false);
    setSearchResults([]);
    setChatLoading(true);
    setChatMessages([]);

    try {
      let combined: Message[] = [];

      // في المحادثة الذاتية نقرأ الرسائل مرة واحدة فقط.
      if (person.id === user.id) {
        const { data, error: queryError } = await db
          .from('messages')
          .select('*')
          .not('deleted_for', 'cs', `{${user.id}}`)
          .eq('sender_id', user.id)
          .eq('receiver_id', user.id)
          .order('created_at', { ascending: true });

        if (queryError) throw queryError;

        combined = (data ?? []) as Message[];
      } else {
        const [sent, received] = await Promise.all([
          db
            .from('messages')
            .select('*')
            .not('deleted_for', 'cs', `{${user.id}}`)
            .eq('sender_id', user.id)
            .eq('receiver_id', person.id),

          db
            .from('messages')
            .select('*')
            .not('deleted_for', 'cs', `{${user.id}}`)
            .eq('sender_id', person.id)
            .eq('receiver_id', user.id),
        ]);

        if (sent.error || received.error) {
          throw new Error(
            sent.error?.message ||
              received.error?.message ||
              t('messageLoadError')
          );
        }

        const uniqueMessages = new Map<string, Message>();

        [...(sent.data ?? []), ...(received.data ?? [])].forEach((item) => {
          uniqueMessages.set(item.id, item as Message);
        });

        combined = [...uniqueMessages.values()];
      }

      combined.sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      setChatMessages(combined);

      const { error: readError } = await db
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('sender_id', person.id)
        .eq('receiver_id', user.id)
        .is('read_at', null);

      if (readError) throw readError;

      await loadConversations();
    } catch (err) {
      showError(err instanceof Error ? err.message : t('messageLoadError'));
    } finally {
      setChatLoading(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !chatUser || !chatText.trim()) return;

    const content = chatText.trim();

    const payload = {
      sender_id: user.id,
      receiver_id: chatUser.id,
      content,
      ...(chatUser.id === user.id ? { read_at: new Date().toISOString() } : {}),
    };

    const { error: insertError } = await db.from('messages').insert(payload);

    if (insertError) {
      showError(insertError.message);
      return;
    }

    setChatText('');

    await openChat(chatUser);
    showMessage(t('messageSent'));
  }

  async function sendChatAttachment(file: File, kind: 'image' | 'audio') {
    if (!user || !chatUser) return;
    if (kind === 'image' && !file.type.startsWith('image/')) {
      showError(t('chooseImage'));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showError(t('fileTooLarge'));
      return;
    }
    setChatUploading(true);
    try {
      const ext = file.name.includes('.') ? file.name.split('.').pop() : (kind === 'audio' ? 'webm' : 'jpg');
      const path = `${user.id}/messages/${crypto.randomUUID()}.${ext || (kind === 'audio' ? 'webm' : 'jpg')}`;
      const { error: uploadError } = await db.storage.from(BUCKET).upload(path, file, {
        upsert: false,
        contentType: file.type || (kind === 'audio' ? 'audio/webm' : 'image/jpeg'),
      });
      if (uploadError) throw uploadError;
      const content = `${kind === 'image' ? CHAT_IMAGE_PREFIX : CHAT_AUDIO_PREFIX}${path}`;
      const { error: insertError } = await db.from('messages').insert({
        sender_id: user.id,
        receiver_id: chatUser.id,
        content,
        ...(chatUser.id === user.id ? { read_at: new Date().toISOString() } : {}),
      });
      if (insertError) {
        await db.storage.from(BUCKET).remove([path]);
        throw insertError;
      }
      await openChat(chatUser);
      showMessage(t('messageSent'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('attachmentError'));
    } finally {
      setChatUploading(false);
    }
  }

  async function handleChatImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) await sendChatAttachment(file, 'image');
  }

  async function toggleVoiceRecording() {
    if (!chatUser || !user) return;
    if (isRecordingVoice && voiceRecorderRef.current) {
      voiceRecorderRef.current.stop();
      setIsRecordingVoice(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showError(t('recordingUnsupported'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      voiceChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) voiceChunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) {
          const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || 'audio/webm' });
          await sendChatAttachment(file, 'audio');
        }
        voiceRecorderRef.current = null;
      };
      voiceRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingVoice(true);
    } catch (err) {
      showError(err instanceof Error ? err.message : t('recordingUnsupported'));
    }
  }

  async function deleteChatMessageForMe(message: Message) {
    if (!user) return;
    const { error: deleteError } = await db.rpc('vibely_delete_message_for_me', {
      p_message_id: message.id,
    });
    if (deleteError) {
      showError(deleteError.message);
      return;
    }
    setChatMessages((old) => old.filter((item) => item.id !== message.id));
    setOpenMessageMenu(null);
    await loadConversations();
    showMessage(t('messageDeletedForMe'));
  }

  async function removeChatMessageForEveryone(message: Message) {
    if (!user || message.sender_id !== user.id) return;
    if (!window.confirm(t('messageDeleteConfirm'))) return;
    const { error: deleteError } = await db.rpc('vibely_delete_message_for_both', {
      p_message_id: message.id,
    });
    if (deleteError) {
      showError(deleteError.message);
      return;
    }
    setChatMessages((old) => old.filter((item) => item.id !== message.id));
    setOpenMessageMenu(null);
    await loadConversations();
    showMessage(t('messageRemovedForEveryone'));
  }

  async function deleteConversation() {
    if (!user || !chatUser) return;
    if (!window.confirm(t('confirmDeleteConversation'))) return;
    const otherUserId = chatUser.id;
    const { error: deleteError } = await db.rpc('vibely_delete_conversation_for_both', {
      p_other_user_id: otherUserId,
    });
    if (deleteError) {
      showError(deleteError.message);
      return;
    }
    setChatMessages([]);
    setChatUser(null);
    await loadConversations();
    showMessage(t('conversationDeleted'));
  }

  async function togglePinChatMessage(message: Message) {
    if (!user) return;
    const nextPinned = !message.is_pinned;
    const { error: pinError } = await db.rpc('vibely_set_message_pinned', {
      p_message_id: message.id,
      p_is_pinned: nextPinned,
    });
    if (pinError) {
      showError(pinError.message);
      return;
    }
    setChatMessages((old) => old.map((item) => item.id === message.id ? { ...item, is_pinned: nextPinned } : item));
    setOpenMessageMenu(null);
    showMessage(nextPinned ? t('messagePinned') : t('messageUnpinned'));
  }

  async function copyChatMessage(message: Message) {
    try {
      await navigator.clipboard.writeText(message.content);
      showMessage(t('copied'));
    } catch {
      showError(language === 'ar' ? 'تعذر نسخ الرسالة من هذا المتصفح.' : language === 'fr' ? 'Impossible de copier ce message dans ce navigateur.' : 'Could not copy this message in this browser.');
    }
  }

  // فتح نافذة مشاركة المنشور أو الريلز.
  async function openShareDialog(post: Post) {
    if (!user) return;

    setSharingPost(post);
    setShareSearch('');
    setShareResults([]);

    const { data, error: peopleError } = await db
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .order('username', { ascending: true })
      .limit(100);

    if (peopleError) {
      // إذا لم تتوفر قائمة الحسابات، نعرض المحادثات الموجودة.
      setShareResults(conversations.map((conversation) => conversation.person));
      showError(peopleError.message);
      return;
    }

    setShareResults((data ?? []) as Profile[]);
  }

  async function searchSharePeople(value: string) {
    setShareSearch(value);

    if (!user) return;

    const term = value.trim().replace(/^@/, '');

    let query = db
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .order('username', { ascending: true })
      .limit(50);

    if (term) {
      query = query.ilike('username', `%${term}%`);
    }

    const { data, error: peopleError } = await query;

    if (peopleError) {
      showError(peopleError.message);
      return;
    }

    setShareResults((data ?? []) as Profile[]);
  }

  async function sharePostTo(person: Profile) {
    if (!user || !sharingPost) return;

    setShareBusy(true);

    try {
      const sharedContent = `${SHARE_POST_PREFIX}${sharingPost.id}`;

      const { error: insertError } = await db.from('messages').insert({
        sender_id: user.id,
        receiver_id: person.id,
        content: sharedContent,
      });

      if (insertError) throw insertError;

      setSharingPost(null);
      setShareResults([]);
      setShareSearch('');

      await loadConversations();

      showMessage(t('shareSent'));
    } catch (err) {
      showError(err instanceof Error ? err.message : t('shareError'));
    } finally {
      setShareBusy(false);
    }
  }

  // فتح المنشور الذي تمت مشاركته داخل الرسائل.
  async function openSharedPost(postId: string) {
    try {
      const { data, error: postError } = await db
        .from('posts')
        .select('id,user_id,image_path,media_type,caption,created_at')
        .eq('id', postId)
        .maybeSingle();

      if (postError) throw postError;

      if (!data) {
        throw new Error(t('sharedPostUnavailable'));
      }

      const shared = data as Post;
      setSharedPostPreview(shared);

      const { data: author, error: authorError } = await db
        .from('profiles')
        .select('*')
        .eq('id', shared.user_id)
        .maybeSingle();

      if (!authorError && author) {
        setProfiles((old) => ({
          ...old,
          [author.id]: author as Profile,
        }));
      }
    } catch {
      showError(t('sharedPostUnavailable'));
    }
  }

  async function markNotificationsRead() {
    if (!user) return;

    const { error: updateError } = await db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', user.id)
      .is('read_at', null);

    if (updateError) {
      showError(updateError.message);
    } else {
      await loadNotifications();
    }
  }

  function avatar(path: string | null, size = 'normal') {
    const src = path ? mediaUrls[path] : '';

    return (
      <div className={`avatar ${size}`}>
        {src ? <img src={src} alt={t('profile')} /> : <span>👤</span>}
      </div>
    );
  }

  function renderPostMedia(post: Post, isReel = false) {
    const resolved = Object.prototype.hasOwnProperty.call(
      mediaUrls,
      post.image_path
    );

    const src = mediaUrls[post.image_path];

    if (!resolved) {
      return <div className="media-loading">{t('loadingMedia')}</div>;
    }

    if (!src) {
      return <div className="media-loading">{t('mediaError')}</div>;
    }

    if (post.media_type === 'video') {
      return (
        <video
          className={`post-media ${isReel ? 'reel-media' : ''}`}
          src={src}
          controls
          muted={isReel}
          loop={isReel}
          playsInline={isReel}
          preload="metadata"
        />
      );
    }

    return <img className="post-media" src={src} alt={t('latestPosts')} />;
  }

  function personCard(person: Profile) {
    const isAccepted = following.includes(person.id);
    const isPending = pendingFollowing.includes(person.id);

    const buttonText = isAccepted
      ? t('unfollow')
      : isPending
      ? t('cancelRequest')
      : person.is_private
      ? t('requestFollow')
      : t('follow');

    return (
      <div className="person-card" key={person.id}>
        {avatar(person.avatar_path)}

        <div className="person-details">
          <button
            type="button"
            style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'start' }}
            onClick={() => void openPublicProfile(person)}
          >
            <strong>{person.display_name || t('member')}</strong>
          </button>
          <span>@{person.username}</span>

          {person.is_private && (
            <small className="private-label">{t('privateAccount')}</small>
          )}
        </div>

        {user && person.id !== user.id && (
          <div className="person-actions">
            <button
              className="small-button"
              onClick={() => void toggleFollow(person)}
            >
              {buttonText}
            </button>

            <button
              className="small-button secondary"
              onClick={() => void openChat(person)}
            >
              {t('message')}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading" dir={direction} style={backgroundStyle}>
        VIBELY ✦
      </div>
    );
  }

  if (!user || addingAccount) {
    return (
      <div
        className={`auth-page auth-instagram ${themeMode} theme-${accentTheme}`}
        dir={direction}
        style={backgroundStyle}
      >
        <div className="auth-layout">
          <section className="auth-box auth-card">
            <div className="logo auth-logo">
              VIBELY <span>✦</span>
            </div>
            <select className="language-select auth-language-select" aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>

            <p className="tagline auth-tagline">{t('tagline')}</p>

            <h1>
              {addingAccount
                ? t('addAccountTitle')
                : authMode === 'signup'
                ? t('signupTitle')
                : forgotPassword
                ? t('resetPasswordTitle')
                : t('loginTitle')}
            </h1>

            {!addingAccount && !forgotPassword && (
              <div className="auth-switch">
                <button
                  type="button"
                  className={authMode === 'signup' ? 'chosen' : ''}
                  onClick={() => {
                    setAuthMode('signup');
                    setForgotPassword(false);
                    setResetOtpVerified(false);
                    setPendingAuthClient(null);
                    setOtpSent(false);
                    setOtpCode('');
                    setError('');
                    setMessage('');
                  }}
                >
                  {t('signupTab')}
                </button>

                <button
                  type="button"
                  className={authMode === 'login' ? 'chosen' : ''}
                  onClick={() => {
                    setAuthMode('login');
                    setForgotPassword(false);
                    setResetOtpVerified(false);
                    setPendingAuthClient(null);
                    setOtpSent(false);
                    setOtpCode('');
                    setError('');
                    setMessage('');
                  }}
                >
                  {t('loginTab')}
                </button>
              </div>
            )}

            <form onSubmit={handleAuth}>
              <label>{t('email')}</label>

              <input
                type="email"
                required
                value={email}
                readOnly={forgotPassword && otpSent}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('email')}
                autoComplete="email"
              />

              {authMode === 'signup' && !addingAccount && !forgotPassword ? (
                <>
                  <label>{t('signupName')}</label>
                  <input type="text" required maxLength={60} value={signupName} onChange={(event) => setSignupName(event.target.value)} placeholder={t('signupNamePlaceholder')} autoComplete="name" />
                  <label>{t('signupUsername')}</label>
                  <input type="text" required minLength={3} maxLength={30} value={signupUsername} onChange={(event) => setSignupUsername(event.target.value.replace(/[^a-zA-Z0-9._]/g, ''))} placeholder={t('signupUsernamePlaceholder')} autoComplete="username" dir="ltr" />
                  <label>{t('signupAge')}</label>
                  <input type="number" required min={13} max={120} value={signupAge} onChange={(event) => setSignupAge(event.target.value)} placeholder={t('signupAge')} />
                  <label>{t('password')}</label>

                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t('passwordHint')}
                    autoComplete="new-password"
                  />
                </>
              ) : forgotPassword ? (
                <>
                  {otpSent && !resetOtpVerified && (
                    <>
                      <label>{t('otpCode')}</label>

                      <input
                        type="text"
                        required
                        value={otpCode}
                        onChange={(event) =>
                          setOtpCode(event.target.value.replace(/\s/g, ''))
                        }
                        placeholder="123456"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={12}
                        dir="ltr"
                      />
                    </>
                  )}

                  {resetOtpVerified && (
                    <>
                      <label>{t('newPassword')}</label>

                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder={t('newPasswordPlaceholder')}
                        autoComplete="new-password"
                      />

                      <label>{t('confirmPassword')}</label>

                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        placeholder={t('confirmPasswordPlaceholder')}
                        autoComplete="new-password"
                      />
                    </>
                  )}
                </>
              ) : (
                <>
                  <label>{t('password')}</label>

                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t('password')}
                    autoComplete="current-password"
                  />
                </>
              )}

              <button className="primary-button auth-submit" disabled={busy}>
                {busy
                  ? t('wait')
                  : forgotPassword
                  ? !otpSent
                    ? t('sendOtp')
                    : !resetOtpVerified
                    ? t('verifyOtp')
                    : t('resetPasswordAction')
                  : authMode === 'signup' && !addingAccount
                  ? t('createAccount')
                  : t('login')}
              </button>
            </form>

            {forgotPassword && otpSent && !resetOtpVerified && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setPendingAuthClient(null);
                  setOtpSent(false);
                  setOtpCode('');
                  setMessage('');
                  setError('');
                }}
              >
                {t('changeEmail')}
              </button>
            )}

            {forgotPassword && (
              <button
                type="button"
                className="text-button"
                onClick={cancelForgotPassword}
              >
                {t('cancelForgotPassword')}
              </button>
            )}

            {addingAccount && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setAddingAccount(false);
                  setPendingAuthClient(null);
                  setForgotPassword(false);
                  setOtpSent(false);
                  setOtpCode('');
                  setError('');
                  setMessage('');
                }}
              >
                {t('cancelAddAccount')}
              </button>
            )}

            <div className="auth-divider">
              <span></span>
              <small>VIBELY ✦</small>
              <span></span>
            </div>

            <p className="privacy">{t('privacyNote')}</p>

            {error && <div className="error-box">{error}</div>}
            {message && <div className="success-box">{message}</div>}
          </section>

          <aside className="auth-showcase">
            <div className="showcase-top">
              <span className="showcase-mark">V</span>
              <span>VIBELY SOCIAL</span>
            </div>

            <div className="showcase-copy">
              <span className="showcase-eyebrow">
                YOUR WORLD · YOUR MOMENTS
              </span>

              <h2>{t('welcome')}</h2>
              <p>{t('tagline')}</p>

              <p className="showcase-description">{t('welcomeText')}</p>
            </div>

            <div className="showcase-scene">
              <div className="scene-orbit orbit-one"></div>
              <div className="scene-orbit orbit-two"></div>

              <div className="scene-card scene-card-back">
                <div className="scene-card-image scene-image-two">
                  <span>✦</span>
                </div>

                <div className="scene-card-lines">
                  <span></span>
                  <span></span>
                </div>
              </div>

              <div className="scene-card scene-card-front">
                <div className="scene-card-header">
                  <div className="scene-avatar">V</div>

                  <div className="scene-user">
                    <strong>VIBELY</strong>
                    <small>{t('member')}</small>
                  </div>

                  <span className="scene-more">•••</span>
                </div>

                <div className="scene-card-image scene-image-main">
                  <span className="scene-star">✦</span>
                  <span className="scene-image-text">MAKE IT YOURS</span>
                </div>

                <div className="scene-card-actions">
                  <span>♡</span>
                  <span>◯</span>
                  <span>⌑</span>
                </div>

                <div className="scene-card-lines">
                  <span></span>
                  <span></span>
                </div>
              </div>

              <div className="scene-floating scene-floating-one">✦</div>
              <div className="scene-floating scene-floating-two">♡</div>
            </div>

            <div className="showcase-bottom">
              <div className="showcase-mini-stories">
                <span>V</span>
                <span>✦</span>
                <span>♡</span>
                <span>+</span>
              </div>

              <div>
                <strong>{t('stories')}</strong>
                <small>{t('explore')}</small>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  const coverUrl = profile?.cover_path
    ? mediaUrls[profile.cover_path] || ''
    : '';

  const profileLinks = [
    { label: t('tiktok'), url: profile?.tiktok_url },
    { label: t('youtube'), url: profile?.youtube_url },
    { label: t('website'), url: profile?.website_url },
  ].filter((item) => Boolean(item.url));

  return (
    <div
      className={`app ${themeMode} theme-${accentTheme}`}
      dir={direction}
      style={backgroundStyle}
    >
      <header className="topbar">
        <div className="logo">
          VIBELY <span>✦</span>
        </div>

        <div className="top-user">
          {avatar(profile?.avatar_path ?? null, 'tiny')}
          <span>{profile?.display_name || t('myAccount')}</span>
        </div>

        <div className="account-switcher">
          <select
            value={activeAccountId || user.id}
            disabled={busy}
            onChange={(event) => void switchAccount(event.target.value)}
            aria-label={t('switchAccount')}
          >
            {savedAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="small-button"
            onClick={startAddAccount}
            disabled={savedAccounts.length >= 5}
          >
            ＋
          </button>

          <button
            type="button"
            className="small-button reject-button"
            onClick={() => void removeSavedAccount(user.id)}
            title={t('removeSavedAccount')}
          >
            ×
          </button>
        </div>

        <button
          className="logout"
          onClick={() => void logout()}
          disabled={busy}
        >
          {t('logout')}
        </button>
      </header>

      <nav className="navigation">
        <button
          className={page === 'home' ? 'active' : ''}
          onClick={() => setPage('home')}
        >
          🏠 {t('home')}
        </button>

        <button
          className={page === 'explore' ? 'active' : ''}
          onClick={() => setPage('explore')}
        >
          🔎 {t('explore')}
        </button>

        <button
          className={page === 'reels' ? 'active' : ''}
          onClick={() => setPage('reels')}
        >
          🎬 {t('reels')}
        </button>

        <button
          className={page === 'messages' ? 'active' : ''}
          onClick={() => {
            setPage('messages');
            void loadConversations();
          }}
        >
          💬 {t('messages')}
        </button>

        <button
          className={page === 'notifications' ? 'active' : ''}
          onClick={() => {
            setPage('notifications');
            void markNotificationsRead();
          }}
        >
          🔔 {t('notifications')}{' '}
          {notifications.filter((notice) => !notice.read_at).length > 0 &&
            `(${notifications.filter((notice) => !notice.read_at).length})`}
        </button>

        <button
          className={page === 'profile' ? 'active' : ''}
          onClick={() => setPage('profile')}
        >
          👤 {t('profile')}
        </button>

        <button
          className={page === 'settings' ? 'active' : ''}
          onClick={() => setPage('settings')}
        >
          ⚙️ {t('settings')}
        </button>
      </nav>

      <main className="main">
        {error && <div className="error-box">{error}</div>}
        {message && <div className="success-box">{message}</div>}

        {page === 'home' && (
          <>
            <section className="stories-strip">
              <div className="stories-heading">
                <h2>{t('stories')}</h2>
                <span>{t('storyExpiry')}</span>
              </div>

              <div className="stories-list">
                <form className="story-create story-create-circle" onSubmit={createStory}>
                  <div className="story-own-wrap">
                    <button
                      type="button"
                      className="story-item story-own-item"
                      title={t('myStory')}
                      onClick={() => {
                        const ownStory = stories.find((item) => item.user_id === user?.id);
                        if (ownStory) void openStory(ownStory);
                      }}
                    >
                      <span className="story-ring story-own-ring">
                        {profile?.avatar_path && mediaUrls[profile.avatar_path] ? (
                          <img src={mediaUrls[profile.avatar_path]} alt={t('myStory')} />
                        ) : <span>👤</span>}
                      </span>
                      <small>{t('myStory')}</small>
                    </button>
                    <label className="story-add-trigger" title={t('addStory')}>
                      ＋
                      <input
                        className="story-file-input"
                        type="file"
                        accept="image/*,video/mp4,video/webm,video/quicktime"
                        onChange={(event) => setStoryFile(event.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                  {storyFile && (
                    <div className="story-publish-inline">
                      <input
                        value={storyCaption}
                        onChange={(event) => setStoryCaption(event.target.value)}
                        placeholder={t('storyCaption')}
                        maxLength={180}
                      />
                      <button className="small-button" type="submit" disabled={busy}>{t('publishStory')}</button>
                    </div>
                  )}
                </form>

                {stories
                  .filter((story, index, all) => story.user_id !== user?.id && following.includes(story.user_id) && all.findIndex((item) => item.user_id === story.user_id) === index)
                  .map((story) => {
                    const owner = profiles[story.user_id];
                    return (
                      <button
                        type="button"
                        className="story-item"
                        key={story.id}
                        onClick={() => void openStory(story)}
                      >
                        <span className="story-ring">
                          {owner?.avatar_path && mediaUrls[owner.avatar_path] ? (
                            <img src={mediaUrls[owner.avatar_path]} alt="" />
                          ) : <span>👤</span>}
                        </span>
                        <small>{owner?.username || t('member')}</small>
                      </button>
                    );
                  })}
              </div>
            </section>

            {activeStory && (
              <div
                className="story-viewer"
                role="dialog"
                aria-modal="true"
                onClick={() => setActiveStory(null)}
              >
                <div
                  className="story-viewer-card"
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    className="story-close"
                    onClick={() => setActiveStory(null)}
                  >
                    ×
                  </button>

                  {activeStory.media_type === 'video' ? (
                    <video
                      src={mediaUrls[activeStory.media_path]}
                      controls
                      autoPlay
                    />
                  ) : (
                    <img
                      src={mediaUrls[activeStory.media_path]}
                      alt={t('stories')}
                    />
                  )}

                  {activeStory.caption && <p>{activeStory.caption}</p>}
                  <div className="story-engagement">
                    <button type="button" className={storyLiked ? 'story-like-button liked' : 'story-like-button'} onClick={() => void toggleStoryLike()} disabled={storyEngagementBusy}>
                      ♥ {storyLiked ? t('storyUnlike') : t('storyLike')} · {storyLikeCount}
                    </button>
                    {activeStory.user_id === user?.id && (
                      <div className="story-viewer-list">
                        <strong>{t('storyViewers')} · {storyViewers.length}</strong>
                        {storyViewers.length === 0 ? <small>{t('noStoryViews')}</small> : storyViewers.map((person) => (
                          <div className="story-viewer-person" key={person.id}>
                            {avatar(person.avatar_path, 'tiny')}
                            <span>{person.username}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <section className="composer">
              <h2>{t('createPost')}</h2>

              <form onSubmit={publishPost}>
                <textarea
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder={t('postPlaceholder')}
                  maxLength={1000}
                />

                <div className="composer-row">
                  <label className="file-button">
                    {t('choosePhotoVideo')}

                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm,video/quicktime"
                      onChange={(event) =>
                        setMediaFile(event.target.files?.[0] ?? null)
                      }
                    />
                  </label>

                  <span className="file-hint">
                    {mediaFile?.name || t('noFile')}
                  </span>

                  <button
                    className="primary-button"
                    disabled={busy || !mediaFile}
                  >
                    {busy ? t('publishing') : t('publish')}
                  </button>
                </div>
              </form>
            </section>

            <h2 className="section-title">{t('latestPosts')}</h2>

            {posts.filter((post) => post.media_type !== 'video').length === 0 && (
              <div className="empty">{t('noPosts')}</div>
            )}

            {posts
              .filter((post) => post.media_type !== 'video')
              .map((post) => {
              const author = profiles[post.user_id];

              return (
                <article className="post-card" key={post.id}>
                  <div className="post-author">
                    {avatar(author?.avatar_path ?? null)}

                    <div>
                      <button
                        type="button"
                        style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: author ? 'pointer' : 'default', textAlign: 'start' }}
                        disabled={!author}
                        onClick={() => author && void openPublicProfile(author)}
                      >
                        <strong>{author?.display_name || t('member')}</strong>
                      </button>

                      <small>
                        @{author?.username || t('member')} ·{' '}
                        {new Date(post.created_at).toLocaleString(dateLocale)}
                      </small>
                    </div>

                    {author && author.id !== user.id && (
                      <button
                        className="follow-mini"
                        onClick={() => void toggleFollow(author)}
                      >
                        {following.includes(author.id)
                          ? t('followsYou')
                          : pendingFollowing.includes(author.id)
                          ? t('followPending')
                          : author.is_private
                          ? t('requestFollow')
                          : `+ ${t('follow')}`}
                      </button>
                    )}
                  </div>

                  {renderPostMedia(post)}

                  {post.caption && <p className="caption">{post.caption}</p>}

                  <div className="post-actions">
                    <button
                      className={liked.includes(post.id) ? 'liked' : ''}
                      onClick={() => void toggleLike(post.id)}
                    >
                      ♥ {likeCounts[post.id] || 0} {t('like')}
                    </button>

                    <button onClick={() => void openComments(post.id)}>
                      💬 {t('comments')}
                    </button>

                    <button
                      type="button"
                      onClick={() => void openShareDialog(post)}
                    >
                      ↗ {t('sharePost')}
                    </button>

                    {post.user_id === user.id && (
                      <button
                        type="button"
                        className="delete-post-button"
                        disabled={busy}
                        onClick={() => void deletePost(post)}
                      >
                        {t('deletePost')}
                      </button>
                    )}
                  </div>

                  {commentsOpen === post.id && (
                    <div className="comments">
                      {(comments[post.id] ?? []).map((comment) => (
                        <div className="comment" key={comment.id}>
                          <strong>
                            {profiles[comment.user_id]?.username || t('member')}
                            :
                          </strong>{' '}
                          {comment.content}
                        </div>
                      ))}

                      <form
                        onSubmit={(event) => void addComment(event, post.id)}
                      >
                        <input
                          value={commentText}
                          onChange={(event) =>
                            setCommentText(event.target.value)
                          }
                          placeholder={t('commentPlaceholder')}
                        />

                        <button className="small-button">{t('send')}</button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}

            <button className="refresh-button" onClick={() => void loadFeed()}>
              {t('refreshPosts')}
            </button>
          </>
        )}

        {page === 'reels' && (
          <section className="panel reels-page">
            <div className="reels-heading">
              <div>
                <h1>{t('reels')}</h1>
                <p className="muted">{t('welcomeText')}</p>
              </div>

              <span className="reels-heading-icon">▶</span>
            </div>

            {posts.filter((post) => post.media_type === 'video').length ===
              0 && <div className="empty">{t('noReels')}</div>}

            <div className="reels-feed">
              {posts
                .filter((post) => post.media_type === 'video')
                .map((post) => {
                  const author = profiles[post.user_id];

                  return (
                    <article className="reel-card" key={post.id}>
                      {renderPostMedia(post, true)}

                      <div className="reel-shade"></div>

                      <div className="reel-author">
                        {avatar(author?.avatar_path ?? null, 'small')}

                        <div>
                          <button
                            type="button"
                            style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: author ? 'pointer' : 'default', textAlign: 'start' }}
                            disabled={!author}
                            onClick={() => author && void openPublicProfile(author)}
                          >
                            <strong>{author?.display_name || t('member')}</strong>
                          </button>

                          <small>@{author?.username || t('member')}</small>
                        </div>
                      </div>

                      <div className="reel-caption">
                        {post.caption && <p>{post.caption}</p>}
                      </div>

                      <div className="reel-actions">
                        <button
                          type="button"
                          className={liked.includes(post.id) ? 'liked' : ''}
                          onClick={() => void toggleLike(post.id)}
                        >
                          <span>♥</span>
                          <small>{likeCounts[post.id] || 0}</small>
                        </button>

                        <button
                          type="button"
                          onClick={() => void openComments(post.id)}
                        >
                          <span>💬</span>
                          <small>{t('comments')}</small>
                        </button>

                        <button
                          type="button"
                          onClick={() => void openShareDialog(post)}
                        >
                          <span>↗</span>
                          <small>{t('sharePost')}</small>
                        </button>
                      </div>

                      {commentsOpen === post.id && (
                        <div className="reel-comments">
                          <div className="reel-comments-heading">
                            <strong>{t('comments')}</strong>

                            <button
                              type="button"
                              onClick={() => setCommentsOpen(null)}
                            >
                              ×
                            </button>
                          </div>

                          {(comments[post.id] ?? []).map((comment) => (
                            <div className="comment" key={comment.id}>
                              <strong>
                                {profiles[comment.user_id]?.username ||
                                  t('member')}
                                :
                              </strong>{' '}
                              {comment.content}
                            </div>
                          ))}

                          <form
                            onSubmit={(event) =>
                              void addComment(event, post.id)
                            }
                          >
                            <input
                              value={commentText}
                              onChange={(event) =>
                                setCommentText(event.target.value)
                              }
                              placeholder={t('commentPlaceholder')}
                            />

                            <button className="small-button" type="submit">
                              {t('send')}
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
                })}
            </div>
          </section>
        )}

        {page === 'explore' && (
          <section className="panel">
            <h1>{t('discover')}</h1>

            <form className="search-form" onSubmit={searchPeople}>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('searchPlaceholder')}
              />

              <button className="primary-button">{t('search')}</button>
            </form>

            {searchResults.map(personCard)}

            {searchResults.length === 0 && (
              <p className="muted">{t('searchHint')}</p>
            )}
          </section>
        )}

        {page === 'profile' && (
          <section className="panel">
            <h1>{t('myProfile')}</h1>

            <div className="profile-cover">
              {coverUrl ? (
                <img src={coverUrl} alt={t('coverAlt')} />
              ) : (
                <div className="cover-placeholder">
                  <span>VIBELY ✦</span>
                  <small>{t('addCover')}</small>
                </div>
              )}
            </div>

            <div className="cover-upload-row">
              <label className="file-button">
                {t('changeCover')}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={busy}
                  onChange={(event) => {
                    void uploadCover(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
            </div>

            <div className="profile-top">
              {avatar(profile?.avatar_path ?? null, 'large')}

              <label className="file-button">
                {t('changeAvatar')}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={busy}
                  onChange={(event) => {
                    void uploadAvatar(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
            </div>

            <div className="profile-privacy">
              {isPrivate ? t('privateLabel') : t('publicLabel')}
            </div>
            {profile && renderConnectionLists(profile.id, true, connectionListsPublic)}

            <form className="profile-form" onSubmit={saveProfile}>
              <label>{t('displayName')}</label>

              <input
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                placeholder={t('displayNamePlaceholder')}
              />

              <label>{t('username')}</label>

              <input
                value={editUsername}
                onChange={(event) => setEditUsername(event.target.value)}
                placeholder="username"
              />

              <label>{t('bio')}</label>

              <textarea
                value={editBio}
                onChange={(event) => setEditBio(event.target.value)}
                maxLength={300}
                placeholder={t('bioPlaceholder')}
              />

              <div className="profile-links-editor">
                <h2>{t('personalLinks')}</h2>
                <p className="muted">{t('optionalLinks')}</p>

                <label>TikTok</label>

                <input
                  type="url"
                  value={editTikTok}
                  onChange={(event) => setEditTikTok(event.target.value)}
                  placeholder="https://www.tiktok.com/@username"
                />

                <label>YouTube</label>

                <input
                  type="url"
                  value={editYouTube}
                  onChange={(event) => setEditYouTube(event.target.value)}
                  placeholder="https://www.youtube.com/@username"
                />

                <label>{t('website')}</label>

                <input
                  type="url"
                  value={editWebsite}
                  onChange={(event) => setEditWebsite(event.target.value)}
                  placeholder={t('websitePlaceholder')}
                />
              </div>

              <button className="primary-button" disabled={busy}>
                {busy ? t('saving') : t('saveChanges')}
              </button>
            </form>

            {profileLinks.length > 0 && (
              <div className="profile-links">
                <h2>{t('myLinks')}</h2>

                {profileLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.url ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.label} ↗
                  </a>
                ))}
              </div>
            )}

            <div className="requests-section">
              <h2 className="section-title">{t('incomingRequests')}</h2>

              {incomingRequests.length === 0 && (
                <p className="muted">{t('noRequests')}</p>
              )}

              {incomingRequests.map((person) => (
                <div className="request-card" key={person.id}>
                  {avatar(person.avatar_path)}

                  <div className="person-details">
                    <strong>{person.display_name || t('member')}</strong>
                    <span>@{person.username}</span>
                  </div>

                  <div className="request-actions">
                    <button
                      className="small-button accept-button"
                      disabled={busy}
                      onClick={() => void handleFollowRequest(person.id, true)}
                    >
                      {t('accept')}
                    </button>

                    <button
                      className="small-button reject-button"
                      disabled={busy}
                      onClick={() => void handleFollowRequest(person.id, false)}
                    >
                      {t('reject')}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <h2 className="section-title">{t('myPosts')}</h2>

            {posts.filter((post) => post.user_id === user.id && post.media_type !== 'video').length === 0 && (
              <div className="empty">{t('noPosts')}</div>
            )}

            {posts
              .filter((post) => post.user_id === user.id && post.media_type !== 'video')
              .map((post) => (
                <div className="my-post" key={post.id}>
                  {renderPostMedia(post)}
                  <p>{post.caption}</p>

                  <button
                    type="button"
                    className="delete-post-button"
                    disabled={busy}
                    onClick={() => void deletePost(post)}
                  >
                    {t('deletePost')}
                  </button>
                </div>
              ))}

            <h2 className="section-title">{t('reels')}</h2>

            {posts.filter((post) => post.user_id === user.id && post.media_type === 'video').length === 0 && (
              <div className="empty">{t('noReels')}</div>
            )}

            {posts
              .filter((post) => post.user_id === user.id && post.media_type === 'video')
              .map((post) => (
                <div className="my-post" key={post.id}>
                  {renderPostMedia(post, true)}
                  <p>{post.caption}</p>

                  <button
                    type="button"
                    className="delete-post-button"
                    disabled={busy}
                    onClick={() => void deletePost(post)}
                  >
                    {t('deletePost')}
                  </button>
                </div>
              ))}
          </section>
        )}

        {page === 'public-profile' && viewedProfile && (
          <section className="panel">
            <button
              type="button"
              className="small-button secondary"
              onClick={() => {
                setPage(profileReturnPage);
                setViewedProfile(null);
                setViewedProfilePosts([]);
              }}
            >
              ← {t('back')}
            </button>

            <div className="profile-top">
              {avatar(viewedProfile.avatar_path, 'large')}
              <div className="person-details">
                <h1>{viewedProfile.display_name || t('member')}</h1>
                <span>@{viewedProfile.username}</span>
                {viewedProfile.bio && <p>{viewedProfile.bio}</p>}
              </div>
            </div>
            {renderConnectionLists(viewedProfile.id, viewedProfile.id === user?.id, viewedProfile.connection_lists_public !== false)}

            {user && viewedProfile.id !== user.id && (
              <div className="person-actions">
                <button
                  type="button"
                  className="small-button"
                  onClick={() => void toggleFollow(viewedProfile)}
                >
                  {following.includes(viewedProfile.id)
                    ? t('unfollow')
                    : pendingFollowing.includes(viewedProfile.id)
                    ? t('followPending')
                    : viewedProfile.is_private
                    ? t('requestFollow')
                    : t('follow')}
                </button>
                <button
                  type="button"
                  className="small-button secondary"
                  onClick={() => void openChat(viewedProfile)}
                >
                  {t('message')}
                </button>
              </div>
            )}

            {viewedProfile.is_private && !following.includes(viewedProfile.id) && viewedProfile.id !== user.id ? (
              <p className="muted">{t('privateAccount')}</p>
            ) : viewedProfileLoading ? (
              <p className="muted">{t('loading')}</p>
            ) : (
              <>
                <h2 className="section-title">{t('myPosts')}</h2>
                {viewedProfilePosts.filter((post) => post.media_type !== 'video').length === 0 && (
                  <div className="empty">{t('noPosts')}</div>
                )}
                {viewedProfilePosts
                  .filter((post) => post.media_type !== 'video')
                  .map((post) => (
                    <article className="my-post" key={post.id}>
                      {renderPostMedia(post)}
                      {post.caption && <p>{post.caption}</p>}
                    </article>
                  ))}

                <h2 className="section-title">{t('reels')}</h2>
                {viewedProfilePosts.filter((post) => post.media_type === 'video').length === 0 && (
                  <div className="empty">{t('noReels')}</div>
                )}
                {viewedProfilePosts
                  .filter((post) => post.media_type === 'video')
                  .map((post) => (
                    <article className="my-post" key={post.id}>
                      {renderPostMedia(post, true)}
                      {post.caption && <p>{post.caption}</p>}
                    </article>
                  ))}
              </>
            )}
          </section>
        )}

        {page === 'notifications' && (
          <section className="panel">
            <h1>{t('notificationsTitle')}</h1>

            {notifications.length === 0 && (
              <p className="muted">{t('noNotifications')}</p>
            )}

            {notifications.map((notice) => (
              <div className="notification" key={notice.id}>
                <span>
                  {notice.type === 'like'
                    ? '❤️'
                    : notice.type === 'comment'
                    ? '💬'
                    : notice.type === 'follow'
                    ? '👤'
                    : '✉️'}
                </span>

                <div>
                  <strong>
                    {profiles[notice.actor_id]?.username || t('member')}
                  </strong>

                  <p>
                    {notice.type === 'like'
                      ? t('likedNotification')
                      : notice.type === 'comment'
                      ? t('commentedNotification')
                      : notice.type === 'follow'
                      ? t('followedNotification')
                      : t('messagedNotification')}
                  </p>

                  <small>
                    {new Date(notice.created_at).toLocaleString(dateLocale)}
                  </small>
                </div>
              </div>
            ))}
          </section>
        )}

        {page === 'messages' && (
          <section className="panel messenger-panel">
            <div className="messenger-title-row">
              <div>
                <h1>{t('privateMessages')}</h1>
                <p className="muted messenger-subtitle">{t('inboxTitle')}</p>
              </div>

              <button
                className="primary-button new-message-button"
                onClick={() => {
                  setChatUser(null);
                  setShowNewChat((old) => !old);
                  setSearchResults([]);
                  setSearch('');
                }}
              >
                ✎ {t('newMessage')}
              </button>
            </div>

            <div className={`messenger-layout ${chatUser ? 'chat-open' : ''}`}>
              <aside className="inbox-sidebar">
                <div className="inbox-sidebar-heading">
                  <h2>{t('inboxTitle')}</h2>

                  <button
                    className="icon-refresh-button"
                    title={t('refreshPosts')}
                    onClick={() => void loadConversations()}
                  >
                    ↻
                  </button>
                </div>

                <input
                  className="inbox-search"
                  value={conversationSearch}
                  onChange={(event) =>
                    setConversationSearch(event.target.value)
                  }
                  placeholder={t('inboxSearch')}
                />

                {showNewChat && (
                  <div className="new-chat-search">
                    <button
                      type="button"
                      className="self-chat-button"
                      disabled={!profile}
                      onClick={() => {
                        if (profile) void openChat(profile);
                      }}
                    >
                      {avatar(profile?.avatar_path ?? null, 'small')}

                      <span>
                        <strong>{t('selfChat')}</strong>
                        <small>@{profile?.username || t('myAccount')}</small>
                      </span>
                    </button>

                    <p className="muted">{t('startChatHint')}</p>

                    <form className="search-form" onSubmit={searchPeople}>
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={t('usernamePlaceholder')}
                      />

                      <button className="primary-button">{t('search')}</button>
                    </form>

                    {searchResults.map((person) => (
                      <button
                        className="new-chat-person"
                        key={person.id}
                        onClick={() => void openChat(person)}
                      >
                        {avatar(person.avatar_path, 'small')}

                        <span>
                          <strong>{person.display_name || t('member')}</strong>
                          <small>@{person.username}</small>
                        </span>

                        <span className="new-chat-arrow">›</span>
                      </button>
                    ))}

                    {search.trim() && searchResults.length === 0 && (
                      <p className="muted search-empty-hint">
                        {t('noSearchResults')}
                      </p>
                    )}
                  </div>
                )}

                <div className="conversation-list">
                  {conversationLoading && (
                    <p className="muted inbox-state">
                      {t('conversationLoading')}
                    </p>
                  )}

                  {!conversationLoading &&
                    conversations.length === 0 &&
                    !showNewChat && (
                      <p className="muted inbox-state">
                        {t('noConversations')}
                      </p>
                    )}

                  {conversations
                    .filter((conversation) => {
                      const term = conversationSearch.trim().toLowerCase();

                      if (!term) return true;

                      return `${conversation.person.display_name} ${conversation.person.username}`
                        .toLowerCase()
                        .includes(term);
                    })
                    .map((conversation) => {
                      const isSelected =
                        chatUser?.id === conversation.person.id;

                      const ownMessage =
                        conversation.lastMessage.sender_id === user.id;

                      const isSharedPost =
                        conversation.lastMessage.content.startsWith(
                          SHARE_POST_PREFIX
                        );

                      return (
                        <button
                          className={`conversation-item ${
                            isSelected ? 'selected' : ''
                          }`}
                          key={conversation.person.id}
                          onClick={() => void openChat(conversation.person)}
                        >
                          <span className="conversation-avatar-wrap">
                            {avatar(conversation.person.avatar_path, 'normal')}
                          </span>

                          <span className="conversation-copy">
                            <strong>
                              {conversation.person.display_name || t('member')}
                            </strong>

                            <small className="conversation-preview">
                              {ownMessage
                                ? language === 'ar'
                                  ? 'أنت: '
                                  : language === 'fr'
                                  ? 'Vous : '
                                  : 'You: '
                                : ''}

                              {isSharedPost
                                ? t('sharedPostMessage')
                                : conversation.lastMessage.content}
                            </small>
                          </span>

                          <span className="conversation-meta">
                            <small>
                              {new Date(
                                conversation.lastMessage.created_at
                              ).toLocaleTimeString(dateLocale, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </small>

                            {conversation.unreadCount > 0 && (
                              <i className="unread-badge">
                                {conversation.unreadCount > 9
                                  ? '9+'
                                  : conversation.unreadCount}
                              </i>
                            )}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </aside>

              <div className="chat-content">
                {chatUser ? (
                  <>
                    <header className="chat-topbar">
                      <button
                        className="chat-back-button"
                        onClick={() => setChatUser(null)}
                        aria-label={t('back')}
                      >
                        ‹
                      </button>

                      {avatar(chatUser.avatar_path, 'normal')}

                      <div className="chat-person-heading">
                        <strong>{chatUser.display_name || t('member')}</strong>

                        <small>@{chatUser.username}</small>
                      </div>

                      <span className="chat-topbar-spacer" />

                      <button
                        className="chat-refresh-button"
                        title={t('refreshPosts')}
                        onClick={() => void openChat(chatUser)}
                      >
                        ↻
                      </button>
                      <button
                        className="chat-delete-conversation-button"
                        title={t('deleteConversation')}
                        onClick={() => void deleteConversation()}
                      >
                        🗑
                      </button>
                    </header>

                    <div className="chat-box instagram-chat-box">
                      {chatLoading && (
                        <p className="muted chat-empty-state">
                          {t('chatLoading')}
                        </p>
                      )}

                      {!chatLoading && chatMessages.length === 0 && (
                        <div className="chat-welcome">
                          {avatar(chatUser.avatar_path, 'large')}

                          <strong>
                            {chatUser.display_name || t('member')}
                          </strong>

                          <span>@{chatUser.username}</span>
                          <p>{t('startConversation')}</p>
                        </div>
                      )}

                      {!chatLoading &&
                        chatMessages.map((chatMessage, index) => {
                          const previous = chatMessages[index - 1];

                          const showDate =
                            !previous ||
                            new Date(previous.created_at).toDateString() !==
                              new Date(chatMessage.created_at).toDateString();

                          const sharedPostId = chatMessage.content.startsWith(
                            SHARE_POST_PREFIX
                          )
                            ? chatMessage.content.slice(
                                SHARE_POST_PREFIX.length
                              )
                            : '';

                          return (
                            <div
                              key={chatMessage.id}
                              className="message-row-wrap"
                            >
                              {showDate && (
                                <div className="chat-date-divider">
                                  <span>
                                    {new Date(
                                      chatMessage.created_at
                                    ).toLocaleDateString(dateLocale, {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })}
                                  </span>
                                </div>
                              )}

                              <div
                                className={`message-row ${
                                  chatMessage.sender_id === user.id
                                    ? 'outgoing'
                                    : 'incoming'
                                }`}
                              >
                                {chatMessage.sender_id !== user.id &&
                                  avatar(chatUser.avatar_path, 'chat-small')}

                                <div
                                  className={`chat-message ${
                                    chatMessage.sender_id === user.id ? 'mine' : ''
                                  } ${chatMessage.is_pinned ? 'pinned' : ''}`}
                                >
                                  {chatMessage.content.startsWith(CHAT_IMAGE_PREFIX) ? (
                                    <img className="chat-attachment-image" src={mediaUrls[chatMessage.content.slice(CHAT_IMAGE_PREFIX.length)] || ''} alt={t('attachImage')} />
                                  ) : chatMessage.content.startsWith(CHAT_AUDIO_PREFIX) ? (
                                    <audio className="chat-attachment-audio" controls src={mediaUrls[chatMessage.content.slice(CHAT_AUDIO_PREFIX.length)] || ''} />
                                  ) : sharedPostId ? (
                                    <div className="shared-message-card">
                                      <span>✦</span>
                                      <strong>{t('sharedPostMessage')}</strong>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          void openSharedPost(sharedPostId)
                                        }
                                      >
                                        {t('viewSharedPost')}
                                      </button>
                                    </div>
                                  ) : (
                                    <span>{chatMessage.content}</span>
                                  )}

                                  <small>
                                    {new Date(
                                      chatMessage.created_at
                                    ).toLocaleTimeString(dateLocale, {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </small>
                                  {chatMessage.is_pinned && <small className="pinned-message-label">📌</small>}
                                  <div className="chat-message-actions">
                                    <button
                                      type="button"
                                      className="message-menu-trigger"
                                      title={t('deleteMessage')}
                                      aria-label={t('deleteMessage')}
                                      aria-expanded={openMessageMenu === chatMessage.id}
                                      onClick={() => setOpenMessageMenu((current) => current === chatMessage.id ? null : chatMessage.id)}
                                    >⋮</button>
                                    {openMessageMenu === chatMessage.id && (
                                      <div className="message-options-menu">
                                        <button type="button" onClick={() => void togglePinChatMessage(chatMessage)}>{chatMessage.is_pinned ? '📍 ' + t('unpinMessage') : '📌 ' + t('pinMessage')}</button>
                                        {!chatMessage.content.startsWith(CHAT_IMAGE_PREFIX) && !chatMessage.content.startsWith(CHAT_AUDIO_PREFIX) && (
                                          <button type="button" onClick={() => { void copyChatMessage(chatMessage); setOpenMessageMenu(null); }}>⧉ {t('copyMessage')}</button>
                                        )}
                                        <button type="button" onClick={() => void deleteChatMessageForMe(chatMessage)}>🗑 {t('deleteForMe')}</button>
                                        {chatMessage.sender_id === user.id && (
                                          <button type="button" className="danger-option" onClick={() => void removeChatMessageForEveryone(chatMessage)}>✕ {t('removeForEveryone')}</button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <form className="chat-compose-form" onSubmit={sendMessage}>
                      <input ref={chatImageInputRef} type="file" accept="image/*" hidden onChange={handleChatImage} />
                      <button type="button" className="chat-tool-button" title={t('attachImage')} disabled={chatUploading} onClick={() => chatImageInputRef.current?.click()}>＋</button>
                      <button type="button" className={`chat-tool-button ${isRecordingVoice ? 'recording' : ''}`} title={isRecordingVoice ? t('stopRecording') : t('recordVoice')} disabled={chatUploading} onClick={() => void toggleVoiceRecording()}>{isRecordingVoice ? '■' : '🎙'}</button>
                      <input
                        value={chatText}
                        onChange={(event) => setChatText(event.target.value)}
                        placeholder={t('messagePlaceholder')}
                        aria-label={t('messagePlaceholder')}
                      />

                      <button
                        className="send-message-button"
                        type="submit"
                        disabled={!chatText.trim()}
                      >
                        ➤
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="chat-placeholder">
                    <div className="chat-placeholder-icon">✉</div>

                    <h2>{t('selectConversation')}</h2>
                    <p>{t('startChatHint')}</p>

                    <button
                      className="primary-button"
                      onClick={() => setShowNewChat(true)}
                    >
                      {t('newMessage')}
                    </button>

                    <button
                      className="self-chat-placeholder"
                      disabled={!profile}
                      onClick={() => {
                        if (profile) void openChat(profile);
                      }}
                    >
                      {t('selfChat')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {page === 'messages' && (
          <section className="panel groups-panel">
            <div className="message-mode-tabs">
              <button
                className={messageMode === 'direct' ? 'active' : ''}
                onClick={() => setMessageMode('direct')}
              >
                {t('directChats')}
              </button>

              <button
                className={messageMode === 'groups' ? 'active' : ''}
                onClick={() => {
                  setMessageMode('groups');
                  void loadGroups();
                  void loadGroupCandidates();
                }}
              >
                {t('groupChats')}
              </button>

              <button
                className={messageMode === 'rooms' ? 'active' : ''}
                onClick={() => setMessageMode('rooms')}
              >
                🎙️ غرف الدردشة
              </button>
            </div>

            {messageMode === 'rooms' && user && <RoomSystem db={db} user={user} />}

            {messageMode === 'groups' && (
              <div className="groups-area">
                <div className="groups-heading">
                  <h2>{t('yourGroups')}</h2>

                  <button
                    className="primary-button"
                    onClick={() => {
                      setShowCreateGroup((value) => !value);
                      void loadGroupCandidates();
                    }}
                  >
                    {t('createGroup')}
                  </button>
                </div>

                {showCreateGroup && (
                  <form className="create-group-form" onSubmit={createGroup}>
                    <label>{t('groupName')}</label>

                    <input
                      value={groupName}
                      onChange={(event) => setGroupName(event.target.value)}
                      required
                      maxLength={50}
                    />

                    <p className="muted">{t('selectGroupMembers')}</p>

                    {groupCandidates.length === 0 ? (
                      <p className="muted">
                        {language === 'ar'
                          ? 'لا يوجد أعضاء آخرون متاحون للاختيار.'
                          : language === 'fr'
                          ? 'Aucun autre membre disponible.'
                          : 'No other members are available to select.'}
                      </p>
                    ) : (
                      <div className="group-candidates-list">
                        {groupCandidates.map((person) => (
                          <label className="group-candidate" key={person.id}>
                            <input
                              type="checkbox"
                              checked={selectedGroupMembers.includes(person.id)}
                              onChange={(event) => {
                                setSelectedGroupMembers((old) =>
                                  event.target.checked
                                    ? [...old, person.id]
                                    : old.filter((id) => id !== person.id)
                                );
                              }}
                            />

                            {avatar(person.avatar_path, 'small')}

                            <span className="group-candidate-info">
                              <strong>
                                {person.display_name || t('member')}
                              </strong>
                              <small>@{person.username}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    <p className="group-selected-count">
                      {language === 'ar'
                        ? `الأعضاء المختارون: ${selectedGroupMembers.length}`
                        : language === 'fr'
                        ? `Membres sélectionnés : ${selectedGroupMembers.length}`
                        : `Selected members: ${selectedGroupMembers.length}`}
                    </p>

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={
                        busy ||
                        selectedGroupMembers.length === 0 ||
                        !groupName.trim()
                      }
                    >
                      {t('createGroup')}
                    </button>
                  </form>
                )}

                <div className="groups-layout">
                  <div className="groups-list">
                    {groupList.length === 0 && (
                      <p className="muted">{t('noGroups')}</p>
                    )}

                    {groupList.map((group) => (
                      <button
                        key={group.id}
                        className={`group-item ${
                          activeGroup?.id === group.id ? 'selected' : ''
                        }`}
                        onClick={() => void openGroup(group)}
                      >
                        👥 {group.name}
                      </button>
                    ))}
                  </div>

                  <div className="group-chat-box">
                    {activeGroup ? (
                      <>
                        <h3>{activeGroup.name}</h3>

                        <div className="group-messages">
                          {groupMessages.map((item) => (
                            <div
                              key={item.id}
                              className={`group-message ${
                                item.sender_id === user.id ? 'mine' : ''
                              }`}
                            >
                              <strong>
                                {profiles[item.sender_id]?.username ||
                                  t('member')}
                              </strong>

                              <p>{item.content}</p>

                              <small>
                                {new Date(item.created_at).toLocaleTimeString(
                                  dateLocale,
                                  {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )}
                              </small>
                            </div>
                          ))}
                        </div>

                        <form
                          className="chat-compose-form"
                          onSubmit={sendGroupMessage}
                        >
                          <input
                            value={groupText}
                            onChange={(event) =>
                              setGroupText(event.target.value)
                            }
                            placeholder={t('messagePlaceholder')}
                          />

                          <button
                            className="send-message-button"
                            disabled={!groupText.trim()}
                          >
                            ➤
                          </button>
                        </form>
                      </>
                    ) : (
                      <p className="muted">{t('chooseGroup')}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {page === 'settings' && (
          <section className="panel">
            <h1>{t('settingsTitle')}</h1>
            <p className="muted">{t('settingsIntro')}</p>

            <div className="settings-section">
              <h2>{t('appearanceSection')}</h2>
              <p className="muted">{t('appearanceDescription')}</p>

              <div className="appearance-row">
                <span>{t('themeMode')}</span>

                <button
                  type="button"
                  className={themeMode === 'dark' ? 'selected-choice' : ''}
                  onClick={() => setThemeMode('dark')}
                >
                  {t('darkMode')}
                </button>

                <button
                  type="button"
                  className={themeMode === 'light' ? 'selected-choice' : ''}
                  onClick={() => setThemeMode('light')}
                >
                  {t('lightMode')}
                </button>
              </div>

              <div className="appearance-row">
                <span>{t('accentColor')}</span>
                {(['pink', 'sky', 'navy', 'green', 'beige', 'brown'] as AccentTheme[]).map((color) => (
                  <button key={color} type="button" className={`color-choice ${color}-choice ${accentTheme === color ? 'selected-choice' : ''}`} onClick={() => setAccentTheme(color)}>
                    {t(color as TranslationKey)}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-section">
              <h2>{t('languageSection')}</h2>
              <p className="muted">{t('languageDescription')}</p>

              <label
                className="settings-language-label"
                htmlFor="vibely-language-select"
              >
                {t('languageSection')}
              </label>

              <select
                id="vibely-language-select"
                className="language-select"
                value={language}
                onChange={(event) => {
                  const next = event.target.value as Language;

                  setLanguage(next);
                  showMessage(tr(next, 'languageSaved'));
                }}
              >
                <option value="ar">{t('languageArabic')}</option>
                <option value="fr">{t('languageFrench')}</option>
                <option value="en">{t('languageEnglish')}</option>
              </select>
            </div>

            <div className="settings-section">
              <h2>{t('privacySection')}</h2>
              <p className="muted">{t('privacyDescription')}</p>

              <label className="privacy-option">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  disabled={busy}
                  onChange={(event) => void savePrivacy(event.target.checked)}
                />

                <span>{t('makePrivate')}</span>
              </label>

              <p className="privacy-hint">
                {isPrivate ? t('privateHint') : t('publicHint')}
              </p>
            </div>

            <div className="settings-section">
              <h2>{t('connectionListsSection')}</h2>
              <p className="muted">{t('connectionListsDescription')}</p>
              <div className="appearance-row connection-list-privacy-options">
                <button type="button" className={connectionListsPublic ? 'selected-choice' : ''} disabled={busy} onClick={() => void saveConnectionListsPrivacy(true)}>
                  {t('connectionListsPublic')}
                </button>
                <button type="button" className={!connectionListsPublic ? 'selected-choice' : ''} disabled={busy} onClick={() => void saveConnectionListsPrivacy(false)}>
                  {t('connectionListsPrivate')}
                </button>
              </div>
            </div>

            <div className="settings-section">
              <h2>{t('passwordSection')}</h2>
              <p className="muted">{t('passwordDescription')}</p>

              <form className="profile-form" onSubmit={changePassword}>
                <label>{t('newPassword')}</label>

                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder={t('newPasswordPlaceholder')}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />

                <label>{t('confirmPassword')}</label>

                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder={t('confirmPasswordPlaceholder')}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />

                <button
                  type="submit"
                  className="primary-button"
                  disabled={busy}
                >
                  {busy ? t('changingPassword') : t('saveNewPassword')}
                </button>
              </form>
            </div>

          </section>
        )}
      </main>

      {/* نافذة إرسال المنشور أو الريلز لشخص آخر */}
      {sharingPost && (
        <div
          className="share-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setSharingPost(null)}
        >
          <div
            className="share-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="share-dialog-header">
              <h2>{t('shareDialogTitle')}</h2>

              <button type="button" onClick={() => setSharingPost(null)}>
                ×
              </button>
            </div>

            <input
              className="share-search-input"
              value={shareSearch}
              onChange={(event) => void searchSharePeople(event.target.value)}
              placeholder={t('shareSearchPlaceholder')}
            />

            <div className="share-recipients">
              {shareResults.length === 0 ? (
                <p className="muted">{t('noSearchResults')}</p>
              ) : (
                shareResults.map((person) => (
                  <button
                    type="button"
                    className="share-recipient"
                    key={person.id}
                    disabled={shareBusy}
                    onClick={() => void sharePostTo(person)}
                  >
                    {avatar(person.avatar_path, 'small')}

                    <span>
                      <strong>{person.display_name || t('member')}</strong>
                      <small>@{person.username}</small>
                    </span>

                    <span className="share-recipient-action">
                      {shareBusy ? '...' : '➤'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* نافذة عرض المنشور الذي تمت مشاركته في الرسائل */}
      {sharedPostPreview && (
        <div
          className="shared-post-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setSharedPostPreview(null)}
        >
          <div
            className="shared-post-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="shared-post-header">
              <h2>{t('sharedPostMessage')}</h2>

              <button type="button" onClick={() => setSharedPostPreview(null)}>
                ×
              </button>
            </div>

            <div className="post-author">
              {avatar(profiles[sharedPostPreview.user_id]?.avatar_path ?? null)}

              <div>
                <strong>
                  {profiles[sharedPostPreview.user_id]?.display_name ||
                    t('member')}
                </strong>

                <small>
                  @
                  {profiles[sharedPostPreview.user_id]?.username || t('member')}
                </small>
              </div>
            </div>

            {renderPostMedia(sharedPostPreview)}

            {sharedPostPreview.caption && (
              <p className="caption">{sharedPostPreview.caption}</p>
            )}
          </div>
        </div>
      )}

      <footer className="footer">{t('footer')}</footer>

      <style>{`
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #100d1b;
          color: #f8f1ff;
          font-family: Arial, sans-serif;
        }

        button, input, textarea, select { font: inherit; }
        button { cursor: pointer; }
        button:disabled { opacity: .55; cursor: not-allowed; }

        .app {
          min-height: 100vh;
          background: radial-gradient(circle at top left, #281a39, transparent 38%), rgba(16,13,27,.88);
          background-attachment: fixed;
        }

        .logo {
          font-size: 27px;
          font-weight: 900;
          letter-spacing: 1px;
          color: #c69aff;
        }

        .logo span { color: #f0c5ff; }

        .topbar {
          min-height: 72px;
          padding: 12px 6%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          background: rgba(24,19,35,.94);
          border-bottom: 1px solid #392c49;
          position: sticky;
          top: 0;
          z-index: 5;
          backdrop-filter: blur(12px);
        }

        .top-user {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #d9c9ed;
        }

        .logout {
          background: #30213f;
          border: 1px solid #60447f;
          color: #e6d3ff;
          border-radius: 10px;
          padding: 9px 14px;
        }

        .navigation {
          display: flex;
          justify-content: center;
          gap: 8px;
          flex-wrap: wrap;
          padding: 12px;
          background: rgba(23,18,33,.94);
          border-bottom: 1px solid #30243e;
          backdrop-filter: blur(12px);
        }

        .navigation button {
          border: 0;
          color: #c9bcd8;
          background: transparent;
          padding: 11px 15px;
          border-radius: 10px;
        }

        .navigation button.active,
        .navigation button:hover {
          background: #39264f;
          color: white;
        }

        .main {
          width: min(100% - 28px, 720px);
          margin: 25px auto;
        }

        .welcome,
        .composer,
        .post-card,
        .panel {
          background: rgba(28,23,40,.94);
          border: 1px solid #392e49;
          border-radius: 17px;
          padding: 20px;
          margin-bottom: 18px;
          backdrop-filter: blur(8px);
        }

        .welcome {
          background: linear-gradient(120deg, rgba(58,36,82,.95), rgba(33,23,46,.95));
        }

        .welcome h1 {
          margin-top: 0;
          color: #e7ceff;
        }

        .welcome p,
        .muted {
          color: #b5a7c4;
          line-height: 1.8;
        }

        .composer h2,
        .section-title {
          font-size: 19px;
          color: #e4caff;
        }

        textarea,
        input,
        select {
          color: white;
          background: #110e1b;
          border: 1px solid #49395b;
          border-radius: 10px;
          padding: 12px;
          outline: none;
          min-width: 0;
        }

        textarea:focus,
        input:focus,
        select:focus {
          border-color: #a875eb;
        }

        .composer textarea {
          display: block;
          width: 100%;
          min-height: 85px;
          resize: vertical;
          margin: 12px 0;
        }

        .composer-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .file-button {
          display: inline-block;
          padding: 10px 14px;
          color: #e6d4ff;
          border: 1px solid #68498a;
          background: #30213f;
          border-radius: 10px;
          cursor: pointer;
        }

        .file-button input { display: none; }

        .file-hint {
          color: #a99bb8;
          font-size: 12px;
          flex: 1;
          overflow-wrap: anywhere;
        }

        .primary-button {
          border: 0;
          padding: 11px 18px;
          border-radius: 10px;
          color: white;
          font-weight: bold;
          background: linear-gradient(100deg,#a66aff,#7041bd);
        }

        .post-card {
          padding: 0;
          overflow: hidden;
        }

        .post-author {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 14px 17px;
        }

        .post-author small {
          display: block;
          color: #a99bb8;
          margin-top: 5px;
          font-size: 11px;
        }

        .avatar {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          overflow: hidden;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          background: #39264e;
          font-size: 21px;
        }

        .avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .avatar.tiny {
          width: 32px;
          height: 32px;
          font-size: 15px;
        }

        .avatar.small {
          width: 36px;
          height: 36px;
          font-size: 17px;
        }

        .avatar.large {
          width: 100px;
          height: 100px;
          font-size: 40px;
        }

        .follow-mini {
          margin-inline-start: auto;
          border: 1px solid #6f4a99;
          color: #e3ceff;
          background: #30203f;
          padding: 7px 10px;
          border-radius: 9px;
          font-size: 12px;
        }

        .post-media {
          display: block;
          width: 100%;
          max-height: 650px;
          object-fit: contain;
          background: #08070c;
        }

        .media-loading {
          min-height: 180px;
          display: grid;
          place-items: center;
          padding: 20px;
          color: #b9a8cf;
          background: #110e1b;
        }

        .caption {
          padding: 0 17px;
          line-height: 1.8;
          white-space: pre-wrap;
        }

        .post-actions {
          display: flex;
          gap: 20px;
          padding: 12px 17px;
          border-top: 1px solid #382c47;
          flex-wrap: wrap;
          align-items: center;
        }

        .post-actions button {
          background: none;
          border: 0;
          color: #c5b5d6;
        }

        .post-actions button.liked { color: #ff77a9; }

        .delete-post-button {
          padding: 8px 12px;
          color: #ffd7df;
          border: 1px solid #814352;
          border-radius: 9px;
          background: #48232d;
        }

        .my-post .delete-post-button { margin: 4px 0 12px; }

        .comments {
          padding: 12px 17px;
          border-top: 1px solid #382c47;
        }

        .comment {
          padding: 7px 0;
          color: #e3d7ef;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .comments form,
        .search-form {
          display: flex;
          gap: 8px;
          margin-top: 12px;
        }

        .comments input,
        .search-form input { flex: 1; }

        .small-button {
          padding: 8px 11px;
          color: #eadbff;
          border: 1px solid #624481;
          border-radius: 9px;
          background: #342346;
        }

        .small-button.secondary { background: transparent; }

        .refresh-button {
          padding: 10px 18px;
          background: #30213f;
          color: white;
          border: 1px solid #60447f;
          border-radius: 10px;
        }

        .panel h1 {
          color: #e5caff;
          font-size: 23px;
        }

        .person-card {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px 0;
          border-bottom: 1px solid #3b3047;
        }

        .person-details {
          flex: 1;
          min-width: 0;
        }

        .person-details span {
          display: block;
          color: #a99bb8;
          font-size: 12px;
          margin-top: 5px;
        }

        .private-label {
          display: block;
          color: #cda9ff;
          margin-top: 5px;
        }

        .person-actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .profile-cover {
          width: 100%;
          height: 220px;
          overflow: hidden;
          border: 1px solid #60447f;
          border-radius: 16px;
          background: linear-gradient(120deg,#39264f,#21182d);
          margin: 18px 0 10px;
        }

        .profile-cover img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .cover-placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 9px;
          color: #e5caff;
          background: radial-gradient(circle at top left,#68429a,transparent 60%), linear-gradient(120deg,#39264f,#21182d);
        }

        .cover-placeholder span {
          font-weight: 900;
          font-size: 28px;
        }

        .cover-placeholder small { color: #d3c0e8; }

        .cover-upload-row { margin-bottom: 20px; }

        .connection-lists-area { margin: 12px 0 20px; }
        .connection-list-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
        .connection-list-panel { margin-top: 10px; padding: 12px; border: 1px solid rgba(150,130,170,.25); border-radius: 12px; background: rgba(130,110,150,.07); }
        .connection-list-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
        .connection-list-person { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 4px; border: 0; border-bottom: 1px solid rgba(150,130,170,.18); background: transparent; color: inherit; text-align: start; cursor: pointer; }
        .connection-list-person span { display: grid; gap: 2px; }
        .connection-list-person small { opacity: .7; }
        .connection-list-privacy-options { flex-wrap: wrap; }

        .profile-top {
          display: flex;
          align-items: center;
          gap: 18px;
          margin: 20px 0;
        }

        .profile-form {
          display: grid;
          gap: 10px;
        }

        .profile-form label {
          color: #d9c8ed;
          font-size: 14px;
        }

        .profile-form textarea { min-height: 75px; }

        .profile-privacy {
          display: inline-block;
          margin: 0 0 18px;
          padding: 8px 12px;
          border: 1px solid #60447f;
          border-radius: 10px;
          color: #e3ceff;
          background: #30213f;
        }

        .profile-links-editor {
          display: grid;
          gap: 10px;
          margin-top: 16px;
          padding: 16px;
          border: 1px solid #49395b;
          border-radius: 13px;
          background: rgba(17,14,27,.6);
        }

        .profile-links-editor h2 {
          margin: 0;
          color: #e5caff;
          font-size: 19px;
        }

        .profile-links-editor p { margin: 0; }

        .profile-links {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          align-items: center;
          margin: 20px 0;
          padding: 15px;
          border: 1px solid #49395b;
          border-radius: 13px;
          background: rgba(17,14,27,.55);
        }

        .profile-links h2 {
          width: 100%;
          margin: 0 0 5px;
          color: #e5caff;
          font-size: 18px;
        }

        .profile-links a {
          display: inline-block;
          padding: 9px 13px;
          color: #e6d4ff;
          text-decoration: none;
          border: 1px solid #68498a;
          border-radius: 9px;
          background: #30213f;
        }

        .profile-links a:hover { background: #49305f; }

        .requests-section {
          margin: 26px 0;
          padding: 15px;
          border: 1px solid #49395b;
          border-radius: 14px;
          background: rgba(17,14,27,.55);
        }

        .request-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 0;
          border-bottom: 1px solid #3b3047;
        }

        .request-actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .accept-button {
          background: #244631;
          border-color: #477456;
        }

        .reject-button {
          background: #48232d;
          border-color: #814352;
        }

        .my-post {
          display: inline-block;
          width: 47%;
          margin: 1%;
          vertical-align: top;
        }

        .my-post .post-media {
          width: 100%;
          border-radius: 10px;
        }

        .my-post p {
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .notification {
          display: flex;
          gap: 14px;
          align-items: flex-start;
          padding: 14px 0;
          border-bottom: 1px solid #3b3047;
        }

        .notification>span { font-size: 24px; }
        .notification p { margin: 5px 0; color: #c9bbd9; }
        .notification small { color: #93849f; }

        .messenger-panel { padding: 18px; }

        .messenger-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }

        .messenger-title-row h1 { margin: 0; }
        .messenger-subtitle { margin: 5px 0 0; font-size: 13px; }
        .new-message-button { white-space: nowrap; }

        .messenger-layout {
          display: grid;
          grid-template-columns: minmax(230px, 0.82fr) minmax(0, 1.45fr);
          min-height: 590px;
          border: 1px solid #40324f;
          border-radius: 16px;
          overflow: hidden;
          background: rgba(17,14,27,.72);
        }

        .inbox-sidebar {
          min-width: 0;
          border-inline-end: 1px solid #40324f;
          display: flex;
          flex-direction: column;
          background: rgba(25,20,36,.88);
        }

        .inbox-sidebar-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 17px 15px 10px;
        }

        .inbox-sidebar-heading h2 {
          margin: 0;
          color: #eadcff;
          font-size: 18px;
        }

        .icon-refresh-button,
        .chat-refresh-button {
          border: 0;
          border-radius: 50%;
          width: 34px;
          height: 34px;
          color: #e8d6ff;
          background: #39284b;
          font-size: 22px;
        }

        .inbox-search {
          margin: 8px 12px 12px;
          width: calc(100% - 24px);
          border-radius: 20px;
          background: #211a2e;
        }

        .chat-delete-conversation-button { border: 0; border-radius: 10px; padding: 8px 10px; cursor: pointer; background: rgba(220, 70, 90, .14); color: #e35b70; }
        .chat-message.pinned { outline: 2px solid rgba(245, 180, 55, .7); }
        .pinned-message-label { display: block; margin-top: 3px; }
        .chat-message-actions { display: flex; justify-content: flex-end; position: relative; margin-top: 2px; }
        .chat-message-actions button { border: 0; border-radius: 7px; padding: 4px 8px; cursor: pointer; background: rgba(120, 120, 140, .15); color: inherit; font-size: 13px; }
        .chat-message-actions .message-menu-trigger { width: 28px; height: 25px; padding: 0; font-size: 21px; line-height: 1; background: rgba(255,255,255,.12); }
        .message-options-menu { position: absolute; z-index: 50; right: 0; left: auto; inset-inline-start: 0; inset-inline-end: auto; bottom: 30px; width: min(230px, calc(100vw - 34px)); min-width: 0; display: grid; gap: 3px; padding: 7px; border: 1px solid rgba(160,140,180,.25); border-radius: 12px; background: #211a2e; box-shadow: 0 8px 24px rgba(0,0,0,.28); }
        .message-options-menu button { width: 100%; min-width: 0; text-align: start; padding: 9px 10px; background: transparent; border-radius: 7px; white-space: normal; overflow-wrap: anywhere; line-height: 1.45; }
        .message-options-menu button:hover { background: rgba(255,255,255,.1); }
        .message-options-menu .danger-option { color: #ff8295; }
        .conversation-list {
          overflow-y: auto;
          max-height: 520px;
        }

        .conversation-item {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 12px;
          border: 0;
          border-top: 1px solid rgba(75,59,93,.45);
          background: transparent;
          color: #f8f1ff;
          text-align: start;
          transition: background .15s ease;
        }

        .conversation-item:hover,
        .conversation-item.selected { background: #39284d; }

        .conversation-avatar-wrap {
          position: relative;
          flex-shrink: 0;
        }

        .conversation-copy {
          min-width: 0;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .conversation-copy strong {
          font-size: 13px;
          color: #f7efff;
        }

        .conversation-preview {
          color: #a99bb8;
          font-size: 11px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 100%;
        }

        .conversation-meta {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          color: #9889a8;
          font-size: 10px;
        }

        .unread-badge {
          min-width: 17px;
          height: 17px;
          padding: 0 4px;
          display: grid;
          place-items: center;
          border-radius: 20px;
          background: #a66aff;
          color: white;
          font-style: normal;
          font-size: 10px;
        }

        .inbox-state {
          padding: 16px;
          text-align: center;
          font-size: 13px;
        }

        .new-chat-search {
          padding: 0 12px 13px;
          border-bottom: 1px solid #40324f;
        }

        .new-chat-search p {
          font-size: 12px;
          margin: 8px 0;
        }

        .new-chat-search .search-form {
          display: flex;
          gap: 6px;
          margin: 8px 0;
        }

        .new-chat-search .search-form input {
          width: 100%;
          min-width: 0;
        }

        .new-chat-search .primary-button { padding: 9px 10px; }

        .new-chat-person,
        .self-chat-button {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 9px 4px;
          text-align: start;
          color: #f8f1ff;
          border: 0;
          border-bottom: 1px solid #382c47;
          background: transparent;
        }

        .new-chat-person span:nth-child(2),
        .self-chat-button span {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
          flex: 1;
        }

        .new-chat-person strong,
        .self-chat-button strong { font-size: 12px; }

        .new-chat-person small,
        .self-chat-button small {
          color: #a99bb8;
          font-size: 11px;
        }

        .new-chat-arrow {
          font-size: 23px;
          color: #c69aff;
        }

        .search-empty-hint { text-align: center; }

        .chat-content {
          min-width: 0;
          display: flex;
          flex-direction: column;
          min-height: 590px;
        }

        .chat-topbar {
          display: flex;
          align-items: center;
          gap: 11px;
          min-height: 70px;
          padding: 10px 15px;
          border-bottom: 1px solid #40324f;
          background: rgba(29,23,41,.95);
        }

        .chat-person-heading {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .chat-person-heading strong {
          color: #f5eaff;
          font-size: 14px;
        }

        .chat-person-heading small {
          color: #a99bb8;
          font-size: 11px;
        }

        .chat-topbar-spacer { flex: 1; }

        .chat-back-button {
          display: none;
          border: 0;
          background: transparent;
          color: #e8d6ff;
          font-size: 29px;
        }

        .chat-box {
          min-height: 220px;
          flex: 1;
          max-height: 470px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 16px;
          background: radial-gradient(circle at top,rgba(68,44,91,.18),transparent 55%), #110e1b;
          border: 0;
          border-radius: 0;
        }

        .chat-empty-state {
          text-align: center;
          margin: auto;
        }

        .chat-welcome {
          min-height: 300px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          text-align: center;
          color: #f3eaff;
        }

        .chat-welcome strong { margin-top: 8px; }
        .chat-welcome span { color: #a99bb8; font-size: 12px; }
        .chat-welcome p { color: #b5a7c4; font-size: 13px; }

        .message-row-wrap {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .chat-date-divider {
          display: flex;
          justify-content: center;
          margin: 12px 0;
        }

        .chat-date-divider span {
          padding: 5px 10px;
          border-radius: 20px;
          background: #211a2e;
          color: #9f91ae;
          font-size: 10px;
        }

        .message-row {
          display: flex;
          align-items: flex-end;
          gap: 7px;
          width: 100%;
        }

        .message-row.outgoing { justify-content: flex-end; }
        .message-row.incoming { justify-content: flex-start; }

        .avatar.chat-small {
          width: 25px;
          height: 25px;
          font-size: 12px;
        }

        .chat-message {
          display: flex;
          flex-direction: column;
          gap: 4px;
          max-width: min(78%, 390px);
          width: fit-content;
          min-width: 0;
          padding: 10px 13px 7px;
          border-radius: 18px;
          background: #30223f;
          line-height: 1.6;
          overflow-wrap: anywhere;
          color: #f4eaff;
          font-size: 13px;
        }

        .chat-message small {
          align-self: flex-end;
          color: rgba(245,234,255,.62);
          font-size: 9px;
        }

        .chat-message.mine {
          background: linear-gradient(130deg,#8f54d2,#68429a);
          border-end-end-radius: 5px;
        }

        .message-row.incoming .chat-message {
          border-end-start-radius: 5px;
        }

        .shared-message-card {
          display: grid;
          gap: 8px;
          min-width: 170px;
        }

        .shared-message-card > span {
          font-size: 24px;
        }

        .shared-message-card button {
          justify-self: start;
          border: 1px solid rgba(255,255,255,.35);
          background: rgba(255,255,255,.14);
          color: white;
          border-radius: 8px;
          padding: 7px 11px;
        }

        .chat-compose-form {
          display: flex;
          gap: 9px;
          align-items: center;
          padding: 13px;
          border-top: 1px solid #40324f;
          background: rgba(24,19,35,.96);
        }

        .chat-compose-form input {
          flex: 1;
          min-width: 0;
          border-radius: 24px;
          padding: 12px 16px;
          background: #211a2e;
        }

        .chat-tool-button, .delete-chat-message {
          border: 0;
          border-radius: 50%;
          min-width: 38px;
          height: 38px;
          background: rgba(166,106,255,.18);
          color: inherit;
          cursor: pointer;
        }
        .chat-tool-button.recording { background: #c62828; color: white; }
        .delete-chat-message { min-width: 24px; width: 24px; height: 24px; align-self: center; background: transparent; opacity: .65; }
        .chat-attachment-image { display: block; max-width: min(260px, 60vw); max-height: 320px; border-radius: 12px; object-fit: cover; }
        .chat-attachment-audio { display: block; max-width: min(260px, 60vw); }

        .send-message-button {
          flex-shrink: 0;
          width: 42px;
          height: 42px;
          border: 0;
          border-radius: 50%;
          background: linear-gradient(130deg,#a66aff,#7041bd);
          color: white;
          font-size: 18px;
        }

        .send-message-button:disabled { opacity: .4; }

        .chat-placeholder {
          flex: 1;
          min-height: 500px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px;
          text-align: center;
        }

        .chat-placeholder-icon {
          width: 76px;
          height: 76px;
          display: grid;
          place-items: center;
          border: 2px solid #b88af0;
          border-radius: 50%;
          color: #d8bdff;
          font-size: 36px;
        }

        .chat-placeholder h2 {
          margin-bottom: 5px;
          color: #f0e2ff;
          font-size: 18px;
        }

        .chat-placeholder p {
          color: #a99bb8;
          font-size: 13px;
        }

        .self-chat-placeholder {
          margin-top: 10px;
          background: transparent;
          border: 1px solid #75509b;
          color: #e4ceff;
          border-radius: 10px;
          padding: 9px 14px;
        }

        .empty {
          text-align: center;
          background: rgba(28,23,40,.94);
          border: 1px solid #392e49;
          border-radius: 15px;
          padding: 40px 15px;
          color: #b9a8cf;
        }

        .footer {
          padding: 30px 10px;
          text-align: center;
          color: #8d7e9e;
          font-size: 12px;
        }

        /* إعدادات المجموعات */

        .groups-panel { margin-top: 18px; }

        .message-mode-tabs {
          display: flex;
          gap: 8px;
          border-bottom: 1px solid #49395b;
          padding-bottom: 12px;
          margin-bottom: 16px;
        }

        .message-mode-tabs button {
          flex: 1;
          padding: 10px;
          color: #c9bcd8;
          background: transparent;
          border: 1px solid #49395b;
          border-radius: 10px;
        }

        .message-mode-tabs button.active {
          color: white;
          background: #4c3269;
          border-color: #8b61b5;
        }

        .groups-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 15px;
        }

        .groups-heading h2 {
          color: #eadcff;
          font-size: 18px;
        }

        .groups-area { display: grid; gap: 14px; }

        .create-group-form {
          display: grid;
          gap: 10px;
          padding: 16px;
          border: 1px solid #49395b;
          border-radius: 14px;
          background: rgba(17,14,27,.55);
        }

        .create-group-form label {
          color: #e5d5f5;
          font-size: 14px;
        }

        .create-group-form > input {
          width: 100%;
        }

        .create-group-form .muted {
          margin: 5px 0;
        }

        .group-candidates-list {
          display: grid;
          gap: 10px;
          max-height: 280px;
          overflow-y: auto;
          margin: 5px 0;
        }

        .group-candidate {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 12px;
          border: 1px solid #49395b;
          border-radius: 12px;
          background: rgba(48,33,63,.55);
          cursor: pointer;
        }

        .group-candidate input {
          width: 19px;
          height: 19px;
          flex-shrink: 0;
          accent-color: #a66aff;
        }

        .group-candidate-info {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .group-candidate-info strong { color: inherit; }

        .group-candidate-info small {
          color: #a99bb8;
          font-size: 12px;
        }

        .group-selected-count {
          margin: 0;
          color: #c9b6df;
          font-size: 12px;
        }

        .groups-layout {
          display: grid;
          grid-template-columns: minmax(150px, .65fr) minmax(0, 1.35fr);
          gap: 12px;
          min-height: 250px;
        }

        .groups-list {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
        }

        .group-item {
          width: 100%;
          padding: 11px;
          border: 1px solid #49395b;
          border-radius: 10px;
          background: rgba(48,33,63,.55);
          color: #e8d9f7;
          text-align: start;
        }

        .group-item.selected {
          border-color: #a66aff;
          background: #4c3269;
        }

        .group-chat-box {
          min-width: 0;
          display: flex;
          flex-direction: column;
          border: 1px solid #49395b;
          border-radius: 12px;
          background: rgba(17,14,27,.55);
          overflow: hidden;
        }

        .group-chat-box h3 {
          margin: 0;
          padding: 13px;
          color: #eadcff;
          border-bottom: 1px solid #49395b;
        }

        .group-messages {
          min-height: 170px;
          max-height: 350px;
          overflow-y: auto;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .group-message {
          max-width: 88%;
          padding: 10px;
          border-radius: 12px;
          background: #30223f;
          color: #f4eaff;
          overflow-wrap: anywhere;
        }

        .group-message.mine {
          align-self: flex-end;
          background: #68429a;
        }

        .group-message p { margin: 6px 0; }

        .group-message small {
          display: block;
          text-align: end;
          opacity: .7;
          font-size: 10px;
        }

        /* نافذة مشاركة المنشورات */

        .share-overlay,
        .shared-post-overlay {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: grid;
          place-items: center;
          padding: 16px;
          background: rgba(0,0,0,.72);
          backdrop-filter: blur(7px);
        }

        .share-dialog {
          width: min(100%, 430px);
          max-height: 80vh;
          display: flex;
          flex-direction: column;
          padding: 18px;
          background: #21182e;
          color: #f8f1ff;
          border: 1px solid #654982;
          border-radius: 18px;
          box-shadow: 0 25px 80px rgba(0,0,0,.4);
        }

        .share-dialog-header,
        .shared-post-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid #49395b;
          padding-bottom: 12px;
          margin-bottom: 14px;
        }

        .share-dialog-header h2,
        .shared-post-header h2 {
          font-size: 18px;
          margin: 0;
          color: #eadcff;
        }

        .share-dialog-header button,
        .shared-post-header button {
          border: 0;
          background: transparent;
          color: #fff;
          font-size: 27px;
        }

        .share-search-input {
          width: 100%;
          margin-bottom: 12px;
          background: #130f1c;
        }

        .share-recipients {
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .share-recipient {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 10px 6px;
          color: white;
          text-align: start;
          background: transparent;
          border: 0;
          border-bottom: 1px solid rgba(255,255,255,.08);
        }

        .share-recipient > span:nth-child(2) {
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 1;
          min-width: 0;
        }

        .share-recipient small {
          color: #b5a7c4;
          font-size: 11px;
        }

        .share-recipient-action {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #7145a0;
        }

        .shared-post-modal {
          width: min(100%, 520px);
          max-height: 88vh;
          overflow-y: auto;
          border-radius: 17px;
          border: 1px solid #654982;
          background: #21182e;
          color: white;
          padding: 14px;
        }

        .shared-post-modal .post-author {
          padding: 8px 0 14px;
        }

        .shared-post-modal .post-author small {
          display: block;
          color: #b5a7c4;
          margin-top: 4px;
        }

        .shared-post-modal .post-media {
          max-height: 60vh;
          border-radius: 10px;
        }

        .shared-post-modal .caption {
          padding: 8px 0;
        }

        /* واجهة تسجيل الدخول */

        .auth-page {
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 20px;
          background: radial-gradient(circle at top right,rgba(57,35,76,.85),transparent 45%), rgba(16,13,27,.9);
        }

        .auth-box {
          width: 100%;
          max-width: 430px;
          background: rgba(28,23,40,.96);
          padding: 30px;
          border: 1px solid #443253;
          border-radius: 22px;
          box-shadow: 0 20px 60px #0005;
          backdrop-filter: blur(12px);
        }

        .tagline { color: #a99bb8; }
        .auth-box h1 { margin: 28px 0 15px; }

        .auth-switch {
          display: flex;
          gap: 7px;
          padding: 5px;
          background: #100d1b;
          border-radius: 11px;
          margin: 20px 0;
        }

        .auth-switch button {
          flex: 1;
          padding: 11px;
          color: #bdb0cb;
          border: 0;
          background: none;
          border-radius: 8px;
        }

        .auth-switch button.chosen {
          color: white;
          background: #4c3269;
        }

        .auth-box form {
          display: grid;
          gap: 11px;
        }

        .auth-box form label {
          font-size: 14px;
          color: #e4d7f0;
        }

        .auth-box form input { width: 100%; }
        .auth-box form button { margin-top: 10px; }

        .privacy {
          color: #a99bb8;
          text-align: center;
          font-size: 12px;
          line-height: 1.8;
          margin-top: 20px;
        }

        .error-box,
        .success-box {
          padding: 12px 14px;
          border-radius: 10px;
          margin: 12px 0;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .error-box {
          background: #48232d;
          border: 1px solid #814352;
          color: #ffd7df;
        }

        .success-box {
          background: #203a2d;
          border: 1px solid #477456;
          color: #c7f0d3;
        }

        .loading {
          min-height: 100vh;
          display: grid;
          place-items: center;
          color: #c69aff;
          font-size: 30px;
          background: #100d1b;
        }

        /* الإعدادات */

        .settings-section {
          margin-top: 24px;
          padding: 18px;
          border: 1px solid #49395b;
          border-radius: 14px;
          background: rgba(17,14,27,.65);
        }

        .settings-section h2 {
          color: #e5caff;
          font-size: 19px;
          margin-top: 0;
        }

        .settings-section p { line-height: 1.8; }

        .settings-language-label {
          display: block;
          color: #d9c8ed;
          margin: 12px 0 8px;
          font-size: 14px;
        }

        .language-select {
          width: 100%;
          min-height: 46px;
          color: white;
          background: #110e1b;
        }

        .privacy-option {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 15px;
          padding: 13px;
          border: 1px solid #60447f;
          border-radius: 11px;
          background: #30213f;
          color: #f0e4ff;
          cursor: pointer;
        }

        .privacy-option input {
          width: 19px;
          height: 19px;
          accent-color: #a66aff;
        }

        .privacy-hint {
          color: #c4b2d8;
          font-size: 13px;
          margin-bottom: 0;
        }

        .background-upload { margin-top: 8px; }

        .background-preview {
          margin: 18px 0 5px;
          display: grid;
          gap: 12px;
        }

        .background-preview img {
          display: block;
          width: 100%;
          max-height: 260px;
          object-fit: cover;
          border-radius: 12px;
          border: 1px solid #60447f;
        }

        .remove-background {
          justify-self: start;
          padding: 10px 16px;
          color: #ffd7df;
          border: 1px solid #814352;
          border-radius: 10px;
          background: #48232d;
        }

        .background-empty {
          margin-top: 18px;
          padding: 18px;
          border: 1px dashed #60447f;
          border-radius: 12px;
          color: #d8c5eb;
          line-height: 1.8;
        }

        .background-empty span {
          display: block;
          color: #a99bb8;
          font-size: 13px;
        }

        .settings-note {
          margin-top: 18px;
          padding: 14px;
          border-radius: 12px;
          background: rgba(48,33,63,.7);
          color: #e5d5f5;
          line-height: 1.8;
        }

        .settings-note p {
          margin-bottom: 0;
          color: #c3b2d5;
          font-size: 13px;
        }

        /* الألوان */

        .app,
        .auth-page {
          --vibely-accent: #9860dc;
          --vibely-accent-dark: #7041bd;
        }

        .theme-blue {
          --vibely-accent: #3986e8;
          --vibely-accent-dark: #245eb4;
        }

        .theme-pink {
          --vibely-accent: #e65c9b;
          --vibely-accent-dark: #b93472;
        }

        .theme-rainbow {
          --vibely-accent: #9a62d8;
          --vibely-accent-dark: #6d4cc5;
        }

        .theme-rainbow .logo span {
          background: linear-gradient(90deg,#f55,#fb3,#3b6,#39f,#a5f);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .theme-blue .primary-button,
        .theme-blue .send-message-button {
          background: linear-gradient(100deg,#4a9af3,#245eb4);
        }

        .theme-pink .primary-button,
        .theme-pink .send-message-button {
          background: linear-gradient(100deg,#f17cb4,#bb3476);
        }

        .theme-rainbow .primary-button,
        .theme-rainbow .send-message-button {
          background: linear-gradient(100deg,#ee6496,#eca43b,#59b98a,#4e8de8,#a66aff);
        }

        .theme-blue .logo,
        .theme-blue .welcome h1,
        .theme-blue .section-title { color: #8fc3ff; }

        .theme-pink .logo,
        .theme-pink .welcome h1,
        .theme-pink .section-title { color: #ffaad0; }

        .theme-blue .navigation button.active,
        .theme-blue .navigation button:hover { background: #244b78; }

        .theme-pink .navigation button.active,
        .theme-pink .navigation button:hover { background: #71304f; }

        .theme-rainbow .navigation button.active,
        .theme-rainbow .navigation button:hover {
          background: linear-gradient(100deg,#6f3f79,#315b86,#46765d);
        }

        .primary-button {
          background: linear-gradient(100deg,var(--vibely-accent),var(--vibely-accent-dark));
        }

        /* الوضع الفاتح */

        .app.light,
        .auth-page.light {
          color: #292437;
          background: #f4f1f8;
        }

        .app.light .topbar,
        .app.light .navigation,
        .auth-page.light .auth-box {
          background: rgba(255,255,255,.96);
          border-color: #ddd5e8;
        }

        .app.light .top-user,
        .app.light .navigation button,
        .app.light .panel h1,
        .app.light .welcome h1,
        .app.light .composer h2,
        .app.light .section-title,
        .app.light .settings-section h2,
        .app.light .person-details strong,
        .app.light .post-author strong,
        .app.light .notification strong,
        .auth-page.light .auth-box h1 {
          color: #332743;
        }

        .app.light .welcome,
        .app.light .composer,
        .app.light .post-card,
        .app.light .panel,
        .app.light .empty,
        .app.light .settings-section,
        .app.light .requests-section,
        .app.light .profile-links-editor,
        .app.light .profile-links,
        .app.light .settings-note {
          background: rgba(255,255,255,.96);
          border-color: #ded6e8;
        }

        .app.light .welcome p,
        .app.light .muted,
        .app.light .post-author small,
        .app.light .person-details span,
        .app.light .notification p,
        .app.light .notification small,
        .app.light .footer,
        .app.light .file-hint,
        .app.light .chat-person-heading small {
          color: #71667d;
        }

        .app.light textarea,
        .app.light input,
        .app.light select,
        .auth-page.light input,
        .app.light .chat-compose-form input,
        .app.light .inbox-search {
          color: #2e2638;
          background: #fff;
          border-color: #d7cde2;
        }

        .app.light .inbox-sidebar,
        .app.light .chat-topbar,
        .app.light .chat-compose-form,
        .app.light .group-chat-box,
        .app.light .groups-list {
          background: #faf8fc;
          border-color: #ded6e8;
        }

        .app.light .chat-box,
        .app.light .conversation-item,
        .app.light .group-messages {
          background: #f7f4fa;
        }

        .app.light .conversation-item {
          color: #31263c;
          border-color: #e5deeb;
        }

        .app.light .conversation-copy strong,
        .app.light .chat-person-heading strong,
        .app.light .groups-heading h2,
        .app.light .group-chat-box h3 {
          color: #332743;
        }

        .app.light .chat-message {
          background: #e8e0f0;
          color: #32263d;
        }

        .app.light .chat-message small { color: #756783; }
        .app.light .message-options-menu { background: #fff; color: #332743; border-color: rgba(80,60,100,.18); box-shadow: 0 8px 24px rgba(40,25,55,.18); }
        .app.light .message-options-menu button:hover { background: rgba(100,75,130,.10); }

        .app.light .chat-message.mine {
          background: linear-gradient(130deg,var(--vibely-accent),var(--vibely-accent-dark));
          color: white;
        }

        .app.light .chat-date-divider span {
          background: #e8e0f0;
          color: #6f617d;
        }

        .app.light .auth-switch { background: #f1edf5; }

        .auth-page.light .tagline,
        .auth-page.light .privacy { color: #746a80; }

        .auth-page.light .auth-box form label { color: #40344d; }

        .app.light .navigation button.active,
        .app.light .navigation button:hover {
          background: color-mix(in srgb, var(--vibely-accent) 15%, white);
          color: #352244;
        }

        .app.light .file-button,
        .app.light .small-button,
        .app.light .profile-links a {
          color: #463255;
          background: #eee8f5;
          border-color: #cfc0df;
        }


        .story-viewer { position:fixed; inset:0; z-index:80; display:flex; align-items:center; justify-content:center; padding:14px; background:rgba(5,3,10,.88); backdrop-filter:blur(8px); }
        .story-viewer-card { width:min(440px,100%); max-height:94vh; display:flex; flex-direction:column; align-items:center; position:relative; background:#17111f; border:1px solid #554264; border-radius:18px; overflow:hidden; box-shadow:0 20px 70px #0009; }
        .story-viewer-card > img, .story-viewer-card > video { display:block; width:100%; max-height:68vh; object-fit:contain; background:#08060b; }
        .story-viewer-card > p { width:100%; padding:8px 14px 0; margin:0; }
        .story-close { position:absolute; top:9px; right:9px; z-index:2; width:34px; height:34px; border:0; border-radius:50%; background:#17111fbb; color:white; font-size:25px; }
        .app.light .story-viewer-card { background:#fff; color:#332743; border-color:#ded6e8; }
        .stories-strip {
          background: rgba(28,23,40,.94);
          border: 1px solid #392e49;
          border-radius: 17px;
          padding: 15px 16px;
          margin-bottom: 18px;
          overflow: hidden;
        }
        .stories-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
        .stories-heading h2 { margin:0; color:#e4caff; font-size:18px; }
        .stories-heading span { color:#b5a7c4; font-size:12px; }
        .stories-list { display:flex; align-items:flex-start; gap:15px; overflow-x:auto; padding:3px 2px 8px; }
        .story-item { flex:0 0 76px; width:76px; display:flex; flex-direction:column; align-items:center; gap:6px; border:0; background:transparent; color:inherit; padding:0; }
        .story-ring { width:66px; height:66px; padding:3px; border-radius:50%; display:grid; place-items:center; background:linear-gradient(135deg,#ff4d9a,#9b5cff,#40c9ff); }
        .story-ring > img, .story-ring > span { width:100%; height:100%; border-radius:50%; object-fit:cover; display:grid; place-items:center; background:#21182e; border:3px solid #21182e; color:#fff; font-size:24px; }
        .story-item small { max-width:76px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#e8dff2; font-size:11px; }
        .story-create-circle { flex:0 0 76px; width:76px; display:flex; flex-direction:column; align-items:center; }
        .story-own-item { cursor:pointer; position:relative; }
        .story-own-wrap { position:relative; width:76px; }
        .story-add-trigger { position:absolute; right:4px; top:43px; width:23px; height:23px; border:2px solid #21182e; border-radius:50%; background:#ff5b9c; color:#fff; display:grid; place-items:center; font-size:18px; line-height:18px; cursor:pointer; z-index:2; }
        .story-own-ring { position:relative; background:#756781; }
        .story-own-ring .story-plus { position:absolute; width:22px; height:22px; right:-1px; bottom:-1px; border:2px solid #21182e; border-radius:50%; background:#ff5b9c; color:white; font-size:18px; line-height:17px; display:grid; place-items:center; }
        .story-file-input { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; }
        .story-publish-inline { position:absolute; z-index:2; margin-top:80px; width:min(280px,80vw); background:#241b32; padding:10px; border:1px solid #59466e; border-radius:12px; box-shadow:0 8px 24px #0005; }
        .story-publish-inline input { width:100%; margin-bottom:7px; padding:8px; }
        .story-publish-inline button { width:100%; }
        .story-viewer-card { max-height:94vh; overflow-y:auto; }
        .story-engagement { width:100%; padding:10px 14px 14px; color:#f7efff; }
        .story-like-button { border:1px solid #8b5875; border-radius:20px; background:#3b263e; color:#fff; padding:8px 14px; }
        .story-like-button.liked { color:#ff6b9d; border-color:#ff6b9d; }
        .story-viewer-list { margin-top:12px; padding-top:10px; border-top:1px solid #ffffff25; }
        .story-viewer-list strong { display:block; margin-bottom:8px; }
        .story-viewer-list > small { color:#cbbbd8; }
        .story-viewer-person { display:flex; align-items:center; gap:8px; padding:4px 0; }
        .story-viewer-person span { font-size:13px; }
        .app.light .stories-strip { background:#fff; border-color:#e4dbea; }
        .app.light .stories-heading h2 { color:#4a315d; }
        .app.light .stories-heading span, .app.light .story-item small { color:#675773; }
        .app.light .story-ring > img, .app.light .story-ring > span { border-color:#fff; background:#f0eaf5; }
        .app.light .story-add-trigger { border-color:#fff; }
        .app.light .story-publish-inline { background:#fff; border-color:#e1d5eb; }
        .app.light .story-engagement { color:#332743; }
        .app.light .story-like-button { background:#fff0f6; color:#8a315d; }
        .app.light .story-viewer-list > small { color:#74627e; }

        .app.light .story-item small { color: #564766; }

        .app.light .group-candidate {
          background: white;
          border-color: #ded6e8;
        }

        .app.light .group-candidate-info small { color: #71667d; }

        .app.light .share-dialog,
        .app.light .shared-post-modal {
          background: white;
          color: #332743;
          border-color: #ded6e8;
        }

        .app.light .share-dialog-header h2,
        .app.light .shared-post-header h2 {
          color: #332743;
        }

        .app.light .share-dialog-header button,
        .app.light .shared-post-header button {
          color: #332743;
        }

        .app.light .share-search-input {
          color: #332743;
          background: #faf8fc;
        }

        .app.light .share-recipient { color: #332743; }

        .app.light .share-recipient small { color: #71667d; }

        /* أزرار الألوان */

        .appearance-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin: 13px 0;
        }

        .appearance-row > span {
          flex-basis: 100%;
          color: inherit;
          font-weight: 700;
          margin-bottom: 3px;
        }

        .appearance-row button {
          border: 1px solid #76608e;
          border-radius: 10px;
          padding: 9px 13px;
          color: inherit;
          background: rgba(120,90,150,.15);
        }

        .appearance-row button.selected-choice {
          outline: 2px solid var(--vibely-accent);
          border-color: var(--vibely-accent);
        }

        .color-choice { min-width: 76px; }
        .purple-choice { background: #6f42a9 !important; color: white !important; }
        .blue-choice { background: #347fd4 !important; color: white !important; }
        .pink-choice { background: #d94d91 !important; color: white !important; }

        .rainbow-choice {
          background: linear-gradient(100deg,#f55,#fb3,#3b6,#39f,#a5f) !important;
          color: white !important;
        }

        .account-switcher {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .account-switcher select { max-width: 190px; }

        .text-button {
          border: 0;
          background: transparent;
          color: var(--vibely-accent, #c69aff);
          padding: 8px 2px;
          text-decoration: underline;
        }

        .auth-box .text-button { justify-self: start; }
        .app.light .text-button { color: var(--vibely-accent-dark); }

        /* واجهة دخول مستوحاة من إنستغرام */

        .auth-instagram {
          min-height: 100vh;
          padding: 35px 20px;
          display: grid;
          place-items: center;
          background:
            radial-gradient(circle at 15% 20%, rgba(144, 82, 220, .24), transparent 35%),
            radial-gradient(circle at 85% 80%, rgba(226, 89, 161, .15), transparent 35%),
            #100d1b;
        }

        .auth-layout {
          width: min(100%, 1050px);
          display: grid;
          grid-template-columns: minmax(0, 430px) minmax(0, 1fr);
          align-items: center;
          gap: clamp(25px, 6vw, 75px);
        }

        .auth-card {
          width: 100%;
          max-width: 430px;
          margin: auto;
          padding: 35px 30px;
          background: rgba(28, 23, 40, .97);
          border: 1px solid rgba(192, 157, 226, .24);
          border-radius: 22px;
          box-shadow: 0 25px 90px rgba(0, 0, 0, .32);
        }

        .auth-logo {
          font-size: 34px;
          text-align: center;
          letter-spacing: 2px;
        }

        .auth-tagline {
          text-align: center;
          margin-top: 7px;
          font-size: 13px;
        }

        .auth-card h1 {
          text-align: center;
          margin: 27px 0 18px;
          font-size: 24px;
          color: #f4eaff;
        }

        .auth-submit {
          width: 100%;
          min-height: 47px;
          border-radius: 11px;
          font-size: 15px;
          margin-top: 8px;
        }

        .forgot-link { margin-top: 13px; }

        .auth-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 24px 0 12px;
          color: #a99bb8;
        }

        .auth-divider span {
          flex: 1;
          height: 1px;
          background: rgba(180, 153, 206, .2);
        }

        .auth-divider small {
          font-size: 11px;
          font-weight: bold;
          letter-spacing: 2px;
        }

        .auth-showcase {
          min-width: 0;
          padding: 20px 10px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          color: white;
        }

        .showcase-top {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 12px;
          font-weight: bold;
          letter-spacing: 3px;
          color: #dbc5f6;
        }

        .showcase-mark {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: linear-gradient(135deg, #bd73ff, #ed6caa);
          color: white;
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 0;
        }

        .showcase-copy { margin-top: 35px; }

        .showcase-eyebrow {
          color: #d49aff;
          font-size: 10px;
          letter-spacing: 2px;
          font-weight: bold;
        }

        .showcase-copy h2 {
          margin: 15px 0 9px;
          font-size: clamp(27px, 4vw, 40px);
          line-height: 1.4;
          color: #f5eaff;
        }

        .showcase-copy > p {
          color: #d5c5e5;
          line-height: 1.8;
        }

        .showcase-description {
          font-size: 13px;
          color: #a99bb8 !important;
        }

        .showcase-scene {
          min-height: 330px;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-top: 10px;
          overflow: hidden;
        }

        .scene-orbit {
          position: absolute;
          border: 1px solid rgba(199, 151, 255, .13);
          border-radius: 50%;
        }

        .orbit-one {
          width: 310px;
          height: 310px;
        }

        .orbit-two {
          width: 240px;
          height: 240px;
        }

        .scene-card {
          position: absolute;
          width: 225px;
          padding: 12px;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 20px 55px rgba(0, 0, 0, .3);
          color: #30243c;
        }

        .scene-card-back {
          transform: rotate(-11deg) translate(-60px, 8px);
          opacity: .75;
        }

        .scene-card-front {
          transform: rotate(5deg) translate(35px, 0);
          z-index: 2;
        }

        .scene-card-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
        }

        .scene-avatar {
          width: 31px;
          height: 31px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #b66cff, #ed6caa);
          color: white;
          font-weight: bold;
        }

        .scene-user {
          display: flex;
          flex-direction: column;
          gap: 3px;
          font-size: 10px;
        }

        .scene-user small {
          color: #897d91;
          font-size: 8px;
        }

        .scene-more {
          margin-inline-start: auto;
          letter-spacing: 2px;
        }

        .scene-card-image {
          height: 190px;
          border-radius: 11px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        .scene-image-main {
          background:
            radial-gradient(circle at 70% 25%, #ffc3e2, transparent 24%),
            radial-gradient(circle at 20% 80%, #8f6edb, transparent 35%),
            linear-gradient(140deg, #43215f, #a75eaa, #f18db5);
          color: white;
        }

        .scene-image-two {
          background:
            radial-gradient(circle at 25% 30%, #ffe1a8, transparent 25%),
            linear-gradient(135deg, #29476c, #5f9d9e, #a9d8bd);
        }

        .scene-image-two span {
          font-size: 35px;
          color: white;
        }

        .scene-star {
          font-size: 42px;
          margin-bottom: 9px;
        }

        .scene-image-text {
          font-size: 10px;
          letter-spacing: 3px;
          font-weight: bold;
        }

        .scene-card-actions {
          display: flex;
          gap: 14px;
          padding: 9px 2px 3px;
          color: #684b83;
          font-size: 18px;
        }

        .scene-card-lines {
          display: grid;
          gap: 6px;
          margin-top: 9px;
        }

        .scene-card-lines span {
          height: 5px;
          border-radius: 8px;
          background: #e9e2ee;
        }

        .scene-card-lines span:last-child { width: 65%; }

        .scene-floating {
          position: absolute;
          z-index: 3;
          display: grid;
          place-items: center;
          width: 46px;
          height: 46px;
          border-radius: 15px;
          color: white;
          font-size: 24px;
          background: linear-gradient(135deg, #b66cff, #ed6caa);
          box-shadow: 0 12px 30px rgba(180, 89, 225, .35);
        }

        .scene-floating-one {
          top: 42px;
          inset-inline-end: 55px;
          transform: rotate(12deg);
        }

        .scene-floating-two {
          bottom: 30px;
          inset-inline-start: 55px;
          transform: rotate(-12deg);
        }

        .showcase-bottom {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-top: 10px;
        }

        .showcase-mini-stories {
          display: flex;
          align-items: center;
        }

        .showcase-mini-stories span {
          width: 34px;
          height: 34px;
          margin-inline-end: -7px;
          border: 2px solid #21172d;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #b66cff, #ed6caa);
          color: white;
          font-size: 12px;
        }

        .showcase-bottom > div:last-child {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .showcase-bottom strong {
          color: #eadcff;
          font-size: 13px;
        }

        .showcase-bottom small {
          color: #a99bb8;
          font-size: 11px;
        }

        /* REELS */

        .reels-page {
          background: transparent;
          border: 0;
          padding: 5px 0 20px;
          backdrop-filter: none;
        }

        .reels-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin: 0 auto 18px;
          width: min(100%, 500px);
        }

        .reels-heading h1 { margin: 0; }

        .reels-heading p {
          margin: 5px 0 0;
          font-size: 12px;
        }

        .reels-heading-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, var(--vibely-accent), var(--vibely-accent-dark));
          border-radius: 14px;
          color: white;
        }

        .reels-feed {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 22px;
          max-height: calc(100vh - 165px);
          overflow-y: auto;
          scroll-snap-type: y mandatory;
          overscroll-behavior-y: contain;
          padding: 3px 0 25px;
        }

        .reel-card {
          position: relative;
          width: min(100%, 460px);
          height: min(78vh, 780px);
          min-height: 480px;
          overflow: hidden;
          border-radius: 22px;
          background: #08070c;
          scroll-snap-align: start;
          isolation: isolate;
          border: 1px solid rgba(255, 255, 255, .1);
          box-shadow: 0 15px 45px rgba(0, 0, 0, .2);
        }

        .reel-card .reel-media {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          max-height: none;
          object-fit: cover;
          background: #08070c;
        }

        .reel-shade {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, .34),
            transparent 27%,
            transparent 55%,
            rgba(0, 0, 0, .76)
          );
        }

        .reel-author {
          position: absolute;
          z-index: 2;
          top: 16px;
          inset-inline-start: 15px;
          display: flex;
          align-items: center;
          gap: 9px;
          color: white;
        }

        .reel-author .avatar { border: 2px solid #e19aff; }

        .reel-author strong,
        .reel-author small {
          display: block;
          text-shadow: 0 2px 5px #000;
        }

        .reel-author small {
          margin-top: 4px;
          font-size: 11px;
          opacity: .85;
        }

        .reel-caption {
          position: absolute;
          z-index: 2;
          bottom: 22px;
          inset-inline-start: 16px;
          max-width: 68%;
          color: white;
          text-shadow: 0 2px 6px #000;
        }

        .reel-caption p {
          margin: 0;
          font-size: 14px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .reel-actions {
          position: absolute;
          z-index: 3;
          inset-inline-end: 12px;
          bottom: 28px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 17px;
        }

        .reel-actions button {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          border: 0;
          background: rgba(0, 0, 0, .25);
          color: white;
          padding: 8px;
          border-radius: 14px;
          text-shadow: 0 2px 5px #000;
        }

        .reel-actions button span { font-size: 27px; }
        .reel-actions button small { font-size: 11px; }
        .reel-actions button.liked { color: #ff6a9f; }

        .reel-comments {
          position: absolute;
          z-index: 5;
          bottom: 85px;
          inset-inline: 10px;
          max-height: 42%;
          overflow-y: auto;
          padding: 12px;
          border-radius: 15px;
          border: 1px solid rgba(255,255,255,.18);
          background: rgba(20, 15, 29, .96);
          color: white;
          backdrop-filter: blur(12px);
        }

        .reel-comments-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 9px;
        }

        .reel-comments-heading button {
          border: 0;
          background: transparent;
          color: white;
          font-size: 24px;
        }

        .reel-comments .comment {
          color: #eee5f6;
          border-bottom: 1px solid rgba(255,255,255,.08);
        }

        .reel-comments form {
          display: flex;
          gap: 7px;
          margin-top: 10px;
        }

        .reel-comments input {
          flex: 1;
          width: 100%;
          min-width: 0;
          background: #292132;
          color: white;
        }

        .reel-comments .small-button { flex-shrink: 0; }

        /* الوضع الفاتح لواجهة الدخول */

        .auth-instagram.light {
          background:
            radial-gradient(circle at 15% 20%, rgba(171, 113, 222, .16), transparent 35%),
            radial-gradient(circle at 85% 80%, rgba(226, 89, 161, .10), transparent 35%),
            #f7f4fa;
        }

        .auth-instagram.light .auth-card {
          background: rgba(255, 255, 255, .97);
          border-color: #e5d9ef;
          box-shadow: 0 20px 60px rgba(55, 34, 74, .12);
        }

        .auth-instagram.light .auth-card h1 { color: #332743; }

        .auth-instagram.light .auth-tagline,
        .auth-instagram.light .privacy { color: #776b83; }

        .auth-instagram.light .auth-box form label { color: #463751; }

        .auth-instagram.light .auth-box form input {
          color: #302438;
          background: #faf8fc;
          border-color: #ded4e8;
        }

        .auth-instagram.light .auth-switch { background: #f1edf5; }

        .auth-instagram.light .auth-switch button { color: #75677f; }

        .auth-instagram.light .auth-switch button.chosen {
          background: var(--vibely-accent);
          color: white;
        }

        @media (max-width: 850px) {
          .auth-layout {
            grid-template-columns: minmax(0, 440px);
            justify-content: center;
          }

          .auth-showcase { display: none; }

          .auth-card { max-width: 440px; }
        }

        @media (max-width: 550px) {
          .main {
            width: calc(100% - 18px);
            margin: 14px auto;
          }

          .navigation { gap: 3px; }

          .navigation button {
            padding: 9px 8px;
            font-size: 12px;
          }

          .topbar { padding: 10px 13px; }
          .top-user span { display: none; }
          .person-actions { flex-direction: column; }
          .request-card { flex-wrap: wrap; }
          .request-actions { width: 100%; }

          .auth-instagram { padding: 15px 10px; }

          .auth-card {
            padding: 25px 20px;
            border-radius: 18px;
          }

          .auth-card h1 { font-size: 21px; }

          .profile-cover { height: 160px; }
          .profile-top { flex-wrap: wrap; }
          .settings-section { padding: 14px; }

          .background-upload {
            width: 100%;
            text-align: center;
          }

          .messenger-panel { padding: 12px; }

          .messenger-title-row { align-items: flex-start; }

          .messenger-title-row h1 { font-size: 19px; }

          .new-message-button {
            padding: 9px 10px;
            font-size: 11px;
          }

          .messenger-layout {
            display: block;
            min-height: 570px;
          }

          .inbox-sidebar {
            min-height: 570px;
            border-inline-end: 0;
          }

          .messenger-layout.chat-open .inbox-sidebar { display: none; }

          .chat-content {
            display: none;
            min-height: 570px;
          }

          .messenger-layout.chat-open .chat-content { display: flex; }

          .chat-box {
            min-height: 390px;
            max-height: none;
          }

          .chat-placeholder { min-height: 480px; }
          .chat-back-button { display: inline-block; }
          .chat-topbar { padding: 9px 10px; }
          .chat-compose-form { padding: 10px; }
          .conversation-list { max-height: 470px; }

          .reels-feed {
            max-height: none;
            overflow: visible;
            scroll-snap-type: y mandatory;
          }

          .reel-card {
            width: 100%;
            height: 76vh;
            min-height: 450px;
            border-radius: 17px;
          }

          .reel-caption { max-width: 65%; }

          .groups-layout {
            grid-template-columns: 1fr;
          }

          .groups-list {
            display: flex;
            flex-direction: row;
            flex-wrap: wrap;
          }

          .group-item {
            width: auto;
            flex: 1 1 120px;
          }
        }
        /* بقية التنسيقات الأصلية */

        /* VIBELY - واجهة دخول مستوحاة من Instagram */
        .auth-page.auth-instagram {
          min-height: 100vh;
          background: #fafafa !important;
          background-image: none !important;
          color: #262626;
        }

        /* ضعي هنا بقية تنسيقات الدخول التي أرسلتها لك */

        .auth-language-select { display: block; margin: 0 auto 14px; max-width: 150px; }
        .theme-sky { --vibely-accent: #77c9f5; --vibely-accent-strong: #278fc5; }
        .theme-navy { --vibely-accent: #244a78; --vibely-accent-strong: #17365d; }
        .theme-green { --vibely-accent: #69b58a; --vibely-accent-strong: #28784b; }
        .theme-beige { --vibely-accent: #d8c5a3; --vibely-accent-strong: #9b8057; }
        .theme-brown { --vibely-accent: #a87955; --vibely-accent-strong: #70472e; }
        .theme-pink { --vibely-accent: #ef91bc; --vibely-accent-strong: #c84d88; }
        .theme-sky .primary-button, .theme-navy .primary-button, .theme-green .primary-button, .theme-beige .primary-button, .theme-brown .primary-button, .theme-pink .primary-button,
        .theme-sky .send-message-button, .theme-navy .send-message-button, .theme-green .send-message-button, .theme-beige .send-message-button, .theme-brown .send-message-button, .theme-pink .send-message-button { background: var(--vibely-accent-strong); color: #fff; }
        .theme-sky .logo, .theme-sky .welcome h1, .theme-sky .section-title,
        .theme-navy .logo, .theme-navy .welcome h1, .theme-navy .section-title,
        .theme-green .logo, .theme-green .welcome h1, .theme-green .section-title,
        .theme-beige .logo, .theme-beige .welcome h1, .theme-beige .section-title,
        .theme-brown .logo, .theme-brown .welcome h1, .theme-brown .section-title,
        .theme-pink .logo, .theme-pink .welcome h1, .theme-pink .section-title { color: var(--vibely-accent-strong); }
        .sky-choice { background: #77c9f5 !important; color: #102b3a !important; }
        .navy-choice { background: #244a78 !important; color: #fff !important; }
        .green-choice { background: #69b58a !important; color: #123b27 !important; }
        .beige-choice { background: #d8c5a3 !important; color: #493c29 !important; }
        .brown-choice { background: #a87955 !important; color: #fff !important; }
        .pink-choice { background: #ef91bc !important; color: #4b1730 !important; }
        .auth-card input, .auth-card label, .auth-card button, .panel, .settings-section { color: inherit; }

        /* VIBELY persistent ten-room chat system */
        .vibely-rooms { display:grid; gap:16px; color:inherit; }
        .vibely-rooms-head,.vibely-room-toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
        .vibely-rooms-head h2,.vibely-room-toolbar h3 { margin:0 0 5px; }
        .vibely-rooms-head p,.vibely-room-toolbar span { margin:0; color:var(--muted,#9baec4); font-size:13px; }
        .vibely-rooms button,.vibely-room-invite select { border:1px solid #3679b8; border-radius:10px; padding:9px 12px; color:#eaf5ff; background:#123c66; }
        .vibely-room-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:10px; }
        .vibely-room-card { display:grid; gap:7px; text-align:start; min-height:104px; background:linear-gradient(145deg,#123d68,#0c2948)!important; }
        .vibely-room-card.active { outline:2px solid #55b9ff; }
        .vibely-room-card span,.vibely-room-card small { color:#c4e5ff; }
        .vibely-room-chat { display:grid; gap:12px; border:1px solid #285783; border-radius:15px; padding:14px; background:rgba(8,31,55,.62); }
        .vibely-room-toolbar { border-bottom:1px solid #285783; padding-bottom:12px; }
        .vibely-room-admin { display:grid; gap:8px; padding:12px; border-radius:12px; background:rgba(25,75,115,.25); }
        .vibely-room-invite { display:flex; gap:8px; flex-wrap:wrap; }
        .vibely-room-invite select { flex:1; min-width:180px; }
        .vibely-room-member { display:flex; justify-content:space-between; align-items:center; gap:8px; }
        .vibely-room-member button { background:#7d2438; border-color:#b64b60; }
        .vibely-room-members { color:#b8d8f2; font-size:13px; }
        .vibely-room-feed { min-height:190px; max-height:420px; overflow:auto; display:flex; flex-direction:column; gap:9px; padding:8px; }
        .vibely-room-message { align-self:flex-start; max-width:88%; padding:10px 12px; border-radius:12px; background:#173d60; overflow-wrap:anywhere; }
        .vibely-room-message.mine { align-self:flex-end; background:#1766a2; }
        .vibely-room-message p { margin:6px 0; white-space:pre-wrap; }
        .vibely-room-message small { display:block; opacity:.7; font-size:11px; }
        .vibely-room-message button { background:#0d5b83; }
        .vibely-room-compose { display:flex; gap:8px; }
        .vibely-room-compose input { flex:1; min-width:0; border:1px solid #3679b8; border-radius:10px; padding:10px; background:#071e35; color:white; }
        .vibely-room-compose .recording { background:#9a2435; }
        @media(max-width:560px){.vibely-room-compose{flex-wrap:wrap}.vibely-room-compose input{flex-basis:100%;order:-1}}
      `}</style>
    </div>
  );
}

