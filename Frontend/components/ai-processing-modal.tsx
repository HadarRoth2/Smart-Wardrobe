import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Modal, ActivityIndicator, Animated } from 'react-native';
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
          <View style={styles.spinnerWrapper}>
            <ActivityIndicator 
              size="large" 
              color="#9E5A38" 
            />
          </View>
          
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
    backgroundColor: 'rgba(30, 22, 16, 0.45)', // Warm luxury dark backdrop
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  card: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 28,
    paddingVertical: 30,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EDE6DA',
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    shadowColor: '#1E1610',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 10,
  },
  spinnerWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE6DA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontFamily: 'Assistant_700Bold',
    fontSize: 18.5,
    fontWeight: '700',
    color: '#1E1610',
    marginBottom: 8,
    textAlign: 'center',
  },
  textContainer: {
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  stepText: {
    fontFamily: 'Assistant_600SemiBold',
    fontSize: 13.5,
    color: '#786F66',
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: 19,
  },
});
