/**
 * Master Translations Dictionary for English & Hebrew.
 * Structured by domain for clean type-safety and maintenance.
 */

export type Language = 'en' | 'he';

export interface TranslationDictionary {
  // Common UI actions & states
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    close: string;
    done: string;
    retry: string;
    back: string;
    loading: string;
    error: string;
    success: string;
    search: string;
    all: string;
    yes: string;
    no: string;
    confirm: string;
    refresh: string;
  };

  // Auth screens
  auth: {
    welcomeBack: string;
    signInSubtitle: string;
    createAccountTitle: string;
    signUpSubtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    forgotPasswordLink: string;
    forgotPasswordTitle: string;
    forgotPasswordSubtitle: string;
    sendResetLink: string;
    resetLinkSent: string;
    resetLinkSentDesc: string;
    signInButton: string;
    signUpButton: string;
    signingIn: string;
    signingUp: string;
    noAccountPrompt: string;
    haveAccountPrompt: string;
    signUpLink: string;
    signInLink: string;
    logout: string;
    logoutConfirm: string;
    logoutConfirmDesc: string;
    genderLabel: string;
    genderFemale: string;
    genderMale: string;
    validation: {
      invalidEmail: string;
      passwordLength: string;
      passwordMismatch: string;
      fieldRequired: string;
    };
  };

  // Tab navigation
  tabs: {
    home: string;
    closet: string;
    outfits: string;
    addItem: string;
    analytics: string;
  };

  // Home Screen & Dashboard
  home: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    welcomeUser: string;
    outfitSuggestionTitle: string;
    outfitSuggestionSubtitle: string;
    generateOutfitBtn: string;
    closetOverview: string;
    totalItems: string;
    inCloset: string;
    inLaundry: string;
    recentWears: string;
    guideTitle: string;
    guideSubtitle: string;
    guideSteps: Array<{
      stepNumber: string;
      title: string;
      description: string;
      icon: string;
      targetTab: string;
    }>;
    quickActionsTitle: string;
    actions: {
      openStylist: string;
      openStylistDesc: string;
      addItem: string;
      addItemDesc: string;
      myCloset: string;
      myClosetDesc: string;
    };
    proTipsTitle: string;
    proTips: Array<{
      icon: string;
      title: string;
      description: string;
    }>;
    weatherWidget: {
      title: string;
      temperature: string;
      feelsLike: string;
      humidity: string;
      windSpeed: string;
      rain: string;
      locationLoading: string;
      locationError: string;
      recommendedVibe: string;
    };
  };

  // Closet Screen
  closet: {
    title: string;
    searchPlaceholder: string;
    filterAll: string;
    statusAll: string;
    statusInCloset: string;
    statusLaundry: string;
    emptyTitle: string;
    emptySubtitle: string;
    emptyAddBtn: string;
    emptyLaundryTitle: string;
    emptyLaundrySubtitle: string;
    emptyInClosetTitle: string;
    emptyInClosetSubtitle: string;
    itemsCount: string;
    categories: {
      all: string;
      tops: string;
      bottoms: string;
      shoes: string;
      outerwear: string;
      one_piece: string;
      accessories: string;
    };
    seasons: {
      all: string;
      summer: string;
      winter: string;
      transition: string;
      spring: string;
      autumn: string;
    };
    itemCard: {
      inClosetBadge: string;
      laundryBadge: string;
      woreToday: string;
      markWorn: string;
      wornSuccess: string;
      statusToggleSuccess: string;
    };
  };

  // Outfits & Recommendations Screen
  outfits: {
    headerTitle: string;
    headerSubtitle: string;
    tabRecommended: string;
    tabSaved: string;
    promptPlaceholder: string;
    generating: string;
    generateButton: string;
    reshuffle: string;
    quickInspiration: string;
    requireOuterwear: string;
    editPrompt: string;
    recommendedTitle: string;
    loadingSaved: string;
    emptySavedTitle: string;
    emptySavedSubtitle: string;
    savedTitle: string;
    savedSubtitle: string;
    emptyClosetTitle: string;
    emptyClosetSubtitle: string;
    garmentIdModal: {
      title: string;
      color: string;
      tags: string;
      markWorn: string;
      woreToday: string;
    };
    suggestions: Array<{ label: string; icon: string; text: string }>;
    styleCategories: {
      casual: string;
      formal: string;
      smart_casual: string;
      party: string;
      sport: string;
    };
    toolbar: {
      shuffle: string;
      like: string;
      dislike: string;
      favorite: string;
      favorited: string;
      woreThisToday: string;
      wornSuccess: string;
      feedbackSaved: string;
    };
    matchScore: {
      badgeTitle: string;
      compatibility: string;
      contextRelevance: string;
      styleMatch: string;
      recencyFreshness: string;
    };
    stylistCard: {
      title: string;
      subtitle: string;
      generatingRationale: string;
      defaultRationale: string;
    };
    favoritesModal: {
      title: string;
      emptyTitle: string;
      emptySubtitle: string;
      deleteConfirm: string;
      removeBtn: string;
    };
  };

  // Add Clothing Item Screen
  addItem: {
    title: string;
    choosePhotoTitle: string;
    takePhoto: string;
    gallery: string;
    aiProcessingTitle: string;
    aiProcessingDesc: string;
    itemNameLabel: string;
    itemNamePlaceholder: string;
    categoryLabel: string;
    colorLabel: string;
    seasonLabel: string;
    styleTagsLabel: string;
    styleTagsPlaceholder: string;
    saveButton: string;
    saving: string;
    successMessage: string;
    errorMessage: string;
  };

  // Modals & Details
  modals: {
    clothingPreview: {
      title: string;
      category: string;
      color: string;
      season: string;
      styleTags: string;
      status: string;
      nfcTag: string;
      paired: string;
      notPaired: string;
      moveToLaundry: string;
      moveToCloset: string;
      markAsClean: string;
      laundryPromptTitle: string;
      laundryPromptDesc: string;
      wornAndLaundry: string;
      laundryOnly: string;
      statusUpdatedSuccess: string;
      movedToLaundrySuccess: string;
      returnedToWardrobeSuccess: string;
      deleteItem: string;
      deleteConfirm: string;
      deleteConfirmDesc: string;
    };
    imagePicker: {
      title: string;
      subtitle: string;
      camera: string;
      gallery: string;
      cancel: string;
    };
    nfcPairing: {
      title: string;
      subtitle: string;
      pairTagButton: string;
      replaceTagButton: string;
      scanTabTitle: string;
      manualTabTitle: string;
      stationTabTitle: string;
      scanPrompt: string;
      scanListening: string;
      scanSuccess: string;
      stationPrompt: string;
      stationListening: string;
      stationDetected: string;
      stationSuccessToast: string;
      stationTimeout: string;
      stationRetry: string;
      manualInputLabel: string;
      manualInputPlaceholder: string;
      manualInputHelper: string;
      submitButton: string;
      pairingInProgress: string;
      successToast: string;
      conflictError: string;
      invalidFormatError: string;
      cancelButton: string;
    };

  };
}

export const translations: Record<Language, TranslationDictionary> = {
  // ==========================================
  // ENGLISH (DEFAULT)
  // ==========================================
  en: {
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      done: 'Done',
      retry: 'Retry',
      back: 'Back',
      loading: 'Loading...',
      error: 'An error occurred',
      success: 'Success',
      search: 'Search...',
      all: 'All',
      yes: 'Yes',
      no: 'No',
      confirm: 'Confirm',
      refresh: 'Refresh',
    },

    auth: {
      welcomeBack: 'Welcome Back',
      signInSubtitle: 'Sign in to access your smart wardrobe',
      createAccountTitle: 'Create Account',
      signUpSubtitle: 'Start organizing your personal style with AI',
      emailLabel: 'Email Address',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter your password',
      forgotPasswordLink: 'Forgot Password?',
      forgotPasswordTitle: 'Reset Password',
      forgotPasswordSubtitle: 'Enter your email address to receive password reset instructions',
      sendResetLink: 'Send Reset Link',
      resetLinkSent: 'Check Your Email',
      resetLinkSentDesc: 'We have sent password reset instructions to your email address.',
      signInButton: 'Sign In',
      signUpButton: 'Create Account',
      signingIn: 'Signing in...',
      signingUp: 'Creating account...',
      noAccountPrompt: "Don't have an account?",
      haveAccountPrompt: 'Already have an account?',
      signUpLink: 'Sign Up',
      signInLink: 'Sign In',
      logout: 'Log Out',
      logoutConfirm: 'Log Out',
      logoutConfirmDesc: 'Are you sure you want to log out of your account?',
      genderLabel: 'Select Gender',
      genderFemale: 'Women',
      genderMale: 'Men',
      validation: {
        invalidEmail: 'Please enter a valid email address',
        passwordLength: 'Password must be at least 6 characters',
        passwordMismatch: 'Passwords do not match',
        fieldRequired: 'This field is required',
      },
    },

    tabs: {
      home: 'Home',
      closet: 'Closet',
      outfits: 'Stylist',
      addItem: 'Add Item',
      analytics: 'Analytics',
    },

    home: {
      greetingMorning: 'Good morning',
      greetingAfternoon: 'Good afternoon',
      greetingEvening: 'Good evening',
      welcomeUser: 'Ready for today’s look?',
      outfitSuggestionTitle: 'Today’s AI Recommendation',
      outfitSuggestionSubtitle: 'Curated based on current weather and your learned taste',
      generateOutfitBtn: 'Explore Today’s Outfits',
      closetOverview: 'Wardrobe Overview',
      totalItems: 'Total Items',
      inCloset: 'In Closet',
      inLaundry: 'In Laundry',
      recentWears: 'Recently Worn',
      guideTitle: 'How Smart Wardrobe Works',
      guideSubtitle: '4 simple steps to master your personal style',
      guideSteps: [
        {
          stepNumber: '01',
          title: 'Digitize Clothes',
          description: 'Snap or upload garments. AI automatically isolates items and tags color, category & style.',
          icon: 'camera',
          targetTab: '/add-item',
        },
        {
          stepNumber: '02',
          title: 'AI Personal Stylist',
          description: 'Get tailored outfits generated on-the-fly for any weather, event, date, or meeting.',
          icon: 'sparkles',
          targetTab: '/outfits',
        },
        {
          stepNumber: '03',
          title: 'Shuffle & Personalize',
          description: 'Swap individual slots in real-time. Likes & dislikes train your personal taste model.',
          icon: 'swap-horizontal',
          targetTab: '/outfits',
        },
        {
          stepNumber: '04',
          title: 'Closet & Laundry Sync',
          description: 'Toggle items in/out of laundry with one tap to always wear clean, fresh combinations.',
          icon: 'shirt',
          targetTab: '/closet',
        },
      ],
      quickActionsTitle: 'Quick Features',
      actions: {
        openStylist: 'Ask AI Stylist',
        openStylistDesc: 'Create personalized outfit combinations',
        addItem: 'Add Garment',
        addItemDesc: 'AI background removal & style tagging',
        myCloset: 'My Wardrobe',
        myClosetDesc: 'Browse, filter and manage clothes',
      },
      proTipsTitle: 'Pro Tips for Style Mastery',
      proTips: [
        {
          icon: 'bulb',
          title: 'Teach Your Stylist',
          description: 'Giving likes & dislikes teaches the AI your color and aesthetic preferences.',
        },
        {
          icon: 'cloudy',
          title: 'Context-Aware Prompts',
          description: 'Type specific vibes like "chilly evening dinner in Tel Aviv" for razor-sharp matches.',
        },
        {
          icon: 'time',
          title: 'Log What You Wore',
          description: 'Tap "Wore Today" to prevent outfit repetition and keep your look fresh.',
        },
      ],
      weatherWidget: {
        title: 'Today’s Weather',
        temperature: 'Temperature',
        feelsLike: 'Feels like',
        humidity: 'Humidity',
        windSpeed: 'Wind',
        rain: 'Rain',
        locationLoading: 'Fetching weather...',
        locationError: 'Weather unavailable',
        recommendedVibe: 'Recommended Style',
      },
    },

    closet: {
      title: 'My Wardrobe',
      searchPlaceholder: 'Search by name, color, style...',
      filterAll: 'All Categories',
      statusAll: 'All Items',
      statusInCloset: 'In Wardrobe',
      statusLaundry: 'In Laundry',
      emptyTitle: 'Your wardrobe is empty',
      emptySubtitle: 'Start adding clothes to get smart AI outfit suggestions',
      emptyAddBtn: 'Add First Item',
      emptyLaundryTitle: 'No items in laundry',
      emptyLaundrySubtitle: 'All your clothes are clean and ready in your wardrobe! ✨',
      emptyInClosetTitle: 'No available items in wardrobe',
      emptyInClosetSubtitle: 'Check your laundry tab or add new garments.',
      itemsCount: 'items',
      categories: {
        all: 'All',
        tops: 'Tops & Shirts',
        bottoms: 'Pants & Skirts',
        shoes: 'Shoes',
        outerwear: 'Outerwear',
        one_piece: 'Dresses & Jumpsuits',
        accessories: 'Accessories',
      },
      seasons: {
        all: 'All Seasons',
        summer: 'Summer',
        winter: 'Winter',
        transition: 'Transition',
        spring: 'Spring',
        autumn: 'Autumn',
      },
      itemCard: {
        inClosetBadge: 'Closet',
        laundryBadge: 'Laundry',
        woreToday: 'Worn ✓',
        markWorn: 'Wore',
        wornSuccess: 'Item marked as worn today!',
        statusToggleSuccess: 'Garment status updated',
      },
    },

    outfits: {
      headerTitle: 'Your Personal Stylist',
      headerSubtitle: 'Tell the stylist what is your vibe today',
      tabRecommended: 'Stylist Match',
      tabSaved: 'Saved Looks',
      promptPlaceholder: 'Describe your vibe, destination, or occasion...',
      generating: 'Crafting your tailored outfits...',
      generateButton: 'Generate Outfits',
      reshuffle: 'Shuffle',
      quickInspiration: 'Quick Inspiration',
      requireOuterwear: 'Must include Outerwear / Jacket',
      editPrompt: 'Edit Request',
      recommendedTitle: 'Your Recommended Look ✨',
      loadingSaved: 'Loading saved outfits...',
      emptySavedTitle: 'No saved outfits yet',
      emptySavedSubtitle: 'Tap the heart icon ❤️ on any recommendation to save it to your database.',
      savedTitle: 'Your Saved Outfits',
      savedSubtitle: 'Your favorite saved outfit combinations',
      emptyClosetTitle: 'Not enough items in wardrobe',
      emptyClosetSubtitle: 'To generate outfit recommendations, please add at least 2 items to your wardrobe.',
      garmentIdModal: {
        title: 'Garment Details',
        color: 'Dominant Color:',
        tags: 'Tags & Style:',
        markWorn: 'Mark as Worn Today',
        woreToday: 'Worn Today ✓',
      },
      suggestions: [
        { label: 'Casual Cafe', icon: '☕', text: 'Meeting friends at a cafe, relaxed and comfy casual' },
        { label: 'Evening Date', icon: '🌌', text: 'Going to an evening date, elegant and romantic look' },
        { label: 'Job Interview', icon: '💼', text: 'Formal and impressive attire for a job interview' },
        { label: 'Special Event', icon: '✨', text: 'Attending a festive celebration, luxury formal style' },
        { label: 'Rainy Day', icon: '🌧️', text: 'Warm, cozy and water-resistant outfit for a rainy day' },
        { label: 'Outdoor Sport', icon: '🏃‍♀️', text: 'Athletic workout clothing for outdoor activity' },
      ],
      styleCategories: {
        casual: 'Casual',
        formal: 'Formal',
        smart_casual: 'Smart Casual',
        party: 'Party',
        sport: 'Sport & Active',
      },
      toolbar: {
        shuffle: 'Shuffle',
        like: 'Like',
        dislike: 'Dislike',
        favorite: 'Favorite',
        favorited: 'Saved',
        woreThisToday: 'Wore This Today',
        wornSuccess: 'Outfit logged as worn today!',
        feedbackSaved: 'Feedback saved',
      },
      matchScore: {
        badgeTitle: 'Match Score',
        compatibility: 'Match',
        contextRelevance: 'Relevance',
        styleMatch: 'Personal Taste',
        recencyFreshness: 'Freshness',
      },
      stylistCard: {
        title: 'Stylist Rationale',
        subtitle: 'Why this outfit works for you',
        generatingRationale: 'Styling your outfit...',
        defaultRationale: 'The balanced fit and matching colors come together for a clean, effortless everyday look.',
      },
      favoritesModal: {
        title: 'Saved Favorite Outfits',
        emptyTitle: 'No favorites saved yet',
        emptySubtitle: 'Tap the heart icon on any outfit recommendation to save it here',
        deleteConfirm: 'Remove from favorites?',
        removeBtn: 'Remove from Favorites',
      },
    },

    addItem: {
      title: 'Add New Clothing',
      choosePhotoTitle: 'Select Garment Photo',
      takePhoto: 'Take a Photo',
      gallery: 'Choose from Gallery',
      aiProcessingTitle: 'Scanning the photo...',
      aiProcessingDesc: 'Extracting color, style tags, and visual features',
      itemNameLabel: 'Item Name',
      itemNamePlaceholder: 'e.g. Navy Linen Shirt',
      categoryLabel: 'Category',
      colorLabel: 'Dominant Color',
      seasonLabel: 'Season',
      styleTagsLabel: 'Style Tags',
      styleTagsPlaceholder: 'e.g. casual, breathable, solid',
      saveButton: 'Save to Wardrobe',
      saving: 'Saving garment...',
      successMessage: 'Garment added to your wardrobe successfully!',
      errorMessage: 'Failed to save garment. Please try again.',
    },

    modals: {
      clothingPreview: {
        title: 'Garment Details',
        category: 'Category',
        color: 'Color',
        season: 'Season',
        styleTags: 'Style Tags',
        status: 'Status',
        nfcTag: 'NFC Tag',
        paired: 'Paired',
        notPaired: 'Not Paired',
        moveToLaundry: 'Move to Laundry',
        moveToCloset: 'Move to Closet',
        markAsClean: 'Mark as Clean (Return to Wardrobe)',
        laundryPromptTitle: 'Move to Laundry',
        laundryPromptDesc: 'Did you wear this item today before moving it to laundry?',
        wornAndLaundry: 'Yes, I Wore It',
        laundryOnly: 'Just Move to Laundry',
        statusUpdatedSuccess: 'Garment status updated!',
        movedToLaundrySuccess: 'Garment moved to laundry 🧺',
        returnedToWardrobeSuccess: 'Garment is clean & back in wardrobe ✨',
        deleteItem: 'Delete Garment',
        deleteConfirm: 'Delete Garment',
        deleteConfirmDesc: 'Are you sure you want to delete this item from your wardrobe?',
      },
      imagePicker: {
        title: 'Add Photo',
        subtitle: 'Choose how to capture your garment',
        camera: 'Camera',
        gallery: 'Photo Library',
        cancel: 'Cancel',
      },
      nfcPairing: {
        title: 'Pair NFC Tag',
        subtitle: 'Associate a physical NFC tag with this garment',
        pairTagButton: 'Pair NFC Tag',
        replaceTagButton: 'Edit / Replace Tag',
        scanTabTitle: 'NFC Scan',
        manualTabTitle: 'Manual Entry',
        stationTabTitle: 'Scan via Wardrobe Station',
        scanPrompt: 'Hold tag near the back of your phone...',
        scanListening: 'Scanning for NFC Tag...',
        scanSuccess: 'Tag detected!',
        stationPrompt: 'Hold the tag near the wardrobe station reader...',
        stationListening: 'Listening for wardrobe scan...',
        stationDetected: 'Tag captured from wardrobe!',
        stationSuccessToast: 'Tag captured from wardrobe and paired! 🎉',
        stationTimeout: 'Scan timed out. Tap to retry.',
        stationRetry: 'Retry Wardrobe Scan',
        manualInputLabel: 'Or Enter Tag UID Manually',
        manualInputPlaceholder: 'e.g. 35:99:F0:D7 or 04:72:7D:75:D5:2A:81',
        manualInputHelper: 'Enter the 4-byte or 7-byte hex UID from tag or ESP32 serial monitor',
        submitButton: 'Confirm & Pair Tag',
        pairingInProgress: 'Pairing tag...',
        successToast: 'NFC Tag paired successfully! 🎉',
        conflictError: 'This NFC UID is already paired with another item in your wardrobe. Please choose another tag.',
        invalidFormatError: 'Invalid UID format. Must be hex characters (e.g. 35:99:F0:D7).',
        cancelButton: 'Cancel',
      },
    },
  },

  // ==========================================
  // HEBREW (RTL)
  // ==========================================
  he: {
    common: {
      save: 'שמור',
      cancel: 'ביטול',
      delete: 'מחק',
      edit: 'ערוך',
      close: 'סגור',
      done: 'סיום',
      retry: 'נסה שוב',
      back: 'חזור',
      loading: 'טוען...',
      error: 'אירעה שגיאה',
      success: 'הצלחה',
      search: 'חיפוש...',
      all: 'הכל',
      yes: 'כן',
      no: 'לא',
      confirm: 'אישור',
      refresh: 'רענן',
    },

    auth: {
      welcomeBack: 'ברוך שובך',
      signInSubtitle: 'התחבר/י כדי לגשת לארון הבגדים החכם שלך',
      createAccountTitle: 'יצירת חשבון',
      signUpSubtitle: 'התחל/י לנהל את הסטייל האישי שלך עם AI',
      emailLabel: 'כתובת אימייל',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'סיסמה',
      passwordPlaceholder: 'הזן/הזיני סיסמה',
      confirmPasswordLabel: 'אימות סיסמה',
      confirmPasswordPlaceholder: 'הזן/הזיני את הסיסמה שוב',
      forgotPasswordLink: 'שכחת סיסמה?',
      forgotPasswordTitle: 'איפוס סיסמה',
      forgotPasswordSubtitle: 'הזן/הזיני את האימייל לקבלת קישור לאיפוס סיסמה',
      sendResetLink: 'שלח קישור לאיפוס',
      resetLinkSent: 'בדוק/בדקי את האימייל',
      resetLinkSentDesc: 'שלחנו הוראות לאיפוס הסיסמה לכתובת האימייל שלך.',
      signInButton: 'התחברות',
      signUpButton: 'הרשמה',
      signingIn: 'מתחבר...',
      signingUp: 'יוצר חשבון...',
      noAccountPrompt: 'אין לך עדיין חשבון?',
      haveAccountPrompt: 'כבר יש לך חשבון?',
      signUpLink: 'הרשמה',
      signInLink: 'התחברות',
      logout: 'התנתקות',
      logoutConfirm: 'התנתקות',
      logoutConfirmDesc: 'האם את/ה בטוח/ה שברצונך להתנתק מהחשבון?',
      genderLabel: 'בחירת מגדר',
      genderFemale: 'אישה',
      genderMale: 'גבר',
      validation: {
        invalidEmail: 'נא להזין כתובת אימייל תקינה',
        passwordLength: 'הסיסמה חייבת להכיל לפחות 6 תווים',
        passwordMismatch: 'הסיסמאות אינן תואמות',
        fieldRequired: 'שדה זה הינו חובה',
      },
    },

    tabs: {
      home: 'ראשי',
      closet: 'ארון',
      outfits: 'סטייליסט',
      addItem: 'הוסף פריט',
      analytics: 'ניתוח',
    },

    home: {
      greetingMorning: 'בוקר טוב',
      greetingAfternoon: 'צהריים טובים',
      greetingEvening: 'ערב טוב',
      welcomeUser: 'מוכן/ה ללוק של היום?',
      outfitSuggestionTitle: 'המלצת ה-AI להיום',
      outfitSuggestionSubtitle: 'מותאם למזג האוויר ולטעם האישי שלך',
      generateOutfitBtn: 'גלה/י את הלוקים להיום',
      closetOverview: 'מצב הארון שלי',
      totalItems: 'סך פריטים',
      inCloset: 'בארון',
      inLaundry: 'בכביסה',
      recentWears: 'נלבשו לאחרונה',
      guideTitle: 'איך הארון החכם עובד?',
      guideSubtitle: '4 צעדים פשוטים לשליטה מלאה בסטייל שלך',
      guideSteps: [
        {
          stepNumber: '01',
          title: 'העלאת בגדים לארון',
          description: 'צלמו או העלו בגדים מהגלריה. ה-AI יסיר את הרקע ויזהה צבע, קטגוריה וסגנון.',
          icon: 'camera',
          targetTab: '/add-item',
        },
        {
          stepNumber: '02',
          title: 'סטייליסט AI אישי',
          description: 'קבלו שילובי לוקים מנצחים ומותאמים אישית לכל מזג אוויר, אירוע, דייט או פגישה.',
          icon: 'sparkles',
          targetTab: '/outfits',
        },
        {
          stepNumber: '03',
          title: 'ערבוב ודיוק הטעם',
          description: 'החליפו פריט בודד בלוק ותנו לייק או דיסלייק כדי לאמן את ה-AI לטעם הייחודי שלכם.',
          icon: 'swap-horizontal',
          targetTab: '/outfits',
        },
        {
          stepNumber: '04',
          title: 'ניהול ארון וכביסה',
          description: 'העבירו פריטים לכביסה ובחזרה לארון בלחיצה אחת, כדי שההמלצות יכללו רק בגדים נקיים.',
          icon: 'shirt',
          targetTab: '/closet',
        },
      ],
      quickActionsTitle: 'פעולות מהירות',
      actions: {
        openStylist: 'בקש לוק מהסטייליסט',
        openStylistDesc: 'יצירת שילובי לוקים מותאמים אישית',
        addItem: 'הוספת פריט חדש',
        addItemDesc: 'הסרת רקע וזיהוי פריט אוטומטי',
        myCloset: 'הארון שלי',
        myClosetDesc: 'צפייה, סינון וניהול כל הבגדים',
      },
      proTipsTitle: 'טיפים לסטייל מושלם',
      proTips: [
        {
          icon: 'bulb',
          title: 'אמנו את הסטייליסט',
          description: 'לייקים ודיסלייקים מלמדים את המערכת בדיוק מה הצבעים והשילובים שאתם אוהבים.',
        },
        {
          icon: 'cloudy',
          title: 'תיאור מדויק מביא תוצאות',
          description: 'פרטו אווירה ומקום (למשל: "דייט בערב בתל אביב, קצת קריר") לקבלת לוקים מושלמים.',
        },
        {
          icon: 'time',
          title: 'רישום "נלבש היום"',
          description: 'סימון מה שלבשתם מונע חזרתיות ומבטיח מגוון ורעננות יומיומית.',
        },
      ],
      weatherWidget: {
        title: 'מזג האוויר היום',
        temperature: 'טמפרטורה',
        feelsLike: 'מרגיש כמו',
        humidity: 'לחות',
        windSpeed: 'רוח',
        rain: 'גשם',
        locationLoading: 'מאתר מזג אוויר...',
        locationError: 'מזג אוויר לא זמין',
        recommendedVibe: 'סגנון מומלץ',
      },
    },

    closet: {
      title: 'הארון שלי',
      searchPlaceholder: 'חיפוש לפי שם, צבע, סגנון...',
      filterAll: 'כל הקטגוריות',
      statusAll: 'כל הפריטים',
      statusInCloset: 'בארון',
      statusLaundry: 'בכביסה',
      emptyTitle: 'הארון שלך ריק',
      emptySubtitle: 'התחל/י להוסיף בגדים כדי לקבל הצעות לוקים חכמות',
      emptyAddBtn: 'הוסף פריט ראשון',
      emptyLaundryTitle: 'אין פריטים בכביסה',
      emptyLaundrySubtitle: 'כל הבגדים שלך נקיים ומוכנים בארון! ✨',
      emptyInClosetTitle: 'אין פריטים זמינים בארון',
      emptyInClosetSubtitle: 'בדוק/י פריטים בלשונית כביסה או הוסף/י פריטים חדשים.',
      itemsCount: 'פריטים',
      categories: {
        all: 'הכל',
        tops: 'חולצות וטופים',
        bottoms: 'מכנסיים וחצאיות',
        shoes: 'נעליים',
        outerwear: 'עליוניות וז\'קטים',
        one_piece: 'שמלות ואוברולים',
        accessories: 'אקססוריז',
      },
      seasons: {
        all: 'כל העונות',
        summer: 'קיץ',
        winter: 'חורף',
        transition: 'מעבר',
        spring: 'אביב',
        autumn: 'סתיו',
      },
      itemCard: {
        inClosetBadge: 'בארון',
        laundryBadge: 'בכביסה',
        woreToday: 'נלבש ✓',
        markWorn: 'לבשתי',
        wornSuccess: 'הפריט סומן כנלבש היום!',
        statusToggleSuccess: 'סטטוס הפריט עודכן בהצלחה',
      },
    },

    outfits: {
      headerTitle: 'הסטייליסט האישי שלך',
      headerSubtitle: 'ספרי לסטייליסט מה הווייב שלך היום',
      tabRecommended: 'התאמת לוקים',
      tabSaved: 'לוקים שמורים',
      promptPlaceholder: 'תארו את הווייב, היעד או האירוע...',
      generating: 'מרכיב עבורך את הלוקים המושלמים...',
      generateButton: 'צור שילובים',
      reshuffle: 'ערבב',
      quickInspiration: 'השראה מהירה',
      requireOuterwear: 'חייב לכלול עליונית / ז\'קט',
      editPrompt: 'שינוי בקשה',
      recommendedTitle: 'הלוק המומלץ שלך ✨',
      loadingSaved: 'טוען לוקים שמורים...',
      emptySavedTitle: 'אין לוקים שמורים עדיין',
      emptySavedSubtitle: 'לחץ/י על הלב ❤️ בלוקים המומלצים כדי לשמור אותם ישירות לבסיס הנתונים שלך.',
      savedTitle: 'הלוקים השמורים שלך',
      savedSubtitle: 'שילובי הבגדים המועדפים עלייך',
      emptyClosetTitle: 'אין מספיק פריטים בארון',
      emptyClosetSubtitle: 'כדי לחשב המלצות לוקים, יש לוודא שיש לפחות 2 פריטים זמינים בארון.',
      garmentIdModal: {
        title: 'תעודת זהות של פריט',
        color: 'צבע דומיננטי:',
        tags: 'תגיות וסגנון:',
        markWorn: 'סמן כנלבש היום',
        woreToday: 'נלבש היום ✓',
      },
      suggestions: [
        { label: 'קפה קליל', icon: '☕', text: 'יוצאת לבית קפה, מראה קז׳ואל יומיומי ונוח' },
        { label: 'דייט בערב', icon: '🌌', text: 'הולכת לדייט בערב, משהו אלגנטי ורומנטי' },
        { label: 'ראיון עבודה', icon: '💼', text: 'מיועד לראיון עבודה רשמי ומרשים' },
        { label: 'אירוע חגיגי', icon: '✨', text: 'הולכת לאירוע חגיגי, מראה פורמלי ויוקרתי' },
        { label: 'יום גשום', icon: '🌧️', text: 'לבוש מתאים ליום גשום וקר בחוץ' },
        { label: 'ספורט בחוץ', icon: '🏃‍♀️', text: 'אימון כושר ספורטיבי בחוץ' },
      ],
      styleCategories: {
        casual: 'קז\'ואל',
        formal: 'אלגנטי / רשמי',
        smart_casual: 'סמארט קז\'ואל',
        party: 'מסיבה / ערב',
        sport: 'ספורט ואימון',
      },
      toolbar: {
        shuffle: 'ערבב',
        like: 'לייק',
        dislike: 'לא אהבתי',
        favorite: 'מועדף',
        favorited: 'נשמר',
        woreThisToday: 'לבשתי היום את הלוק',
        wornSuccess: 'הלוק נרשם כנלבש היום!',
        feedbackSaved: 'המשוב נשמר',
      },
      matchScore: {
        badgeTitle: 'ציון התאמה',
        compatibility: 'התאמה',
        contextRelevance: 'התאמה להקשר',
        styleMatch: 'טעם אישי',
        recencyFreshness: 'רעננות הארון',
      },
      stylistCard: {
        title: 'נימוק הסטייליסט',
        subtitle: 'למה השילוב הזה עובד עבורך',
        generatingRationale: 'מכין את נימוק הסטייליסט...',
        defaultRationale: 'השילוב בין הגזרות והצבעים יוצר מראה יומיומי טבעי, נוח ומחמיא.',
      },
      favoritesModal: {
        title: 'לוקים מועדפים שנשמרו',
        emptyTitle: 'אין עדיין לוקים שמורים',
        emptySubtitle: 'לחץ/י על סמל הלב בכל המלצה כדי לשמור אותה כאן',
        deleteConfirm: 'להסיר מהמועדפים?',
        removeBtn: 'הסר מהמועדפים',
      },
    },

    addItem: {
      title: 'הוספת פריט לבוש',
      choosePhotoTitle: 'בחירת תמונת הבגד',
      takePhoto: 'צלם תמונה',
      gallery: 'בחר מהגלריה',
      aiProcessingTitle: 'סורקים את התמונה...',
      aiProcessingDesc: 'מחלץ צבע, קטגוריה ותגיות סגנון',
      itemNameLabel: 'שם הפריט',
      itemNamePlaceholder: 'למשל: חולצת פשתן כחולה',
      categoryLabel: 'קטגוריה',
      colorLabel: 'צבע ראשי',
      seasonLabel: 'עונה מתאימה',
      styleTagsLabel: 'תגיות סגנון',
      styleTagsPlaceholder: 'למשל: קז\'ואל, אלגנטי, חלק',
      saveButton: 'שמור לארון',
      saving: 'שומר פריט...',
      successMessage: 'הפריט נוסף לארון בהצלחה!',
      errorMessage: 'שמירת הפריט נכשלה. נא לנסות שוב.',
    },

    modals: {
      clothingPreview: {
        title: 'פרטי פריט הלבוש',
        category: 'קטגוריה',
        color: 'צבע',
        season: 'עונה',
        styleTags: 'תגיות סגנון',
        status: 'סטטוס',
        nfcTag: 'תג NFC',
        paired: 'מצומד',
        notPaired: 'לא מצומד',
        moveToLaundry: 'העבר לכביסה',
        moveToCloset: 'החזר לארון',
        markAsClean: 'סמן כנקי (החזר לארון)',
        laundryPromptTitle: 'העברה לכביסה',
        laundryPromptDesc: 'האם לרשום שלבשת את הפריט היום?',
        wornAndLaundry: 'כן, לבשתי היום',
        laundryOnly: 'רק העבר לכביסה',
        statusUpdatedSuccess: 'הסטטוס עודכן בהצלחה!',
        movedToLaundrySuccess: 'הפריט הועבר לכביסה 🧺',
        returnedToWardrobeSuccess: 'הפריט נקי והוחזר לארון ✨',
        deleteItem: 'מחק פריט',
        deleteConfirm: 'מחיקת פריט',
        deleteConfirmDesc: 'האם את/ה בטוח/ה שברצונך למחוק פריט זה מהארון?',
      },
      imagePicker: {
        title: 'הוספת תמונה',
        subtitle: 'כיצד תרצה/י לצלם את הבגד?',
        camera: 'מצלמה',
        gallery: 'ספריית תמונות',
        cancel: 'ביטול',
      },
      nfcPairing: {
        title: 'הצמדת תגית NFC',
        subtitle: 'שיוך מדבקת NFC פיזית לפריט הלבוש',
        pairTagButton: 'הצמד תגית NFC',
        replaceTagButton: 'ערוך / החלף תגית',
        scanTabTitle: 'סריקת NFC',
        manualTabTitle: 'הזנה ידנית',
        stationTabTitle: 'סרוק בעמדת הארון',
        scanPrompt: 'קרב את מדבקת ה-NFC לגב המכשיר...',
        scanListening: 'ממתין לסריקת תגית NFC...',
        scanSuccess: 'תגית זוהתה!',
        stationPrompt: 'קרב/י את המדבקה לקורא ה-NFC שבארון...',
        stationListening: 'ממתין לסריקה מעמדת הארון...',
        stationDetected: 'התגית נקלטה מהארון!',
        stationSuccessToast: 'התגית נקלטה מהארון ושויכה בהצלחה! 🎉',
        stationTimeout: 'חלף זמן ההמתנה. לחץ כדי לנסות שוב',
        stationRetry: 'נסה שוב לסרוק מהארון',
        manualInputLabel: 'או הזן קוד UID ידנית',
        manualInputPlaceholder: 'למשל: 35:99:F0:D7 או 04:72:7D:75:D5:2A:81',
        manualInputHelper: 'הזן את קוד ה-UID (4 או 7 בייטים) מהתגית או מיומן ה-ESP32',
        submitButton: 'אישור והצמדת תגית',
        pairingInProgress: 'מצמיד תגית...',
        successToast: 'תגית ה-NFC הוצמדה בהצלחה! 🎉',
        conflictError: 'תגית זו כבר משויכת לבגד אחר בארון. אנא בחר/י תגית אחרת.',
        invalidFormatError: 'פורמט UID לא תקין. נדרשים תווי Hex (למשל: 35:99:F0:D7).',
        cancelButton: 'ביטול',
      },
    },
  },
};
