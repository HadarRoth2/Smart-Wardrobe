import { useState, useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  sendInteraction,
  logOutfitWear,
  logSingleItemWear,
  getUserStyleProfiles,
  UserStyleProfile,
  InteractionRequest,
} from '@/services/personalizationApi';
import { OutfitRecommendation, OutfitItem } from '@/services/recommendationApi';

interface UsePersonalizationProps {
  onShowToast?: (message: string) => void;
}

export function usePersonalization({ onShowToast }: UsePersonalizationProps = {}) {
  const [profiles, setProfiles] = useState<UserStyleProfile[]>([]);
  const [reactions, setReactions] = useState<Record<string, 'like' | 'dislike'>>({});
  const [wornOutfitKeys, setWornOutfitKeys] = useState<Set<string>>(new Set());
  const [wornItemIds, setWornItemIds] = useState<Set<string>>(new Set());
  const [isLoggingWear, setIsLoggingWear] = useState(false);
  const [loggingItemId, setLoggingItemId] = useState<string | null>(null);

  const triggerHaptic = useCallback(
    (type: 'success' | 'medium' | 'light' = 'light') => {
      if (Platform.OS === 'web') return;
      try {
        if (type === 'success') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else if (type === 'medium') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      } catch {
        // ignore haptics error
      }
    },
    []
  );

  /**
   * Fetch active style centroids for the user
   */
  const loadProfiles = useCallback(async () => {
    try {
      const data = await getUserStyleProfiles();
      setProfiles(data);
      return data;
    } catch (err) {
      console.warn('usePersonalization: Failed to fetch style profiles:', err);
      return [];
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const getOutfitKey = (outfit: OutfitRecommendation): string => {
    return outfit.items.map((it) => it.id).sort().join('-');
  };

  /**
   * Handle Like Outfit event with Optimistic UI and Background Sync
   */
  const toggleLikeOutfit = useCallback(
    async (outfit: OutfitRecommendation, styleCategory: string = 'casual') => {
      const outfitKey = getOutfitKey(outfit);
      const previousReaction = reactions[outfitKey];
      const nextReaction = previousReaction === 'like' ? null : 'like';

      // 1. Optimistic UI update
      setReactions((prev) => {
        const updated = { ...prev };
        if (nextReaction) {
          updated[outfitKey] = nextReaction;
        } else {
          delete updated[outfitKey];
        }
        return updated;
      });

      if (nextReaction === 'like') {
        triggerHaptic('success');
        onShowToast?.('שמחנו שאהבת! פרופיל הטעם שלך עודכן ✨');
      } else {
        triggerHaptic('light');
        onShowToast?.('הוסר הסימון');
      }

      // 2. Background sync to backend
      try {
        if (nextReaction === 'like') {
          await sendInteraction({
            interaction_type: 'like',
            style_category: styleCategory,
          });
          // Refresh profile in background
          loadProfiles();
        }
      } catch (err) {
        console.warn('usePersonalization: Like sync failed:', err);
        // Rollback optimistic state
        setReactions((prev) => {
          const rollback = { ...prev };
          if (previousReaction) rollback[outfitKey] = previousReaction;
          else delete rollback[outfitKey];
          return rollback;
        });
        onShowToast?.('שגיאה בעדכון השרת ❌');
      }
    },
    [reactions, triggerHaptic, onShowToast, loadProfiles]
  );

  /**
   * Handle Dislike Outfit event with Optimistic UI, Negative Penalty sync, and auto-refresh
   */
  const toggleDislikeOutfit = useCallback(
    async (outfit: OutfitRecommendation, styleCategory: string = 'casual') => {
      const outfitKey = getOutfitKey(outfit);
      const previousReaction = reactions[outfitKey];
      const nextReaction = previousReaction === 'dislike' ? null : 'dislike';

      // 1. Optimistic UI update
      setReactions((prev) => {
        const updated = { ...prev };
        if (nextReaction) {
          updated[outfitKey] = nextReaction;
        } else {
          delete updated[outfitKey];
        }
        return updated;
      });

      if (nextReaction === 'dislike') {
        triggerHaptic('medium');
        onShowToast?.('רשמנו לפנינו. נמנע משילובים כאלה בעתיד 🔄');
      } else {
        triggerHaptic('light');
      }

      // 2. Background sync to backend
      try {
        if (nextReaction === 'dislike') {
          await sendInteraction({
            interaction_type: 'dislike',
            style_category: styleCategory,
          });
          // Refresh profile in background
          loadProfiles();
        }
      } catch (err) {
        console.warn('usePersonalization: Dislike sync failed:', err);
        // Rollback optimistic state
        setReactions((prev) => {
          const rollback = { ...prev };
          if (previousReaction) rollback[outfitKey] = previousReaction;
          else delete rollback[outfitKey];
          return rollback;
        });
        onShowToast?.('שגיאה בעדכון השרת ❌');
      }
    },
    [reactions, triggerHaptic, onShowToast, loadProfiles]
  );

  /**
   * Handle Outfit Wear event
   */
  const logWornOutfit = useCallback(
    async (outfit: OutfitRecommendation, styleCategory: string = 'casual') => {
      const outfitKey = getOutfitKey(outfit);
      const itemIds = outfit.items.map((it) => it.id);
      if (itemIds.length === 0 || isLoggingWear || wornOutfitKeys.has(outfitKey)) return;

      setIsLoggingWear(true);
      triggerHaptic('success');

      // Optimistic wear state & instant toast feedback
      setWornOutfitKeys((prev) => new Set(prev).add(outfitKey));
      itemIds.forEach((id) => setWornItemIds((prev) => new Set(prev).add(id)));
      onShowToast?.('הלוק נרשם כנלבש היום! 🎉');

      try {
        await logOutfitWear(itemIds, undefined, styleCategory);
        loadProfiles();
      } catch (err) {
        console.warn('usePersonalization: Outfit wear log failed:', err);
        // Rollback
        setWornOutfitKeys((prev) => {
          const next = new Set(prev);
          next.delete(outfitKey);
          return next;
        });
        itemIds.forEach((id) =>
          setWornItemIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          })
        );
        onShowToast?.('שגיאה ברישום הלבישה ❌');
      } finally {
        setIsLoggingWear(false);
      }
    },
    [isLoggingWear, wornOutfitKeys, triggerHaptic, onShowToast, loadProfiles]
  );

  /**
   * Handle Single Garment Wear event
   */
  const logWornItem = useCallback(
    async (item: OutfitItem | { id: string; name?: string }, styleCategory: string = 'casual') => {
      const itemId = item.id;
      if (loggingItemId === itemId || wornItemIds.has(itemId)) return;

      setLoggingItemId(itemId);
      triggerHaptic('medium');

      // Optimistic item wear state & instant toast feedback
      setWornItemIds((prev) => new Set(prev).add(itemId));
      onShowToast?.('הפריט נרשם כנלבש היום! ✓');

      try {
        await logSingleItemWear(itemId, styleCategory);
        triggerHaptic('success');
        loadProfiles();
      } catch (err) {
        console.warn('usePersonalization: Item wear log failed:', err);
        // Rollback
        setWornItemIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
        onShowToast?.('שגיאה ברישום לבישת הפריט ❌');
      } finally {
        setLoggingItemId(null);
      }
    },
    [loggingItemId, wornItemIds, triggerHaptic, onShowToast, loadProfiles]
  );

  /**
   * Record Swap In / Swap Out telemetry
   */
  const recordSwap = useCallback(
    (oldItemId: string, newItemId: string, styleCategory: string = 'casual') => {
      sendInteraction({
        clothing_item_id: oldItemId,
        interaction_type: 'swap_out',
        style_category: styleCategory,
      }).catch((err) => console.warn('Swap out telemetry failed:', err));

      sendInteraction({
        clothing_item_id: newItemId,
        interaction_type: 'swap_in',
        style_category: styleCategory,
      }).catch((err) => console.warn('Swap in telemetry failed:', err));
    },
    []
  );

  return {
    profiles,
    reactions,
    wornOutfitKeys,
    wornItemIds,
    isLoggingWear,
    loggingItemId,
    getOutfitKey,
    toggleLikeOutfit,
    toggleDislikeOutfit,
    logWornOutfit,
    logWornItem,
    recordSwap,
    loadProfiles,
  };
}
