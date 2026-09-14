import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Animated, Text } from 'react-native';
import { colors } from '@/constants/colors';
import { Language } from '@/services/gapAnalysisApi';

interface SmartShoppingSkeletonProps {
  lang?: Language;
}

export const SmartShoppingSkeleton: React.FC<SmartShoppingSkeletonProps> = ({ lang = 'he' }) => {
  const isHe = lang === 'he';
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    return () => pulse.stop();
  }, [pulseAnim]);

  const renderSkeletonCard = (key: number) => (
    <View key={key} style={styles.card}>
      {/* Top Visuals & Info Row */}
      <View style={[styles.topRow, isHe && styles.rowReverse]}>
        {/* Candidate Image Placeholder */}
        <Animated.View
          style={[
            styles.imagePlaceholder,
            isHe ? { marginLeft: 14 } : { marginRight: 14 },
            { opacity: pulseAnim },
          ]}
        />

        {/* Product Details & Badges */}
        <View style={[styles.detailsContainer, isHe ? styles.alignRight : styles.alignLeft]}>
          {/* Marginal Gain Badge Placeholder */}
          <Animated.View style={[styles.badgePlaceholder, { opacity: pulseAnim }]} />

          {/* Product Title Placeholder */}
          <Animated.View style={[styles.titlePlaceholder, { opacity: pulseAnim }]} />
          <Animated.View style={[styles.subtitlePlaceholder, { opacity: pulseAnim }]} />

          {/* Category & Color Tags Placeholder */}
          <View style={[styles.tagRow, isHe && styles.rowReverse]}>
            <Animated.View style={[styles.tagPlaceholder, { opacity: pulseAnim }]} />
            <Animated.View style={[styles.tagPlaceholderSmall, { opacity: pulseAnim }]} />
          </View>
        </View>
      </View>

      {/* Rescued Section Placeholder */}
      <Animated.View style={[styles.rescuedSectionPlaceholder, { opacity: pulseAnim }]} />

      {/* Button Placeholder */}
      <Animated.View style={[styles.buttonPlaceholder, { opacity: pulseAnim }]} />
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.statusRow, isHe && styles.rowReverse]}>
        <Text style={styles.statusText}>
          {isHe ? 'מחשב המלצות אופטימליות לארון...' : 'Analyzing wardrobe and finding matches...'}
        </Text>
      </View>
      {[1, 2].map((k) => renderSkeletonCard(k))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  statusText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13,
    color: '#786F66',
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'center',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  imagePlaceholder: {
    width: 104,
    height: 114,
    borderRadius: 14,
    backgroundColor: '#EDE6DA',
  },
  detailsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  badgePlaceholder: {
    width: 100,
    height: 20,
    borderRadius: 8,
    backgroundColor: '#EDE6DA',
    marginBottom: 8,
  },
  titlePlaceholder: {
    width: '85%',
    height: 16,
    borderRadius: 6,
    backgroundColor: '#EDE6DA',
    marginBottom: 6,
  },
  subtitlePlaceholder: {
    width: '55%',
    height: 14,
    borderRadius: 6,
    backgroundColor: '#EDE6DA',
    marginBottom: 8,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tagPlaceholder: {
    width: 55,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#EDE6DA',
  },
  tagPlaceholderSmall: {
    width: 45,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#EDE6DA',
  },
  rescuedSectionPlaceholder: {
    width: '100%',
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EDE6DA',
    marginBottom: 12,
  },
  buttonPlaceholder: {
    width: '100%',
    height: 40,
    borderRadius: 10,
    backgroundColor: '#EDE6DA',
  },
});
