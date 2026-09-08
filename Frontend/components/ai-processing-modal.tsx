import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Modal, ActivityIndicator, Animated } from 'react-native';
import { colors } from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';

interface AiProcessingModalProps {
  visible: boolean;
}

const STEPS_EN = [
  "Isolating your clothing item cleanly... ✨",
  "Detecting style, colors & season... 🎨",
  "Adding smart fashion tags... 👗",
  "Almost ready for your closet... 🪄"
];

const STEPS_HE = [
  "מסיר רקע ומבודד את הבגד... ✨",
  "מזהה סגנון, צבעים ועונה... 🎨",
  "מוסיף תגיות אופנה חכמות... 👗",
  "כמעט מוכן לארון שלך... 🪄"
];

export function AiProcessingModal({ visible }: AiProcessingModalProps) {
  const { language, t } = useLanguage();
  const steps = language === 'he' ? STEPS_HE : STEPS_EN;
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      setCurrentStepIndex(0);
      fadeAnim.setValue(1);
      return;
    }

    const interval = setInterval(() => {
      // Smoothly fade out the text
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        // Increment step
        setCurrentStepIndex((prevIndex) => (prevIndex + 1) % steps.length);
        
        // Smoothly fade in the new text
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }).start();
      });
    }, 1500); // Transitions every 1.5 seconds to let the user comfortably read each step

    return () => clearInterval(interval);
  }, [visible, fadeAnim, steps.length]);

  return (
    <Modal
      transparent={true}
      animationType="fade"
      visible={visible}
      onRequestClose={() => {}} // Block back button close on Android during active upload
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ActivityIndicator 
            size="large" 
            color={colors.primary} 
            style={styles.spinner} 
          />
          
          <Text style={styles.title}>{t.addItem.aiProcessingTitle}</Text>
          
          <View style={styles.textContainer}>
            <Animated.Text style={[styles.stepText, { opacity: fadeAnim }]}>
              {steps[currentStepIndex]}
            </Animated.Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)', // Elegant semi-transparent slate backdrop
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    borderRadius: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  spinner: {
    marginBottom: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A', // Slate 900
    marginBottom: 8,
    textAlign: 'center',
  },
  textContainer: {
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  stepText: {
    fontSize: 14,
    color: '#64748B', // Slate 500
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: 20,
  },
});
