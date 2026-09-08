import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors } from '@/constants/colors';
import { validateEmail } from '@/utils/validation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageToggle } from '@/components/LanguageToggle';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const { t, isRTL, textAlign, flexDirection } = useLanguage();

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  const handleEmailBlur = () => {
    const res = validateEmail(email);
    setEmailError(res.isValid ? undefined : (isRTL ? t.auth.validation.invalidEmail : res.error));
  };

  const handleResetPassword = async () => {
    const res = validateEmail(email);
    setEmailError(res.error ? (isRTL ? t.auth.validation.invalidEmail : res.error) : undefined);

    if (!res.isValid) {
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await resetPassword(email);
      setIsLoading(false);
      if (error) {
        Alert.alert(t.auth.forgotPasswordTitle, error.message || t.common.error);
      } else {
        setLinkSent(true);
        Alert.alert(
          t.auth.resetLinkSent,
          t.auth.resetLinkSentDesc,
          [
            {
              text: t.auth.signInButton,
              onPress: () => router.replace('/(auth)/login'),
            },
          ]
        );
      }
    } catch (err: any) {
      setIsLoading(false);
      Alert.alert(t.auth.forgotPasswordTitle, err.message || t.common.error);
    }
  };

  const isFormValid = email && !emailError;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Language Toggle Bar */}
        <View style={styles.topBar}>
          <LanguageToggle compact />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header Area */}
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Ionicons name="key-outline" size={40} color={colors.warning} />
              </View>
              <Text style={[styles.title, { textAlign }]}>{t.auth.forgotPasswordTitle}</Text>
              <Text style={[styles.subtitle, { textAlign }]}>
                {t.auth.forgotPasswordSubtitle}
              </Text>
            </View>

            {/* Input Form Fields */}
            <View style={styles.form}>
              {/* Email Input */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { textAlign }]}>{t.auth.emailLabel}</Text>
                <View style={[styles.inputWrapper, { flexDirection }, emailError ? styles.inputWrapperError : null]}>
                  <Ionicons name="mail-outline" size={20} color={emailError ? colors.danger : "#64748B"} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { textAlign }]}
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (emailError) setEmailError(undefined);
                    }}
                    onBlur={handleEmailBlur}
                    placeholder={t.auth.emailPlaceholder}
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    editable={!isLoading}
                  />
                </View>
                {emailError && <Text style={[styles.errorText, { textAlign }]}>{emailError}</Text>}
              </View>

              {/* Reset Trigger Button */}
              <TouchableOpacity
                style={[styles.primaryButton, isLoading || !isFormValid ? styles.buttonDisabled : null]}
                onPress={handleResetPassword}
                activeOpacity={0.8}
                disabled={isLoading || !isFormValid}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={[styles.buttonContent, { flexDirection }]}>
                    <Text style={styles.primaryButtonText}>{t.auth.sendResetLink}</Text>
                    <Ionicons
                      name={isRTL ? "arrow-back" : "arrow-forward"}
                      size={18}
                      color="#FFFFFF"
                      style={styles.buttonArrow}
                    />
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Footer Navigation */}
            <View style={[styles.footer, { flexDirection }]}>
              <TouchableOpacity
                onPress={() => router.replace('/(auth)/login')}
                activeOpacity={0.7}
                disabled={isLoading}
                style={[styles.backButton, { flexDirection }]}
              >
                <Ionicons
                  name={isRTL ? "arrow-forward" : "arrow-back"}
                  size={16}
                  color={colors.primary}
                  style={styles.backIcon}
                />
                <Text style={styles.footerLink}>{t.auth.signInLink}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 8,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 22,
    paddingHorizontal: 12,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  inputWrapper: {
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputWrapperError: {
    borderColor: colors.danger,
    backgroundColor: '#FFF5F5',
  },
  inputIcon: {
    marginHorizontal: 4,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#0F172A',
    paddingHorizontal: 8,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
    fontWeight: '500',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: '#CBD5E1',
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginHorizontal: 6,
  },
  buttonArrow: {
    marginHorizontal: 4,
  },
  footer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    marginHorizontal: 4,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
